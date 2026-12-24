// The Coach's decision for an exercise's next session, kept in S.nextPlan until that session is logged.
import { describe, it, expect } from 'vitest'
import { nextPlanFor, setNextPlan, clearNextPlan, baseTargetFor } from './next-plan.js'
import { buildPlannedEntry } from './session-start.js'
import { mergeStampedMap, STAMPED_MAPS } from './sync-merge.js'

const routine = { id: 'r1', name: 'A', prog: 'linear', ex: [{ id: 'bench', sets: 3, reps: 8, weight: 60, mode: 'reps' }] }
const plan = (o = {}) => ({ w: 62.5, r: 8, sets: 4, from: 'w1', reason: 'Top set had two reps in reserve', at: 100, ...o })

describe('S.nextPlan', () => {
  it('stores one entry per exercise and reads it back', () => {
    const S = { nextPlan: {} }
    setNextPlan(S, 'bench', plan())
    expect(nextPlanFor(S, 'bench')).toMatchObject({ w: 62.5, r: 8, sets: 4, from: 'w1' })
    expect(nextPlanFor(S, 'squat')).toBeNull()
  })
  it('does not let an older plan replace a newer one', () => {
    const S = { nextPlan: {} }
    setNextPlan(S, 'bench', plan({ at: 200, w: 65 }))
    setNextPlan(S, 'bench', plan({ at: 100, w: 57.5 }))
    expect(nextPlanFor(S, 'bench').w).toBe(65)
  })
  it('clears what a logged session consumed, but not the plan that session produced', () => {
    const S = { nextPlan: {} }
    setNextPlan(S, 'bench', plan({ from: 'w0' }))
    setNextPlan(S, 'squat', plan({ from: 'w1' }))
    clearNextPlan(S, ['bench', 'squat'], 'w1')
    expect(nextPlanFor(S, 'bench')).toBeNull()
    expect(nextPlanFor(S, 'squat')).not.toBeNull()
  })
  it('opens the next session at the stored weight, reps and sets', () => {
    const S = { unit: 'kg', routines: [routine], workouts: [], exWeights: {}, nextPlan: {} }
    setNextPlan(S, 'bench', plan())
    const built = buildPlannedEntry(S, routine.ex[0], routine)
    expect(built.target.weight).toBe(62.5)
    expect(built.target.sets).toBe(4)
    expect(built.sets.filter(s => !s.warmup).length).toBe(4)
    expect(built.sets[0].w).toBe(62.5)
  })
  it('ignores the plan when progression is off for the session', () => {
    const S = { unit: 'kg', routines: [routine], workouts: [], exWeights: {}, nextPlan: {} }
    setNextPlan(S, 'bench', plan())
    const built = buildPlannedEntry(S, routine.ex[0], routine, { noProg: true })
    expect(built.target.weight).toBe(60)
    expect(built.target.sets).toBe(3)
  })
  it('knows the routine\'s own numbers for "back to base"', () => {
    expect(baseTargetFor({}, routine.ex[0], routine)).toEqual({ w: 60, r: 8, sets: 3 })
  })
})

describe('S.nextPlan in the sync merge', () => {
  it('is a stamped map, so each exercise merges on its own stamp', () => {
    expect(STAMPED_MAPS).toContain('nextPlan')
    const a = { bench: { w: 60, _ts: 1 }, squat: { w: 100, _ts: 5 } }
    const b = { bench: { w: 62.5, _ts: 3 } }
    const out = mergeStampedMap(a, b)
    expect(out.bench.w).toBe(62.5)
    expect(out.squat.w).toBe(100)
  })
})
