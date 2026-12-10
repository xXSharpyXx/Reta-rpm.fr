// The cards Home can show beyond its first ones (lib/home-layout.js): the Coach to chat with, a
// stopwatch and a timer, the next session, one-tap starts, the week, the latest records and a
// 1RM calculator. Each draws itself on a whole line or on half of one (`half`).
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t, tn, exerciseNameFor, exerciseNameClass } from '../lib/i18n.js'
import { fmtNum, fmtVol, fmtDur, fmtDate, todayISO, weekStartOf, weekKey, DAYN } from '../lib/format.js'
import { effectiveRoutines, nextTrainingDay, sessionVolume, workoutDay } from '../lib/history.js'
import { estimate1RM, formulaOf } from '../lib/onerm.js'
import { EXIDX } from '../lib/exercises.js'
import { isWarmupRow } from '../lib/workout-model.js'
import { deriveSessionName } from '../lib/session-merge.js'
import { glyphOf } from '../lib/glyphs.js'
import { appendChat, appendAskAnswer, hasConsent } from '../lib/coach.js'
import { askCoach, useCoachStatus, resolvePending, jobErrorText, isDeclined, JOB_ERRORS } from '../lib/coach-api.js'
import { startFlow, exerciseHistorySheet } from '../sheets.jsx'
import { MOBILE } from '../lib/mobile.js'
import { tappable } from '../lib/use-sheet-keyboard.js'
import Icon from './Icon.jsx'
import { Button } from './ui.jsx'

/* ---------------------------------- Coach ---------------------------------- */

const SHOWN = 2

/** A small conversation with the Coach, on the same thread as its own screen. */
export function CoachCard({ half, available }) {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const ready = available && hasConsent(S) && !!S.coach?.profile
  const open = () => nav(ready ? '/coach' : available ? '/coach/intake' : '/coach/setup')
  if (half || !ready) return <div className="card coach-card tappable" {...tappable(open)}>
    <div className="row" style={{ gap: 10 }}>
      <span className="coach-av"><Icon name="sparkles" /></span>
      <div style={{ minWidth: 0 }}>
        <div className="ttl">{t('Coach')}</div>
        <div className="lbl2">{ready ? t('Ask me anything') : t('Set up the Coach')}</div>
      </div>
    </div>
  </div>
  return <CoachTalk S={S} open={open} />
}

function CoachTalk({ S, open }) {
  const update = useStore(s => s.update)
  const toast = useUI(s => s.toast)
  const { job, pending, last, lastError, refresh, maxMessageLen } = useCoachStatus(true)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  // The run this card started, so its failure is told here.
  const [mine, setMine] = useState(null)

  useEffect(() => {
    if (!pending || pending.kind !== 'ask' || job) return
    update(s => appendAskAnswer(s, pending))
    resolvePending({ accepted: ['ask'] }).catch(() => {}).finally(() => refresh())
  }, [pending?.id, !!job])

  const failed = mine && !job && last?.id === mine && last?.outcome === 'failed'
    ? jobErrorText(lastError?.errorClass || last.errorClass || 'internal', lastError?.detail) : ''
  const thinking = busy || job?.kind === 'ask'

  const send = async question => {
    const msg = String(question).trim()
    if (!msg || busy || job) return
    setBusy(true)
    try {
      const r = await askCoach(msg)
      setMine(r?.job?.id || null)
      update(s => appendChat(s, { role: 'user', kind: 'text', text: msg }))
      setText('')
      await refresh()
    } catch (e) { if (!isDeclined(e)) toast(JOB_ERRORS[e.data?.code] || e.message || t('Could not ask the Coach')) }
    setBusy(false)
  }

  const lines = (S.coach?.chat || []).filter(m => m.kind === 'text' && m.text).slice(-SHOWN)
  const chips = [t('What should I train today?'), t('How did my last workout go?')]

  return <div className="card coach-card">
    <div className="row between" style={{ gap: 10 }}>
      <div className="row" style={{ gap: 10, minWidth: 0 }}>
        <span className={'coach-av' + (thinking ? ' live' : '')}><Icon name="sparkles" /></span>
        <div style={{ minWidth: 0 }}>
          <div className="ttl">{t('Coach')}</div>
          <div className="lbl2">{thinking ? t('thinking…') : t('here when you need it')}</div>
        </div>
      </div>
      <button type="button" className="iconbtn sm" onClick={open} aria-label={t('Open the conversation')}><Icon name="chevronRight" /></button>
    </div>
    {lines.length > 0 && <div className="coach-lines">
      {lines.map(m => <div key={m.id} className={'coach-line ' + (m.role === 'user' ? 'me' : 'them')}>{m.text}</div>)}
    </div>}
    {failed && <div className="small" style={{ color: 'var(--red)', marginTop: 6 }}>{failed}</div>}
    {!thinking && <div className="coach-chips">
      {chips.map(c => <button key={c} type="button" className="coach-chip" onClick={() => send(c)}>{c}</button>)}
    </div>}
    <form className="coach-ask" onSubmit={e => { e.preventDefault(); send(text) }}>
      <input value={text} onChange={e => setText(e.target.value)} placeholder={t('Message the Coach…')}
        maxLength={maxMessageLen || 1000} enterKeyHint="send" />
      <button type="submit" disabled={!text.trim() || busy || !!job} aria-label={t('Send')}><Icon name="arrowUp" /></button>
    </form>
  </div>
}

