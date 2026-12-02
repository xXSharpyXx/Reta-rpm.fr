// Lays the Coach's next-session answer (api/coach/core/validate.js validateNext) onto S.nextPlan,
// one entry per exercise, the way a hand edit would (lib/next-plan.js). What the lifter typed for
// this workout stays: an answer that arrives a minute later must not undo it.
import { nextPlanFor, setNextPlan } from './next-plan.js'

export function nextApply(draft, result, workoutId, now = Date.now()) {
  for (const e of (result && result.exercises) || []) {
    const cur = nextPlanFor(draft, e.id)
    if (cur && cur.byUser && cur.from === workoutId) continue
    const plan = { from: workoutId, reason: e.reason || '', source: 'coach', at: now }
    if (e.weight != null) plan.w = e.weight
    if (e.reps != null) plan.r = e.reps
    if (e.sets != null) plan.sets = e.sets
    if (e.sec != null) plan.sec = e.sec
    if (e.minutes != null) plan.min = e.minutes
    if (e.painNote) plan.painNote = true
    setNextPlan(draft, e.id, plan)
  }
}
