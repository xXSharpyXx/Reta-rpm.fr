import { describe, it, expect } from 'vitest'
import { finishCompare, trendOf, nextDirection } from './finish-compare.js'

const set = (w, r, extra = {}) => ({ w, r, done: true, ...extra })
const routine = { id: 'r1', name: 'A', prog: 'linear', ex: [{ id: 'bench', sets: 3, reps: 5, weight: 60, mode: 'reps' }] }
const workout = (id, d, sets, more = {}) => ({ id, d, start: Date.parse(d + 'T10:00:00'), end: Date.parse(d + 'T11:00:00'),
  entries: [{ id: 'bench', rid: 'r1', target: { ...routine.ex[0] }, sets }], ...more })

describe('last time and next time on the finish summary (#324)', () => {
  it('compares by the heaviest set, then by reps', () => {
    expect(trendOf([set(62.5, 5)], [set(60, 6)])).toBe(1)
    expect(trendOf([set(60, 5), set(60, 5)], [set(60, 5), set(60, 6)])).toBe(-1)
    expect(trendOf([set(60, 5)], [set(60, 5)])).toBe(0)
    expect(trendOf([set(60, 5)], null)).toBeNull()
  })
  it('finds the previous session of the exercise and leaves warm-ups out', () => {
    const prev = workout('w1', '2026-10-01', [set(20, 5, { phase: 'warmup' }), set(60, 5), set(60, 5), set(60, 4)])
    const now = workout('w2', '2026-10-03', [set(60, 5), set(60, 5), set(60, 5)])
    const st = { unit: 'kg', routines: [routine], workouts: [prev, now], exWeights: {} }
    const [row] = finishCompare(st, now)
    expect(row.last).toEqual([{ w: 60, r: 5 }, { w: 60, r: 5 }, { w: 60, r: 4 }])
    expect(row.trend).toBe(1)
    expect(row.next).toBeTruthy()
    expect(row.next.w).toBeGreaterThanOrEqual(60)
  })
  it('a first time has no last, and a workout out of progression has no next', () => {
    const now = workout('w1', '2026-10-03', [set(60, 5)], { noProg: true })
    const [row] = finishCompare({ unit: 'kg', routines: [routine], workouts: [now] }, now)
    expect(row.last).toBeNull()
    expect(row.trend).toBeNull()
    expect(row.next).toBeNull()
  })
})

describe('which way the next weight goes', () => {
  it('is up, down or hold against the heaviest set of today', () => {
    expect(nextDirection(100, 102.5)).toBe('up')
    expect(nextDirection(100, 97.5)).toBe('down')
    expect(nextDirection(100, 100)).toBe('hold')
    expect(nextDirection(100, null)).toBe('hold')
  })
})

describe('a lighter set added on top of the plan', () => {
  const plan3 = { id: 'r1', name: 'A', prog: 'linear', ex: [{ id: 'bench', sets: 3, reps: 5, weight: 60, mode: 'reps' }] }
  const w = (id, d, sets) => ({ id, d, start: Date.parse(d + 'T10:00:00'), end: Date.parse(d + 'T11:00:00'),
    entries: [{ id: 'bench', rid: 'r1', target: { ...plan3.ex[0] }, sets }] })
  it('does not lower next time or add a set to it', () => {
    const now = w('w2', '2026-10-03', [set(60, 5), set(60, 5), set(60, 5), set(45, 12)])
    const [row] = finishCompare({ unit: 'kg', routines: [plan3], workouts: [now], exWeights: {} }, now)
    expect(row.today).toHaveLength(4)
    expect(row.next.w).toBeGreaterThanOrEqual(60)
    expect(row.next.sets).toBe(3)
    expect(row.next.kind).not.toBe('down')
  })
})

describe('an exercise added during the session', () => {
  it('still gets a proposal, built from the setup it was done with', () => {
    const now = { id: 'w9', d: '2026-10-03', start: Date.parse('2026-10-03T10:00:00'), end: Date.parse('2026-10-03T11:00:00'),
      entries: [{ id: 'raise', rid: 'r1', addedInSession: true, target: { id: 'raise', sets: 2, reps: 12, weight: 8, mode: 'reps' }, sets: [set(8, 12), set(8, 12)] }] }
    const [row] = finishCompare({ unit: 'kg', routines: [routine], workouts: [now], exWeights: {} }, now)
    expect(row.next).toBeTruthy()
    expect(row.next.w).toBeGreaterThanOrEqual(8)
    expect(row.cfg).toMatchObject({ id: 'raise', sets: 2, reps: 12 })
  })
})
