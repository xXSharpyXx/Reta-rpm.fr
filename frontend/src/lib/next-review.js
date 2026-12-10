// The Coach's read of a finished workout, started by the finish summary and kept here, outside
// the sheet, so closing the summary does not stop it: the answer is applied to S.nextPlan when it
// arrives (lib/next-apply.js) and the summary, if still open, shows it.
//
// One run per workout. Any way it can fail — no provider, no consent, offline, a busy Coach, a
// refused answer, the provider's own ceiling — ends as 'rules': the numbers the rule engine
// already showed stay, and nothing is lost.
import { create } from 'zustand'
import { requestNext, coachStatus, resolvePending, settleAwaited } from './coach-api.js'
import { useStore } from '../store/useStore.js'
import { nextApply } from './next-apply.js'

export const useNextReview = create(() => ({ byId: {} }))
const put = (id, patch) => useNextReview.setState(s => ({ byId: { ...s.byId, [id]: { ...s.byId[id], ...patch } } }))
const sleep = ms => new Promise(r => setTimeout(r, ms))

// The provider's own timeout is five minutes (coach-api.js); a little over it, then the rules.
const CEILING_MS = 5 * 60 * 1000 + 30 * 1000
const POLL_MS = 2500

export function startNextReview(workoutId, opts = {}) {
  if (!workoutId || useNextReview.getState().byId[workoutId]) return
  put(workoutId, { state: 'running', summary: '' })
  run(workoutId, opts.poll ?? POLL_MS, opts.ceiling ?? CEILING_MS).catch(() => put(workoutId, { state: 'rules' }))
}

/** Asks again for a workout whose run ended on the rules (offline, a busy or unavailable Coach). */
export function retryNextReview(workoutId, opts = {}) {
  if (useNextReview.getState().byId[workoutId]?.state !== 'rules') return
  useNextReview.setState(s => { const byId = { ...s.byId }; delete byId[workoutId]; return { byId } })
  startNextReview(workoutId, opts)
}

async function run(id, poll, ceiling) {
  let jobId = null
  try { jobId = (await requestNext(id))?.job?.id || null } catch { return put(id, { state: 'rules' }) }
  const t0 = Date.now()
  let s = null
  while (Date.now() - t0 < ceiling) {
    await sleep(poll)
    s = await coachStatus().catch(() => null)
    if (s && !s.job) break
  }
  settleAwaited(jobId)
  const p = s && !s.job ? s.pending : null
  if (!p || p.kind !== 'next' || p.workout?.id !== id) return put(id, { state: 'rules' })
  useStore.getState().update(S => nextApply(S, p, id, Date.now()))
  put(id, { state: 'done', summary: String(p.summary || '') })
  resolvePending({ accepted: ['next'] }).catch(() => {})
}
