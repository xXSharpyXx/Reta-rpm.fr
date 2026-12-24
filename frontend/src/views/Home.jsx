import { Suspense, lazy, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { effectiveRoutines, effectiveRoutineIds, streakWeeks, lastBW, setsDoneActive, workoutDay, sessionVolume } from '../lib/history.js'
import { fmtNum, fmtVol, fmtDate, todayISO, isoOf, weekStartOf, weekDayOffset, durPart, DAYS } from '../lib/format.js'
import { homeLayout } from '../lib/home-layout.js'
import { CoachCard, StopwatchCard, TimerCard, NextSessionCard, QuickStartCard, WeekCard, RecordsCard, OneRmCard, coachCardShown } from '../components/HomeCards.jsx'
import { useCoachGate } from '../lib/use-coach-gate.js'
import { hasEffort, hasEstimableEffort } from '../lib/effort.js'
import WidgetEditor, { Held, useBackLeavesEditor } from '../components/HomeWidgets.jsx'
import { swipeDays, shiftDay, weekOffsetOf, dayOffsetOf, DAY_SPAN, SWIPE_LEFT_IS_BEFORE } from '../lib/day-swipe.js'
import SwipeCards from '../components/SwipeCards.jsx'
import { t, tn, dateLocale } from '../lib/i18n.js'
import { bwSheet, goalSheet, dayOverrideSheet, calendarSheet, startFlow, starterPlanSheet, bwDeltaColor, weighInsSheet, workoutDetailSheet, exerciseHistorySheet } from '../sheets.jsx'
import LineChart from '../components/LineChart.jsx'
import Icon from '../components/Icon.jsx'
import QueueRow from '../components/QueueRow.jsx'
import MiniBodyMap from '../components/MiniBodyMap.jsx'
import { queueOf, queueView, weekTally, pinState } from '../lib/queue.js'
import { useConnectionTrouble } from '../components/SyncBanner.jsx'
import { Button } from '../components/ui.jsx'
import { tappable } from '../lib/use-sheet-keyboard.js'
import { glyphOf } from '../lib/glyphs.js'
import { dayNoteOf } from '../lib/day-notes.js'
import { weighInAt } from '../lib/bodyweight.js'
import WeightRate from '../components/WeightRate.jsx'
import { SeasonDeco } from '../components/Seasonal.jsx'
import { APP_NAME } from '../lib/brand.js'
import { isSimple } from '../lib/simple.js'
import { deriveSessionName } from '../lib/session-merge.js'
import { avgBpmOf } from '../components/HeartRate.jsx'
import { Thumb } from '../components/Media.jsx'
import { EXIDX } from '../lib/exercises.js'
import { isWarmupRow } from '../lib/workout-model.js'
import { exerciseNameFor, exerciseNameClass } from '../lib/i18n.js'

// The Stats blocks Home can show are loaded on first use, so Home itself stays small.
const MuscleBalance = lazy(() => import('./Stats.jsx').then(m => ({ default: m.MuscleBalance })))
const WeeklyPlanVolume = lazy(() => import('./Stats.jsx').then(m => ({ default: m.WeeklyPlanVolume })))
const EffortCard = lazy(() => import('./Stats.jsx').then(m => ({ default: m.EffortCard })))

// Home = what to do now + a quick glance. Deep charts & history live in Stats.
export default function Home() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const user = useStore(s => s.user)
  // The banner switched off and the sync stuck: a dot on the gear (Settings → Show connection status).
  const trouble = useConnectionTrouble()
  const [weekOffset, setWeekOffset] = useState(0)
  const [editing, setEditing] = useState(false)
  const coachGate = useCoachGate()
  useBackLeavesEditor(editing, () => setEditing(false))
  // The day the panel under the week shows: today until another day is tapped.
  const [selDay, setSelDay] = useState(todayISO)
  // A sideways swipe on the week and the day under it moves the picked day by one (lib/day-swipe.js).
  const swipeFrom = useRef(null)
  // The panel under the strip has its own swipe, which follows the finger (SwipeCards below).
  const onSwipeStart = e => { if (e.target?.closest?.('.home-day')) { swipeFrom.current = null; return } const p = e.touches?.[0]; swipeFrom.current = e.touches?.length === 1 && p ? { x: p.clientX, y: p.clientY } : null }
  const onSwipeEnd = e => {
    const from = swipeFrom.current, p = e.changedTouches?.[0]
    swipeFrom.current = null
    if (!from || !p) return
    const step = swipeDays(p.clientX - from.x, p.clientY - from.y)
    if (!step) return
    const next = shiftDay(selDay, step)
    setSelDay(next)
    setWeekOffset(weekOffsetOf(next, todayISO(), weekStartOf(useStore.getState().S)))
  }

  const today = new Date()
  // An open editor on a saved workout (lib/session-edit.js) holds S.active too, but it is not a
  // session in progress: the row takes you back to it as an edit, the way the tab bar does.
  const editingSaved = !!S.active?.editingWorkoutId
  const bw = lastBW(S)
  const prevBW = S.bodyweight.length > 1 ? S.bodyweight[S.bodyweight.length - 2] : null
  const delta = bw && prevBW ? bw.w - prevBW.w : null

  const ws = weekStartOf(S)
  // The first day of the shown week. Named for the role, not for Monday — which day that is
  // is the setting.
  const wkStart = new Date(today)
  wkStart.setDate(today.getDate() - weekDayOffset(today.getDay(), ws) + weekOffset * 7)
  const doneDays = new Set(S.workouts.map(w => workoutDay(w) || w.d))
  const strip = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(wkStart); d.setDate(wkStart.getDate() + i)
    const iso = isoOf(d)
    const eff = effectiveRoutineIds(S, iso).length > 0, ovr = S.dayPlan[iso] !== undefined, done = doneDays.has(iso)
    // A day off with a note (#261) reads as excused, not as a plan that went by.
    const dot = done ? ' done' : dayNoteOf(S, iso) ? ' noted' : ovr && eff ? ' ovr' : eff ? ' plan' : ''
    strip.push(<div key={i} className={'wday' + (iso === todayISO() ? ' today' : '') + (iso === selDay ? ' sel' : '')} aria-pressed={iso === selDay} {...tappable(() => setSelDay(iso))}>
      <div className="lbl">{t(DAYS[d.getDay()])}</div><div className="num">{d.getDate()}</div><div className={'dot' + dot} /></div>)
  }
  const wkEnd = new Date(wkStart); wkEnd.setDate(wkStart.getDate() + 6)
  const wkLabel = weekOffset === 0 ? t('This week') : `${wkStart.getDate()} ${wkStart.toLocaleDateString(dateLocale(), { month: 'short' })} – ${wkEnd.getDate()} ${wkEnd.toLocaleDateString(dateLocale(), { month: 'short' })}`

  // A coach week (S.queue) read through the same tolerant reader QueueRow uses, so a malformed
  // queue from another client shows the weekday dots, never an empty card.
  const queue = queueView(S, todayISO())
  // The streak card's fraction: this calendar week's workouts over the weekdays with a plan, or,
  // in a coach week, the queue's sessions and your own days together (lib/queue.js weekTally).
  const { done: doneThisWeek, planned: plannedPerWeek } = weekTally(S, todayISO())
  const bwPoints = S.bodyweight.slice(-30).map(b => ({ t: weighInAt(b), y: b.w, d: b.d }))

  // A chip on the coach week's progress row starts that one routine, in any order. A session
  // already in progress wins, as on the today row — starting another would overwrite it.
  const onQueueStart = id => { if (S.active) nav('/workout'); else startFlow([id]) }

  // The call to action on a day with nothing logged: that day's planned session, or a free one on a
  // day with no plan. It starts now, whichever day is looked at. A session in progress has its own
  // row above, so the panel offers nothing then.
  const onStart = ids => { if (S.active) nav('/workout'); else startFlow(ids) }
  const pickDay = iso => { setSelDay(iso); setWeekOffset(weekOffsetOf(iso, todayISO(), weekStartOf(S))) }
  const dayPanel = iso => <DayWorkouts S={S} iso={iso} who={user?.name || ''} onStart={onStart} />
  // The cards under the calendar. Each is drawn only when its own switch (Settings) allows it, and
  // the layout (lib/home-layout.js) decides which of those are shown, in what order, and on how
  // wide a line: every entry draws itself for a whole line or for half of one.
  const widgetDefs = {
    coach: coachCardShown(coachGate.ok) && (half => <CoachCard half={half} available={coachGate.ok} />),
    checkin: S.checkIn !== false && !isSimple(S) && (half =>
      <div className="card tappable" style={{ cursor: 'pointer' }} {...tappable(() => nav('/checkin'))}>
        <div className="row between">
          <div className="row" style={{ gap: 9 }}>
            <span className="lrow-i" style={{ background: 'var(--blue)' }}><Icon name="qr" /></span>
            <div>
              <div className="lbl2">{t('At the gym')}</div>
              <div className="ttl">{t('Check in')}</div>
            </div>
          </div>
          {!half && <Icon name="chevronRight" className="chev" />}
        </div>
      </div>
    ),
    weight: S.showWeightCard !== false && (half => half ? <div className="card tappable" style={{ cursor: 'pointer' }} {...tappable(() => bwSheet())}>
      <div className="lbl2">{t('Body weight')}</div>
      <div className="big">{bw ? fmtNum(bw.w) : '–'} <span className="muted" style={{ fontSize: '1rem' }}>{S.unit}</span></div>
      {!!delta && <span className="small row" style={{ gap: 2, fontWeight: 500, color: bwDeltaColor(delta, bw.w) }}>
        <Icon name={delta > 0 ? 'arrowUp' : 'arrowDown'} style={{ fontSize: 12 }} />{fmtNum(Math.abs(delta))}</span>}
      {bwPoints.length > 1 && <div className="chart" style={{ marginTop: 6 }}><LineChart points={bwPoints} h={90} unit={S.unit} /></div>}
    </div> :
<div className="card">
      <div className="row between bw-head" style={{ marginBottom: 6 }}>
        <h2 style={{ margin: 0 }}>{t('Body weight')}</h2>
        <div className="row" style={{ gap: 8 }}>
          <Button size="sm" icon="target" style={S.targetW ? { color: 'var(--yellow)' } : undefined} onClick={goalSheet}>{S.targetW ? fmtNum(S.targetW) : t('Goal')}</Button>
          <Button size="sm" icon="plus" onClick={() => bwSheet()}>{t('Log')}</Button>
        </div>
      </div>
      {bw ? <>
        <div className="row" style={{ gap: 8, alignItems: 'baseline' }}>
          <div className="big">{fmtNum(bw.w)} <span className="muted" style={{ fontSize: '1rem' }}>{S.unit}</span></div>
          {/* only when it actually moved — an unchanged weight used to read as "− 0" */}
          {!!delta && (
            <span className="small row" style={{ gap: 2, fontWeight: 500, color: bwDeltaColor(delta, bw.w) }}>
              <Icon name={delta > 0 ? 'arrowUp' : 'arrowDown'} style={{ fontSize: 12 }} />
              {fmtNum(Math.abs(delta))}
            </span>
          )}
          <span className="dim small" style={{ marginInlineStart: 'auto' }}>{fmtDate(bw.d, true)}</span>
        </div>
        {S.targetW && (
          <div className="small row" style={{ color: 'var(--yellow)', marginTop: 4, gap: 5 }}>
            <Icon name="target" style={{ fontSize: 13 }} />
            <span>{t('Goal')} {fmtNum(S.targetW)} {S.unit} · {Math.abs(S.targetW - bw.w) < 0.05 ? t('reached!') : t(S.targetW > bw.w ? '{0} to gain' : '{0} to lose', fmtNum(Math.abs(S.targetW - bw.w)) + ' ' + S.unit)}</span>
          </div>
        )}
        <div className="chart" style={{ marginTop: 8 }}><LineChart points={bwPoints} h={130} unit={S.unit} goal={S.targetW} /></div>
        {/* the weekly rate and, with one set, how it sits in its corridor (#759) */}
        <WeightRate S={S} />
        {/* every weigh-in, week by week with its average (Discord 'Weight') */}
        <div className="row" style={{ justifyContent: 'flex-end', marginTop: 4 }}>
          <Button size="sm" variant="ghost" trailingIcon="chevronRight" onClick={weighInsSheet}>{t('All weigh-ins')}</Button>
        </div>
      </> : <div className="muted small">{S.weighIn === false
        ? t('No weigh-ins yet. Log your weight to start the curve.')
        : t("No weigh-ins yet. Log your weight to start the curve (we also ask before every workout).")}</div>}
    </div>
    ),
    next: S.routines.length > 0 && (half => <NextSessionCard half={half} />),
    quick: (half => <QuickStartCard half={half} />),
    week: (half => <WeekCard half={half} />),
    records: (half => <RecordsCard half={half} />),
    stopwatch: (half => <StopwatchCard half={half} />),
    timer: (half => <TimerCard half={half} />),
    onerm: (half => <OneRmCard half={half} />),
    fatigue: S.workouts.length > 0 && (() => <Suspense fallback={null}><MuscleBalance S={S} only="fatigue" /></Suspense>),
    strength: S.workouts.length > 0 && (() => <Suspense fallback={null}><MuscleBalance S={S} only="strength" /></Suspense>),
    streak: (half =>
    <div className="card tappable" style={{ cursor: 'pointer' }} {...tappable(() => calendarSheet())}>
      <SeasonDeco spot="home-streak" />
      <div className="row between">
        <div>
          <div className="row" style={{ gap: 7, fontSize: half ? 17 : 22, fontWeight: 600, letterSpacing: '-.021em' }}>
            <Icon name="flame" style={{ color: 'var(--orange)' }} />
            {t('{0} week streak', streakWeeks(S))}
          </div>
          <div className="muted small" style={{ marginTop: 2 }}>{doneThisWeek}{plannedPerWeek ? ' / ' + plannedPerWeek : ''} {t('this week')}{!half && ' · ' + tn('{0} workout total', '{0} workouts total', S.workouts.length)}</div>
        </div>
        {!half && <Icon name="calendar" className="chev" style={{ fontSize: 20 }} />}
      </div>
    </div>
    ),
    measurements: (half =>
      <div className={'card row between' + (half ? ' stack' : '')} style={{ alignItems: 'center', gap: 12 }}>
        <div style={{ minWidth: 0 }}><h2 style={{ margin: 0 }}>{t('Body measurements')}</h2>
          <div className="muted small" style={{ marginTop: 4 }}>{(S.measurements || []).length
            ? t('Last check-in {0}', fmtDate(S.measurements[S.measurements.length - 1].d, true))
            : t('Waist, arms, body fat and anything else you measure, each with its own curve.')}</div></div>
        <Button size="sm" variant="tinted" trailingIcon="chevronRight" style={{ flexShrink: 0 }} onClick={() => nav('/measurements')}>{t('Open')}</Button>
      </div>
    ),
    muscle: S.workouts.length > 0 && (() => <Suspense fallback={null}><MuscleBalance S={S} /></Suspense>),
    weekly: S.routines.length > 0 && (() => <Suspense fallback={null}><WeeklyPlanVolume S={S} /></Suspense>),
    effort: (hasEffort(S) || hasEstimableEffort(S)) && (() => <Suspense fallback={null}><EffortCard S={S} /></Suspense>),
  }
  const available = Object.keys(widgetDefs).filter(id => widgetDefs[id])
  const { shown: shownWidgets, half: halfWidgets } = homeLayout(S, available)

  return <div className="narrow">
    <div className="hdr">
      <SeasonDeco spot="header-bats" />
      <div><h1>{user ? t('Hi {0}', user.name) : APP_NAME}</h1><div className="sub">{today.toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long' })}</div></div>
      {editing ? <Button size="sm" variant="primary" data-widgets-done onClick={() => setEditing(false)}>{t('Done')}</Button> : <button className="iconbtn" onClick={() => nav('/settings')} aria-label={trouble ? t('Settings') + ', ' + t('Connection problem') : t('Settings')}><Icon name="gear" />{trouble && <span className="tab-dot" aria-hidden="true" />}</button>}
    </div>

    <div className="card" onTouchStart={onSwipeStart} onTouchEnd={onSwipeEnd}>
      {/* A planner's week runs by order, not by weekday, so its progress row stands in for the
          seven dots (components/QueueRow.jsx). The today row below stays as it is: the queue's
          next session reaches it through effectiveRoutineIds like any planned routine. */}
      {queue ? <QueueRow S={S} today={todayISO()} onStart={onQueueStart} /> : <>
        <div className="row between" style={{ marginBottom: 8 }}>
          <button className="iconbtn" style={{ width: 30, height: 30, fontSize: 15 }} onClick={() => setWeekOffset(w => w - 1)} aria-label={t('Previous week')}><Icon name="chevronLeft" /></button>
          <div className="small muted" style={{ fontWeight: 500 }}>{wkLabel}</div>
          <button className="iconbtn" style={{ width: 30, height: 30, fontSize: 15 }} onClick={() => setWeekOffset(w => w + 1)} aria-label={t('Next week')}><Icon name="chevronRight" /></button>
        </div>
        <div className="week">{strip}</div>
      </>}
      {/* A session in progress (or a saved one being edited) stays one tap away, above the day. */}
      {S.active && <div className="today-row" {...tappable(() => nav('/workout'))}>
        <div className="row" style={{ gap: 9, minWidth: 0 }}>
          <span className="lrow-i" style={{ background: 'var(--orange)' }}><Icon name={editingSaved ? 'pencil' : 'play'} /></span>
          <div style={{ minWidth: 0 }}>
            <div className="lbl2">{t('Today')}</div>
            <div className="ttl">{editingSaved ? S.active.name : t('{0} (in progress)', S.active.name)}</div>
          </div>
        </div>
        <span className="tag" style={{ color: 'var(--orange)', background: 'color-mix(in srgb,var(--orange) 16%,transparent)' }}>{editingSaved ? t('Edit') : t('Resume')}</span>
      </div>}
      {/* The day picked on the week (today by default): what was trained on it, each session
          with its name, date and duration, and "See more" opening its exercises in place. */}
      <div className="home-day">
        <SwipeCards index={dayOffsetOf(selDay, todayISO()) + DAY_SPAN} count={DAY_SPAN * 2 + 1} revision={S.active}
          onNavigate={dir => pickDay(shiftDay(selDay, SWIPE_LEFT_IS_BEFORE ? -dir : dir))}
          renderPreview={dir => dayPanel(shiftDay(selDay, SWIPE_LEFT_IS_BEFORE ? -dir : dir))}>
          {dayPanel(selDay)}
        </SwipeCards>
      </div>
      <SeasonDeco spot="home-hero" />
    </div>

    {editing ? <WidgetEditor S={S} available={available} defs={widgetDefs} /> : <>
      {/* The cards below the calendar are widgets: pressed and held, any of them opens the editor. */}
      <div className="widget-grid">
        {shownWidgets.map(id => <Held key={id} half={halfWidgets.has(id)} onHold={() => setEditing(true)}>{widgetDefs[id](halfWidgets.has(id))}</Held>)}
      </div>
    </>}

    {!S.routines.length && !S.active && (
      <div className="card">
        <div className="row" style={{ gap: 10, marginBottom: 6 }}>
          <span className="lrow-i"><Icon name="calendar" /></span>
          <div className="big" style={{ fontSize: 22 }}>{t('Welcome!')}</div>
        </div>
        <div className="muted small" style={{ marginBottom: 12 }}>{t('Set up your weekly routine to get going, or grab a ready-made starter plan.')}</div>
        <Button variant="primary" icon="clipboard" onClick={starterPlanSheet}>{t('Load starter plan')}</Button>
        <div style={{ height: 8 }} /><Button onClick={() => nav('/plan')}>{t('Build my own plan')}</Button>
      </div>
    )}

  </div>
}

