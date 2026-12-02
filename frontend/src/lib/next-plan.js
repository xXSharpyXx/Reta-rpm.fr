// The Coach's decision for an exercise's next session (S.nextPlan, one stamped entry per exercise).
//
// Progression re-derives every session from history, so a decision made at the end of a session has
// to live somewhere the next Start can read it: here. buildPlannedEntry (session-start.js) opens
// the exercise at these numbers in place of the rule engine's, and the session that consumes it
// clears it (clearNextPlan). It is a stamped map (sync-merge.js STAMPED_MAPS), so two devices keep
// each exercise's newest decision.
//
//   { w, r, sets, sec?, from: <id of the workout it was decided from>, reason, at, _ts }

/** The stored decision for `exId`, or null. */
export function nextPlanFor(st, exId) {
  const p = st && st.nextPlan && st.nextPlan[exId]
  return p && typeof p === 'object' && (p.w != null || p.r != null || p.sets != null || p.sec != null || p.min != null) ? p : null
}

/** Writes `plan` for `exId` into a draft `S`, unless a newer one is already there. */
export function setNextPlan(draft, exId, plan) {
  if (!draft.nextPlan || typeof draft.nextPlan !== 'object') draft.nextPlan = {}
  const at = Number(plan.at) || Date.now()
  const cur = draft.nextPlan[exId]
  if (cur && Number(cur.at) > at) return
  draft.nextPlan[exId] = { ...plan, at, _ts: at }
}

/**
 * Drops the decisions a logged workout consumed. The one that workout itself produced (`from`
 * is its id) stays: it is for the session after.
 */
export function clearNextPlan(draft, exIds, workoutId) {
  if (!draft.nextPlan) return
  for (const id of exIds) {
    const p = draft.nextPlan[id]
    if (p && p.from !== workoutId) delete draft.nextPlan[id]
  }
}

/** The routine's own sets, reps and weight for an exercise: what "back to base" returns to. */
export function baseTargetFor(st, cfg) {
  return { w: cfg.weight ?? null, r: cfg.reps ?? null, sets: cfg.sets ?? null }
}