/* ------------------------------ stopwatch, timer ------------------------------ */

const SW_KEY = 'gym_home_stopwatch'
const readSw = () => { try { const v = JSON.parse(localStorage.getItem(SW_KEY)); if (v && typeof v.acc === 'number') return v } catch { /* a fresh one */ } return { acc: 0, since: null } }
const writeSw = v => { try { localStorage.setItem(SW_KEY, JSON.stringify(v)) } catch { /* kept on screen only */ } }
const clock = ms => {
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60)
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(s % 60).padStart(2, '0')
}

/** Keeps running with the app closed: only its start and what it had counted are kept. */
export function StopwatchCard({ half }) {
  const [sw, setSw] = useState(readSw)
  const [, tick] = useState(0)
  useEffect(() => {
    if (!sw.since) return undefined
    const iv = setInterval(() => tick(n => n + 1), 250)
    return () => clearInterval(iv)
  }, [sw.since])
  const set = v => { writeSw(v); setSw(v) }
  const ms = sw.acc + (sw.since ? Date.now() - sw.since : 0)
  return <div className={'card tool-card' + (half ? ' half' : '')}>
    <div className="lbl2">{t('Stopwatch')}</div>
    <div className="tool-clock">{clock(ms)}</div>
    <div className="tool-acts">
      <Button size="sm" variant="primary" data-sw-toggle icon={sw.since ? 'pause' : 'play'} aria-label={sw.since ? t('Pause') : t('Start')}
        onClick={() => set(sw.since ? { acc: ms, since: null } : { acc: sw.acc, since: Date.now() })}>{half ? null : sw.since ? t('Pause') : t('Start')}</Button>
      <Button size="sm" data-sw-reset icon="reset" aria-label={t('Reset')} disabled={!ms}
        onClick={() => set({ acc: 0, since: null })}>{half ? null : t('Reset')}</Button>
    </div>
  </div>
}

const PRESETS = [60, 90, 120, 180, 300]

/** A countdown on the app's own rest bar, which sounds, buzzes and stays on every screen. */
export function TimerCard({ half }) {
  return <div className="card tool-card">
    <div className="lbl2">{t('Timer')}</div>
    <div className="tool-presets">
      {PRESETS.slice(0, half ? 4 : PRESETS.length).map(sec => <button key={sec} type="button" data-timer={sec}
        className="tool-preset" onClick={() => useUI.getState().startRest(sec)}>{clock(sec * 1000)}</button>)}
    </div>
  </div>
}

/* -------------------------------- sessions -------------------------------- */

const startRoutines = (nav, ids) => { if (useStore.getState().S.active) nav('/workout'); else startFlow(ids) }

export function NextSessionCard({ half }) {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const today = todayISO()
  const todays = effectiveRoutines(S, today).filter(r => (r.ex || []).length)
  const trained = S.workouts.some(w => (workoutDay(w) || w.d) === today)
  const next = !todays.length || trained ? nextTrainingDay(S, today) : null
  const routines = next ? next.routines.filter(r => (r.ex || []).length) : trained ? [] : todays
  return <div className={'card tool-card' + (half ? ' half' : '')}>
    <div className="lbl2">{t('Next session')}</div>
    {routines.length ? <>
      <div className="ttl">{deriveSessionName(routines.map(r => r.name || ''))}</div>
      <div className="small muted">{next ? t(DAYN[next.weekday]) : t('Today')}</div>
      <div className="tool-acts"><Button size="sm" variant="primary" icon="play" onClick={() => startRoutines(nav, routines.map(r => r.id))}>{t('Start')}</Button></div>
    </> : <div className="small muted">{t('No plan yet')}</div>}
  </div>
}