/* The workouts of one day, under the week strip, each as a card (owner, 2026-11-17): who and
   when, the name, a line with the time, the volume, the records and the average heart rate, then
   the first three exercises with their set counts and "See N more" for the rest. Tapping the card
   opens the full sheet, where the workout can be edited, kept as a routine or deleted. */
const DAY_EX_SHOWN = 3
const doneSets = e => (e?.sets || []).filter(s => s && (s.done || s.sides) && !isWarmupRow(s)).length
function DayWorkoutCard({ S, w, who }) {
  const [open, setOpen] = useState(false)
  const entries = (w.entries || []).filter(e => e && doneSets(e) > 0)
  const shown = open ? entries : entries.slice(0, DAY_EX_SHOWN)
  const extra = entries.length - DAY_EX_SHOWN
  const bpm = avgBpmOf(w)
  const prN = (w.prs || []).length
  const dur = durPart((w.end || w.start) - w.start)[0]
  return <div className="dayw-item dayw-card">
    <div className="dayw-head" {...tappable(() => workoutDetailSheet(w))}>
      <div className="dayw-who">
        {who && <div className="dayw-user">{who}</div>}
        <div className="dayw-meta">{fmtDate(w.d, true, true)}</div>
      </div>
      <div className="dayw-name">{w.name || t('Workout')}</div>
      <div className="dayw-stats">
        {dur && <div><div className="l">{t('Time')}</div><div className="v">{dur}</div></div>}
        <div><div className="l">{t('Volume')}</div><div className="v">{fmtVol(sessionVolume(w, S), S.unit)}</div></div>
        <div><div className="l">{t('Records')}</div><div className="v"><Icon name="trophy" style={{ color: 'var(--yellow)' }} />{prN}</div></div>
        {bpm != null && <div><div className="l">{t('Avg. bpm')}</div><div className="v"><Icon name="heart" style={{ color: 'var(--red)' }} />{bpm}</div></div>}
      </div>
      <div className="dayw-ex">{shown.map((e, i) => {
        const ex = EXIDX[e.id]
        return <div key={i} className="dayw-exrow">
          {ex ? <Thumb ex={ex} /> : <span className="thumb" />}
          <span className="grow">{tn('{0} set', '{0} sets', doneSets(e))} <span className={exerciseNameClass(ex)}>{ex ? exerciseNameFor(ex) : (e.n || e.id)}</span></span>
        </div>
      })}</div>
    </div>
    {extra > 0 && <button type="button" className="dayw-more" aria-expanded={open} onClick={() => setOpen(o => !o)}>
      {open ? t('See less') : tn('See {0} more exercise', 'See {0} more exercises', extra)}
    </button>}
  </div>
}

