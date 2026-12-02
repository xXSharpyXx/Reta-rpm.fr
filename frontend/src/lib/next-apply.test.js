import { describe, expect, it } from 'vitest'
import { nextApply } from './next-apply.js'
import { setNextPlan, nextPlanFor } from './next-plan.js'

const result = {
  summary: 'ok',
  exercises: [
    { id: 'a', weight: 62.5, reps: 8, sets: 3, reason: 'up' },
    { id: 'b', sec: 45, sets: 2, reason: 'longer' },
    { id: 'c', minutes: 25, reason: 'more' },
  ],
}

describe('nextApply', () => {
  it('stores one plan per exercise, from the workout', () => {
    const s = { nextPlan: {} }
    nextApply(s, result, 'w1', 1000)
    expect(nextPlanFor(s, 'a')).toMatchObject({ w: 62.5, r: 8, sets: 3, from: 'w1', reason: 'up', source: 'coach' })
    expect(nextPlanFor(s, 'b')).toMatchObject({ sec: 45, sets: 2 })
    expect(nextPlanFor(s, 'c')).toMatchObject({ min: 25 })
  })
  it('keeps what the lifter typed for this workout', () => {
    const s = { nextPlan: {} }
    setNextPlan(s, 'a', { w: 50, r: 10, sets: 4, from: 'w1', byUser: true, reason: 'Edited by you', at: 500 })
    nextApply(s, result, 'w1', 1000)
    expect(nextPlanFor(s, 'a')).toMatchObject({ w: 50, r: 10, sets: 4 })
    expect(nextPlanFor(s, 'b')).toBeTruthy()
  })
  it('fills the fields the AI left out from the stored plan', () => {
    const s = { nextPlan: {} }
    nextApply(s, { summary: '', exercises: [{ id: 'a', weight: 60, reason: '' }] }, 'w1', 1000)
    expect(nextPlanFor(s, 'a')).toMatchObject({ w: 60 })
  })
})

describe('nextApply and a choice already applied', () => {
  it('leaves an exercise the lifter applied on the plan page alone', () => {
    const s = { nextPlan: {}, workouts: [{ id: 'w1', entries: [{ id: 'a', next: { w: 50, r: 10 } }] }] }
    nextApply(s, result, 'w1', 1000)
    expect(nextPlanFor(s, 'a')).toBeNull()
    expect(nextPlanFor(s, 'b')).toBeTruthy()
  })
})
