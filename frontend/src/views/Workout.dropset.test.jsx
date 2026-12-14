// @vitest-environment happy-dom
// A drop set (a lighter run straight after the last working set, to reach failure) is one visible
// button away on every exercise, and it is extra work on the set, not a set of the plan.
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Workout from './Workout.jsx'
import { DEF, useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'

vi.mock('../lib/sound.js', () => ({ beep: vi.fn(), chime: vi.fn(), vibrate: vi.fn(), alertBuzz: vi.fn(), unlock: vi.fn() }))
vi.mock('../lib/api.js', () => ({ api: vi.fn(() => Promise.resolve({})), appBase: () => '/' }))

globalThis.IS_REACT_ACT_ENVIRONMENT = true
const clone = value => JSON.parse(JSON.stringify(value))
const press = () => ({ id: '0025', target: { mode: 'reps', sets: 2, reps: 10, weight: 100 }, sets: [{ w: 100, r: 10, done: true }, { w: 100, r: 10, done: false }] })

let root
let container
function renderWorkout(entries, wc) {
  const S = clone(DEF)
  if (wc) S.wc = wc
  S.active = { id: 'drop-test', d: '2026-09-23', start: Date.now(), routineId: null, name: 'Legs', bw: null, cur: 0, entries }
  useStore.setState({ S, user: null })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root.render(<MemoryRouter><Workout /></MemoryRouter>))
}
const dropButton = () => [...container.querySelectorAll('button')].find(b => b.textContent.trim() === 'Drop set')

beforeEach(() => { localStorage.clear(); useUI.setState({ sheets: [], toastMsg: '', timer: null, work: null }) })
afterEach(() => { if (root) act(() => root.unmount()); if (container) container.remove(); root = null; container = null })

describe('Drop set button', () => {
  it('is there without turning on the set shortcuts', () => {
    renderWorkout([press()])
    expect(dropButton()).toBeTruthy()
  })
  it('adds a lighter drop to the last working set and leaves the number of sets alone', () => {
    renderWorkout([press()])
    act(() => dropButton().click())
    const sets = useStore.getState().S.active.entries[0].sets
    expect(sets).toHaveLength(2)
    expect(sets[1].type).toBe('dropset')
    expect(sets[1].drops).toHaveLength(1)
    expect(sets[1].drops[0].w).toBeLessThan(100)
  })
  it('is not offered on a timed exercise', () => {
    renderWorkout([{ id: '1001', target: { mode: 'time', sets: 1, sec: 30 }, sets: [{ sec: 30, w: 0, done: false }] }])
    expect(dropButton()).toBeUndefined()
  })
})
