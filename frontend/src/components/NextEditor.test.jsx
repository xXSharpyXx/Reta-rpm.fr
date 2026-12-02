// @vitest-environment happy-dom
// The finish summary's next-time fields: typed weight and reps, a sets stepper, and a way back to
// the routine's own numbers.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createRoot } from 'react-dom/client'
import { DEF, useStore } from '../store/useStore.js'
import { nextPlanFor } from '../lib/next-plan.js'
import NextEditor from './NextEditor.jsx'

const mounted = []
function render(node) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push([root, host])
  act(() => root.render(node))
  return host
}
const type = (input, value) => act(() => {
  Object.getOwnPropertyDescriptor(input.constructor.prototype, 'value').set.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
})
const blur = input => act(() => { input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })) })

const routine = { id: 'r1', name: 'A', prog: 'linear', ex: [{ id: 'bench', sets: 3, reps: 8, weight: 60, mode: 'reps' }] }
const row = { id: 'bench', today: [{ w: 60, r: 8 }], last: null, trend: null, next: { w: 62.5, r: 8, sets: 3, kind: 'up' } }
const Editor = () => { const S = useStore(s => s.S); return <NextEditor exId="bench" st={S} w={{ id: 'w1' }} row={row} routine={routine} cfg={routine.ex[0]} /> }
const field = (host, name) => host.querySelector(`[data-next="${name}"] input`)

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  useStore.setState({ S: { ...structuredClone(DEF), unit: 'kg', routines: [routine], workouts: [] }, user: null })
})
afterEach(() => { act(() => mounted.splice(0).forEach(([root, host]) => { root.unmount(); host.remove() })) })

describe('NextEditor', () => {
  it('starts from the proposal', () => {
    const host = render(<Editor />)
    expect(field(host, 'w').value).toBe('62.5')
    expect(field(host, 'r').value).toBe('8')
  })
  it('stores a typed weight', () => {
    const host = render(<Editor />)
    type(field(host, 'w'), '65')
    expect(nextPlanFor(useStore.getState().S, 'bench')).toMatchObject({ w: 65, r: 8, sets: 3, from: 'w1' })
  })
  it('keeps the last valid weight when the field is emptied', () => {
    const host = render(<Editor />)
    type(field(host, 'w'), '65')
    type(field(host, 'w'), '')
    blur(field(host, 'w'))
    expect(nextPlanFor(useStore.getState().S, 'bench').w).toBe(65)
    expect(field(host, 'w').value).toBe('65')
  })
  it('goes back to the routine\'s own numbers, never today\'s', () => {
    const host = render(<Editor />)
    type(field(host, 'w'), '70')
    act(() => host.querySelector('[data-next-reset]').click())
    expect(nextPlanFor(useStore.getState().S, 'bench')).toMatchObject({ w: 60, r: 8, sets: 3 })
  })
  it('reads green above today and red below it', () => {
    const host = render(<Editor />)
    expect(host.querySelector('.next-up')).toBeTruthy()
    type(field(host, 'w'), '55')
    expect(host.querySelector('.next-down')).toBeTruthy()
  })
})
