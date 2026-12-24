// @vitest-environment happy-dom
// A record belongs to its machine (lib/gyms.js): finishing on the Gigafit press is judged against
// the Gigafit sessions, not against a heavier Matrix one, and a first time there records nothing.
import { beforeEach, describe, expect, it } from 'vitest'
import { DEF, useStore } from './store/useStore.js'
import { useUI } from './store/useUI.js'
import { finishWorkoutNow } from './sheets.jsx'

const clone = v => JSON.parse(JSON.stringify(v))
const past = (d, w, gym) => ({ id: d, d, start: Date.parse(d), name: 'Push', entries: [{ id: '0025', gym, sets: [{ w, r: 5, done: true }] }] })

function finish(history, gym, w) {
  const st = clone(DEF)
  st.gyms = [{ id: 'mx', name: 'Matrix' }, { id: 'gf', name: 'Gigafit' }]
  st.workouts = history
  st.active = { id: 'fin', d: '2026-09-28', start: Date.now() - 600000, name: 'Push', bw: null, cur: 0,
    entries: [{ id: '0025', gym, target: { sets: 1, reps: 5, weight: w }, sets: [{ w, r: 5, done: true }] }] }
  useStore.setState({ S: st, user: null })
  finishWorkoutNow()
  return useStore.getState().S.workouts.at(-1).prs
}

beforeEach(() => { localStorage.clear(); useUI.setState({ sheets: [], timer: null, work: null }) })

describe('records at the finish are the machine\'s own', () => {
  const history = [past('2026-09-01', 100, 'mx'), past('2026-09-08', 60, 'gf')]

  it('counts a Gigafit best that stays under the Matrix one', () => {
    expect(finish(history, 'gf', 65)).toEqual(['0025'])
  })

  it('records nothing the first time on a machine', () => {
    expect(finish([past('2026-09-01', 100, 'mx')], 'gf', 120)).toEqual([])
  })

  it('still counts the very first time ever', () => {
    expect(finish([], 'gf', 40)).toEqual(['0025'])
  })
})
