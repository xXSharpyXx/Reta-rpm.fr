// @vitest-environment happy-dom
// The Reorder screen of a running workout: a round picture and the name per exercise, a minus to
// take one out on the left, a handle to move it on the right.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { DEF, useStore } from '../store/useStore.js'
import WorkoutReorder from './WorkoutReorder.jsx'

const mounted = []
function render(node) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push([root, host])
  act(() => root.render(node))
  return host
}
beforeEach(() => { globalThis.IS_REACT_ACT_ENVIRONMENT = true; useStore.setState({ S: structuredClone(DEF), user: null }) })
afterEach(() => { act(() => mounted.splice(0).forEach(([root, host]) => { root.unmount(); host.remove() })) })

const entries = [{ id: '0025' }, { id: '0334', sg: 's1' }, { id: '0001', sg: 's1' }, { id: '0043' }]
const props = () => ({ entries, onMove: vi.fn(), onRemove: vi.fn(), onDone: vi.fn(), onBack: vi.fn() })

describe('WorkoutReorder', () => {
  it('shows one row per block, a superset as one row with both members', () => {
    const host = render(<WorkoutReorder {...props()} />)
    expect(host.querySelectorAll('[data-reorder-row]').length).toBe(3)
    expect(host.querySelectorAll('[data-reorder-remove]').length).toBe(4)
  })
  it('moves a block with the arrow keys on its handle', () => {
    const p = props()
    const host = render(<WorkoutReorder {...p} />)
    const handles = host.querySelectorAll('[data-reorder-handle]')
    act(() => { handles[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })) })
    expect(p.onMove).toHaveBeenCalledWith(0, 1)
  })
  it('asks to remove the exercise whose minus was pressed, by its entry index', () => {
    const p = props()
    const host = render(<WorkoutReorder {...p} />)
    act(() => host.querySelectorAll('[data-reorder-remove]')[2].click())
    expect(p.onRemove).toHaveBeenCalledWith(2)
  })
  it('closes with Done and with the back arrow', () => {
    const p = props()
    const host = render(<WorkoutReorder {...p} />)
    act(() => host.querySelector('[data-reorder-done]').click())
    act(() => host.querySelector('[data-reorder-back]').click())
    expect(p.onDone).toHaveBeenCalledTimes(1)
    expect(p.onBack).toHaveBeenCalledTimes(1)
  })
})
