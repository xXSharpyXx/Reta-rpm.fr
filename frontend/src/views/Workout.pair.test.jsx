// @vitest-environment happy-dom
// Pairing exercises into a superset is one visible button on the exercise, by default.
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
const ex = id => ({ id, target: { mode: 'reps', sets: 1, reps: 10, weight: 20 }, sets: [{ w: 20, r: 10, done: false }] })

let root
let container
function renderWorkout(cur) {
  const S = clone(DEF)
  S.active = { id: 'pair-test', d: '2026-09-23', start: Date.now(), routineId: null, name: 'Push', bw: null, cur, entries: [ex('0025'), ex('0334'), ex('0001')] }
  useStore.setState({ S, user: null })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root.render(<MemoryRouter><Workout /></MemoryRouter>))
}
const button = text => [...container.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') || b.textContent.trim()) === text)

beforeEach(() => { localStorage.clear(); useUI.setState({ sheets: [], toastMsg: '', timer: null, work: null }) })
afterEach(() => { if (root) act(() => root.unmount()); if (container) container.remove(); root = null; container = null })

describe('superset pairing buttons', () => {
  it('are on the exercise by default', () => {
    renderWorkout(1)
    expect(button('Make superset with previous')).toBeTruthy()
    expect(button('Make superset with next')).toBeTruthy()
  })
  it('pair the exercise with its neighbour in one tap', () => {
    renderWorkout(1)
    act(() => button('Make superset with next').click())
    const entries = useStore.getState().S.active.entries
    expect(entries[1].sg).toBeTruthy()
    expect(entries[1].sg).toBe(entries[2].sg)
    expect(entries[0].sg).toBeFalsy()
  })
})