function DayWorkouts({ S, iso, who, onStart }) {
  const ws = S.workouts.filter(w => (workoutDay(w) || w.d) === iso)
  const isToday = iso === todayISO()
  const label = isToday ? t('Today') : fmtDate(iso, true)
  // Nothing logged: never "nothing done", always the way to do something. The routines planned
  // for the picked day start together; with no plan it is a free session. Hidden while one runs.
  const planned = effectiveRoutines(S, iso).filter(r => (r.ex || []).length)
  return <div className="dayw" data-day={iso}>
    <div className="dayw-lbl">{label}</div>
    {ws.length ? ws.map((w, i) => <DayWorkoutCard key={w.id || i} S={S} w={w} who={who} />)
      : <div className="dayw-empty dayw-cta">
        {!S.active && <>
          {planned.length > 0 && <div className="small muted">{deriveSessionName(planned.map(r => r.name || ''))}</div>}
          <Button variant="primary" icon="play" data-day-start={planned.length ? 'planned' : 'free'}
            onClick={() => onStart(planned.map(r => r.id))}>{planned.length ? t('Start the planned session') : t('Free workout')}</Button>
          {/* The same size as the planned one, its colours turned around. */}
          {planned.length > 0 && <Button variant="outline" icon="plus" data-day-free onClick={() => onStart([])}>{t('Free workout')}</Button>}
        </>}
        {!isToday && <button type="button" className="plan-textbtn dayw-plan" onClick={() => dayOverrideSheet(iso)}>{t('Plan this day')}</button>}
      </div>}
  </div>
}
