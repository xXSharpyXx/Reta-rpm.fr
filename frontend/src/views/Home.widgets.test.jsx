// @vitest-environment happy-dom
// Home's cards under the calendar are widgets: held to edit, hidden, added back, reordered; the
// calendar card stays on top.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { DEF, useStore } from '../store/useStore.js'
import Home from './Home.jsx'

vi.mock('react-router-dom', () => ({ useNavigate: () => () => {} }))
vi.mock('../sheets.jsx', () => ({
  starterPlanSheet: vi.fn(), bwSheet: vi.fn(), goalSheet: vi.fn(), dayOverrideSheet: vi.fn(),
  calendarSheet: vi.fn(), startFlow: vi.fn(), bwDeltaColor: () => '', weighInsSheet: vi.fn(),
}))

let host, root
const S = () => useStore.getState().S
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers()
  const st = JSON.parse(JSON.stringify(DEF))
  st.routines = [{ id: 'r1', name: 'Legs', emoji: null, ex: [{ id: '0025' }] }]
  useStore.setState({ S: st, user: null })
  host = document.createElement('div'); document.body.appendChild(host)
  root = createRoot(host)
  act(() => root.render(<Home />))
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers() })

const hold = el => {
  act(() => { el.dispatchEvent(new Event('pointerdown', { bubbles: true })) })
  act(() => { vi.advanceTimersByTime(600) })
}

describe('Home widgets', () => {
  it('shows the old cards by default, each wrapped to be held', () => {
    expect(host.querySelectorAll('[data-widget-held]').length).toBe(3)
    expect(host.querySelector('[data-widget-editor]')).toBeNull()
  })
  it('a hold opens the editor with a Done button at the top right, and Done closes it', () => {
    hold(host.querySelector('[data-widget-held]'))
    expect(host.querySelector('[data-widget-editor]')).toBeTruthy()
    expect(host.querySelector('.hdr [data-widgets-done]')).toBeTruthy()
    act(() => host.querySelector('[data-widgets-done]').click())
    expect(host.querySelector('[data-widget-editor]')).toBeNull()
  })
  it('a tap does not open it', () => {
    const el = host.querySelector('[data-widget-held]')
    act(() => { el.dispatchEvent(new Event('pointerdown', { bubbles: true })) })
    act(() => { el.dispatchEvent(new Event('pointerup', { bubbles: true })) })
    act(() => { vi.advanceTimersByTime(600) })
    expect(host.querySelector('[data-widget-editor]')).toBeNull()
  })
  it('hides a widget and adds one back, and the choice is stored', () => {
    hold(host.querySelector('[data-widget-held]'))
    act(() => host.querySelector('[data-widget-hide="weight"]').click())
    expect(S().homeWidgets.hidden).toContain('weight')
    act(() => host.querySelector('[data-widget-plus]').click())
    act(() => host.querySelector('[data-widget-add="measurements"]').click())
    act(() => host.querySelector('[data-widgets-done]').click())
    expect(host.textContent).toContain('Body measurements')
    expect(host.querySelectorAll('[data-widget-held]').length).toBe(3)
  })
  it('the cards stay visible while editing, each with its minus and a plus below', () => {
    hold(host.querySelector('[data-widget-held]'))
    expect(host.querySelectorAll('[data-widget-row]').length).toBe(3)
    expect(host.querySelector('[data-widget-row="weight"] .widget-edit-minus')).toBeTruthy()
    expect(host.querySelector('[data-widget-plus]')).toBeTruthy()
    act(() => host.querySelector('[data-widget-plus]').click())
    expect(host.querySelector('[data-widget-off="measurements"]')).toBeTruthy()
  })
  it('puts a card on half a line, in the editor and on Home', () => {
    hold(host.querySelector('[data-widget-held]'))
    act(() => host.querySelector('[data-widget-size="weight"]').click())
    act(() => host.querySelector('[data-widget-size="streak"]').click())
    act(() => host.querySelector('[data-widgets-done]').click())
    expect(host.querySelectorAll('.widget-grid > .half').length).toBe(2)
  })
  it('a held card follows the finger to another place; a swipe before that moves nothing', () => {
    hold(host.querySelector('[data-widget-held]'))
    const grab = id => host.querySelector(`[data-widget-row="${id}"] .widget-edit-grab`)
    const point = (type, x, y) => Object.assign(new Event(type, { bubbles: true }), { pointerId: 1, button: 0, clientX: x, clientY: y })
    // Cards stacked 100 px apart, as the grid would lay them out.
    const rows = [...host.querySelectorAll('[data-widget-row]')]
    rows.forEach((el, i) => Object.entries({ offsetTop: i * 100, offsetLeft: 0, offsetWidth: 300, offsetHeight: 90 })
      .forEach(([k, v]) => Object.defineProperty(el, k, { configurable: true, get: () => v })))
    act(() => { grab('checkin').dispatchEvent(point('pointerdown', 10, 10)) })
    act(() => { window.dispatchEvent(point('pointermove', 10, 220)) })
    act(() => { window.dispatchEvent(point('pointerup', 10, 220)) })
    expect(S().homeWidgets).toBeNull()
    act(() => { grab('checkin').dispatchEvent(point('pointerdown', 10, 10)) })
    act(() => { vi.advanceTimersByTime(300) })
    act(() => { window.dispatchEvent(point('pointermove', 10, 220)) })
    act(() => { window.dispatchEvent(point('pointerup', 10, 220)) })
    expect(S().homeWidgets.order.slice(0, 3)).toEqual(['weight', 'streak', 'checkin'])
  })
  it('offers the new cards, and each of them draws', () => {
    hold(host.querySelector('[data-widget-held]'))
    for (const id of ['next', 'quick', 'week', 'records', 'stopwatch', 'timer', 'onerm']) {
      if (!host.querySelector(`[data-widget-add="${id}"]`)) act(() => host.querySelector('[data-widget-plus]').click())
      act(() => host.querySelector(`[data-widget-add="${id}"]`).click())
    }
    act(() => host.querySelector('[data-widgets-done]').click())
    for (const label of ['Next session', 'Quick start', 'My week', 'Latest records', 'Stopwatch', 'Timer', '1RM calculator']) expect(host.textContent).toContain(label)
  })
  it('going back leaves the editor with the changes kept, and Done does not strand a history entry', () => {
    hold(host.querySelector('[data-widget-held]'))
    act(() => host.querySelector('[data-widget-hide="weight"]').click())
    expect(history.state?.openGymWidgets).toBe(true)
    act(() => { window.dispatchEvent(new PopStateEvent('popstate')) })
    expect(host.querySelector('[data-widget-editor]')).toBeNull()
    expect(S().homeWidgets.hidden).toContain('weight')
    hold(host.querySelector('[data-widget-held]'))
    act(() => host.querySelector('[data-widgets-done]').click())
    expect(host.querySelector('[data-widget-editor]')).toBeNull()
  })
})
