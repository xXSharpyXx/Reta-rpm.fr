import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateNext } from '../coach/core/validate.js'

const payload = {
  session: {
    entries: [
      { id: 'bench', mode: 'reps', top: 60, inc: 2.5, plan: { sets: 3, repsMin: 8, repsMax: 10 }, note: '' },
      { id: 'calf', mode: 'reps', top: 40, inc: 2.5, plan: { sets: 3, repsMin: 12, repsMax: 15 }, note: 'mal de dos, arrêté' },
      { id: 'plank', mode: 'time', top: 0, plan: { sets: 2, sec: 40 }, note: '' },
      { id: 'run', mode: 'cardio', top: 0, plan: { sets: 1, min: 20 }, note: '' },
    ],
  },
}
const ok = (ex, extra = {}) => validateNext({ coach_contract: 1, summary: 'Good.', exercises: ex, ...extra }, payload)
const bench = o => ({ id: 'bench', weight: 62.5, reps: 8, sets: 3, reason: 'up', ...o })

test('a clean proposal passes and comes back as proposal', () => {
  const r = ok([bench(), { id: 'plank', sec: 45, sets: 2, reason: 'longer' }, { id: 'run', minutes: 25, reason: 'more' }])
  assert.equal(r.ok, true)
  assert.equal(r.proposal.exercises.length, 3)
  assert.equal(r.proposal.summary, 'Good.')
})
test('summary is required', () => {
  const r = validateNext({ exercises: [bench()] }, payload)
  assert.equal(r.ok, false)
})
test('unknown id rejected', () => assert.equal(ok([bench({ id: 'squat' })]).ok, false))
test('duplicate id rejected', () => assert.equal(ok([bench(), bench()]).ok, false))
test('weight outside 0.8 to 1.1 of today rejected', () => {
  assert.equal(ok([bench({ weight: 70 })]).ok, false)
  assert.equal(ok([bench({ weight: 45 })]).ok, false)
})
test('off-grid weight rejected', () => assert.equal(ok([bench({ weight: 61 })]).ok, false))
test('a pain note may take the weight well down, to half of today at most', () => {
  const calf = weight => ({ id: 'calf', weight, reps: 12, sets: 3, reason: 'back', painNote: true })
  assert.equal(ok([calf(22.5)]).ok, true)
  assert.equal(ok([calf(17.5)]).ok, false)
})
test('the session note counts too, and without any note the usual floor holds', () => {
  const light = { id: 'bench', weight: 40, reps: 8, sets: 3, reason: 'back', painNote: true }
  assert.equal(ok([light]).ok, false)
  const r = validateNext({ coach_contract: 1, summary: 's', exercises: [light] }, { session: { ...payload.session, note: 'mal au dos' } })
  assert.equal(r.ok, true)
})
test('sets bounds: 1..10 and within 2 of plan', () => {
  assert.equal(ok([bench({ sets: 6 })]).ok, false)
  assert.equal(ok([bench({ sets: 0 })]).ok, false)
  assert.equal(ok([bench({ sets: 5 })]).ok, true)
})
test('reps within 3 of the range', () => {
  assert.equal(ok([bench({ reps: 14 })]).ok, false)
  assert.equal(ok([bench({ reps: 12 })]).ok, true)
})
test('mode fields: cardio takes minutes, not weight', () => {
  assert.equal(ok([{ id: 'run', weight: 10, reason: 'x' }]).ok, false)
  assert.equal(ok([{ id: 'plank', sec: 5, reason: 'x' }]).ok, false)
})
test('swap or replace keys are refused', () => {
  assert.equal(ok([bench({ replaceWith: 'squat' })]).ok, false)
  assert.equal(ok([bench({ swap: 'squat' })]).ok, false)
})
