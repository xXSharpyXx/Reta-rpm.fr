// @vitest-environment happy-dom
// The numbered chips at the top of a workout: a tap still jumps to the exercise, a long press then a
// drag moves it to another place.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import WorkoutChips from './WorkoutChips.jsx'

const mounted = []
function render(node) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push([root, host])
  act(() => root.render(node))
  return host
}
beforeEach(() => { globalThis.IS_REACT_ACT_ENVIRONMENT = true; vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers(); act(() => mounted.splice(0).forEach(([root, host]) => { root.unmount(); host.remove() })) })

const entries = ['0025', '0334', '0001', '0043'].map(id => ({ id, sets: [{ done: false }] }))
// happy-dom has no layout: give each chip a 40 px slot along x.
const lay = host => host.querySelectorAll('.wchip').forEach((el, i) => { el.getBoundingClientRect = () => ({ left: i * 40, right: i * 40 + 36, top: 0, bottom: 36, width: 36, height: 36 }) })
const ptr = (el, type, x) => act(() => { const e = new Event(type, { bubbles: true }); Object.assign(e, { clientX: x, clientY: 10, pointerId: 1, button: 0 }); el.dispatchEvent(e) })

describe('WorkoutChips reorder', () => {
  it('moves a chip after a long press and a drag', () => {
    const onReorder = vi.fn(), onPick = vi.fn()
    const host = render(<WorkoutChips entries={entries} cur={0} onPick={onPick} onReorder={onReorder} />)
    lay(host)
    const chips = host.querySelectorAll('.wchip')
    ptr(chips[2], 'pointerdown', 90)
    act(() => { vi.advanceTimersByTime(520) })
    ptr(chips[2], 'pointermove', 20)
    ptr(chips[2], 'pointerup', 20)
    expect(onReorder).toHaveBeenCalledWith(2, 0)
    expect(onPick).not.toHaveBeenCalled()
  })
  it('still picks the exercise on a quick tap', () => {
    const onReorder = vi.fn(), onPick = vi.fn()
    const host = render(<WorkoutChips entries={entries} cur={0} onPick={onPick} onReorder={onReorder} />)
    lay(host)
    const chip = host.querySelectorAll('.wchip')[1]
    ptr(chip, 'pointerdown', 50)
    ptr(chip, 'pointerup', 50)
    act(() => chip.click())
    expect(onPick).toHaveBeenCalledTimes(1)
    expect(onReorder).not.toHaveBeenCalled()
  })
  it('does not start a drag when the strip is scrolled before the press is long enough', () => {
    const onReorder = vi.fn()
    const host = render(<WorkoutChips entries={entries} cur={0} onPick={() => {}} onReorder={onReorder} />)
    lay(host)
    const chip = host.querySelectorAll('.wchip')[2]
    ptr(chip, 'pointerdown', 90)
    ptr(chip, 'pointermove', 40)
    act(() => { vi.advanceTimersByTime(600) })
    ptr(chip, 'pointerup', 40)
    expect(onReorder).not.toHaveBeenCalled()
  })
})
