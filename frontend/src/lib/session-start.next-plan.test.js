import { describe, it, expect } from 'vitest'
import { buildPlannedEntry } from './session-start.js'

const cfg = { id: '0025', sets: 3, reps: 8, weight: 60 }
const done = (extra = {}) => ({ id: 'w1', d: '2026-11-28', name: 'Push', entries: [{ id: '0025', target: { sets: 3, reps: 8, weight: 60 }, sets: [{ w: 60, r: 8, done: true }], ...extra }] })
const st = (nextPlan, workout) => ({ unit: 'kg', routines: [], workouts: [workout], nextPlan, gyms: [], ...{} })

describe('the Coach\'s decision at Start', () => {
  const coach = { '0025': { w: 62.5, r: 8, sets: 4, from: 'w1', reason: 'up', at: 1, _ts: 1 } }
  it('opens at the Coach\'s weight, reps and sets', () => {
    const e = buildPlannedEntry(st(coach, done()), cfg, null)
    expect(e.target).toMatchObject({ weight: 62.5, reps: 8, sets: 4 })
  })
  it('keeps what the lifter typed for weight and reps, and the Coach\'s sets', () => {
    const e = buildPlannedEntry(st(coach, done({ next: { w: 65, r: 6 } })), cfg, null)
    expect(e.target).toMatchObject({ weight: 65, reps: 6, sets: 4 })
  })
})
