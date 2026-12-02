// The finish summary's "Next time" for one exercise: weight and reps you can type (the +/- stay),
// a sets stepper, green above today and red below it, and a way back to the routine's own numbers.
// Every change is written to S.nextPlan (lib/next-plan.js), which is what the next Start opens at.
import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { nextDirection } from '../lib/finish-compare.js'
import { nextPlanFor, setNextPlan, baseTargetFor } from '../lib/next-plan.js'
import { weightIncrement } from '../lib/progression.js'
import { Button, Stepper } from './ui.jsx'

const top = sets => (sets || []).reduce((m, s) => Math.max(m, Number(s.w) || 0), 0)

export default function NextEditor({ exId, st, w: workout, row, cfg }) {
  const [draft, setDraft] = useState({})
  if (!cfg) return null
  const stored = nextPlanFor(st, exId)
  const proposal = row.next || {}
  const now = {
    w: stored ? stored.w ?? proposal.w ?? null : proposal.w ?? null,
    r: stored ? stored.r ?? proposal.r ?? null : proposal.r ?? null,
    sets: stored ? stored.sets ?? proposal.sets ?? null : proposal.sets ?? null,
  }
  const shown = k => (k in draft ? draft[k] : now[k])
  const todayTop = top(row.today)
  const dir = nextDirection(todayTop, now.w)
  const save = (patch, reason) => useStore.getState().update(s => {
    setNextPlan(s, exId, { ...now, ...patch, from: workout?.id ?? null, byUser: true, reason: reason ?? stored?.reason ?? '', at: Date.now() })
  })
  // A weight of 0 is only valid for a lift that has none; reps and sets start at 1.
  const valid = (k, v) => Number.isFinite(v) && (k === 'w' ? (v > 0 || !(todayTop > 0)) : v >= 1)
  const change = k => v => {
    if (valid(k, v)) { setDraft(d => { const { [k]: _, ...rest } = d; return rest }); save({ [k]: v }, t('Edited by you')) }
    else setDraft(d => ({ ...d, [k]: v }))
  }
  const base = baseTargetFor(st, cfg)
  const color = dir === 'up' ? 'var(--green)' : dir === 'down' ? 'var(--red)' : undefined
  return <div className={'fin-next-edit ' + (dir === 'up' ? 'next-up' : dir === 'down' ? 'next-down' : '')}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setDraft({}) }}>
    <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
      {now.w != null && <span data-next="w" style={color ? { color } : undefined}>
        <Stepper label={t('Weight')} unit={st.unit} value={shown('w')} step={weightIncrement(cfg, st.unit)} min={0} onChange={change('w')} />
      </span>}
      {now.r != null && <span data-next="r">
        <Stepper label={t('Reps')} value={shown('r')} step={1} min={0} decimal={false} onChange={change('r')} />
      </span>}
      {now.sets != null && <span data-next="sets">
        <Stepper label={t('Sets')} value={shown('sets')} step={1} min={0} decimal={false} onChange={change('sets')} />
      </span>}
    </div>
    <div className="row between" style={{ marginTop: 6 }}>
      <span className="small dim">{stored?.reason || ''}</span>
      <Button size="sm" variant="ghost" data-next-reset="" onClick={() => save({ w: base.w ?? now.w, r: base.r ?? now.r, sets: base.sets ?? now.sets }, t('Back to base'))}>{t('Back to base')}</Button>
    </div>
  </div>
}