export function QuickStartCard({ half }) {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  const routines = S.routines.filter(r => (r.ex || []).length).slice(0, half ? 3 : 6)
  return <div className="card tool-card">
    <div className="lbl2">{t('Quick start')}</div>
    <div className={'quick-list' + (half ? ' half' : '')}>
      {routines.map(r => <button key={r.id} type="button" className="quick-chip" data-quick={r.id} onClick={() => startRoutines(nav, [r.id])}>
        <Icon name={glyphOf(r.emoji)} /><span>{r.name}</span>
      </button>)}
      <button type="button" className="quick-chip" data-quick="free" onClick={() => startRoutines(nav, [])}><Icon name="plus" /><span>{t('Free workout')}</span></button>
    </div>
  </div>
}

export function WeekCard({ half }) {
  const S = useStore(s => s.S)
  const ws = weekStartOf(S)
  const week = weekKey(todayISO(), ws)
  const done = S.workouts.filter(w => { const d = workoutDay(w) || w.d; return d && weekKey(d, ws) === week })
  const time = done.reduce((n, w) => n + Math.max(0, (w.end || w.start) - w.start), 0)
  const volume = done.reduce((n, w) => n + sessionVolume(w, S), 0)
  const stats = [[t('Workouts'), done.length], [t('Time'), time >= 60000 ? fmtDur(time) : '0'], [t('Volume'), fmtVol(volume, S.unit)]]
  return <div className="card tool-card">
    <div className="lbl2">{t('My week')}</div>
    <div className={'week-stats' + (half ? ' half' : '')}>
      {stats.map(([l, v]) => <div key={l}><div className="l">{l}</div><div className="v">{v}</div></div>)}
    </div>
  </div>
}

/** The newest records, newest session first: each exercise with the set that made it. */
export function latestRecords(S, n) {
  const out = [], seen = new Set()
  for (const w of [...S.workouts].sort((a, b) => (b.start || 0) - (a.start || 0))) {
    for (const id of w.prs || []) {
      if (seen.has(id)) continue
      const sets = (w.entries || []).filter(e => e.id === id).flatMap(e => e.sets || []).filter(s => s.done && !isWarmupRow(s) && s.w > 0)
      if (!sets.length) continue
      const top = sets.reduce((a, b) => (b.w > a.w || (b.w === a.w && b.r > a.r) ? b : a))
      seen.add(id)
      out.push({ id, w: top.w, r: top.r, d: w.d })
      if (out.length === n) return out
    }
  }
  return out
}

export function RecordsCard({ half }) {
  const S = useStore(s => s.S)
  const rows = latestRecords(S, half ? 2 : 4)
  return <div className="card tool-card">
    <div className="lbl2"><Icon name="trophy" style={{ color: 'var(--yellow)' }} /> {t('Latest records')}</div>
    {rows.length ? rows.map(row => {
      const ex = EXIDX[row.id]
      return <div key={row.id} className="rec-row" {...tappable(() => exerciseHistorySheet(row.id))}>
        <span className={'nm ' + (ex ? exerciseNameClass(ex) : '')}>{ex ? exerciseNameFor(ex) : row.id}</span>
        <span className="v">{fmtNum(row.w)} {S.unit} × {row.r}{!half && <span className="dim"> · {fmtDate(row.d, true)}</span>}</span>
      </div>
    }) : <div className="small muted">{t('No records yet')}</div>}
  </div>
}

export function OneRmCard({ half }) {
  const S = useStore(s => s.S)
  const [w, setW] = useState('')
  const [r, setR] = useState('')
  const num = v => Number(String(v).replace(',', '.'))
  const est = estimate1RM(num(w), num(r), formulaOf(S))
  const field = (value, set, label) => <label className="orm-field"><span>{label}</span>
    <input inputMode="decimal" value={value} onChange={e => set(e.target.value)} /></label>
  return <div className="card tool-card">
    <div className="lbl2">{t('1RM calculator')}</div>
    <div className={'orm' + (half ? ' half' : '')}>
      {field(w, setW, t('Weight') + ' (' + S.unit + ')')}
      {field(r, setR, t('Reps'))}
      <div className="orm-out"><span>{t('Est. 1RM')}</span><b>{est ? fmtNum(est) + ' ' + S.unit : '–'}</b></div>
    </div>
  </div>
}

/** Whether the Coach card can be offered here: a Coach to talk to, or a phone that can set one up. */
export const coachCardShown = ok => ok || MOBILE
