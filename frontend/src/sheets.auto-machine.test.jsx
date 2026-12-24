// @vitest-environment happy-dom
// Starting a session where the phone knows the gym sets the machines, with an Undo.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const here = vi.hoisted(() => ({ value: null }))
vi.mock('./lib/gym-detect.js', () => ({ machineHere: vi.fn(async () => here.value) }))

import { DEF, useStore } from './store/useStore.js'
import { useUI } from './store/useUI.js'
import { beginWorkout } from './sheets.jsx'

const settle = () => new Promise(r => setTimeout(r, 0))
const gymsNow = () => useStore.getState().S.active.entries.map(e => e.gym)

beforeEach(() => {
  localStorage.clear()
  useUI.setState({ sheets: [], toastMsg: '', toastAction: null, timer: null, work: null })
  const S = JSON.parse(JSON.stringify(DEF))
  S.gyms = [{ id: 'mx', name: 'Matrix' }, { id: 'gf', name: 'Gigafit' }]
  // '0007' is a cable pulldown, '0025' a barbell press.
  S.routines = [{ id: 'r1', name: 'Pull', ex: [{ id: '0007', sets: 2, reps: 8, weight: 40 }, { id: '0025', sets: 2, reps: 8, weight: 60 }] }]
  useStore.setState({ S, user: null })
})

describe('the machine list of the gym you are in', () => {
  it('is set on the machine exercises only, and Undo takes it back', async () => {
    here.value = { id: 'gf', name: 'Gigafit' }
    beginWorkout(['r1'], null)
    await settle()
    expect(gymsNow()).toEqual(['gf', undefined])
    expect(useUI.getState().toastMsg).toContain('Gigafit')
    useUI.getState().toastAction.run()
    expect(gymsNow()).toEqual([undefined, undefined])
  })

  // The fix can take seconds: whatever was set by hand meanwhile stays.
  it('leaves alone an exercise touched while the phone was looking', async () => {
    here.value = { id: 'gf', name: 'Gigafit' }
    beginWorkout(['r1'], null)
    useStore.getState().update(s => { s.active.entries[0].sets[0].w = 55 })
    await settle()
    expect(gymsNow()).toEqual([undefined, undefined])
    expect(useStore.getState().S.active.entries[0].sets[0].w).toBe(55)
  })

  it('changes nothing when the phone cannot tell', async () => {
    here.value = null
    beginWorkout(['r1'], null)
    await settle()
    expect(gymsNow()).toEqual([undefined, undefined])
    expect(useUI.getState().toastMsg).toBe('')
  })
})
