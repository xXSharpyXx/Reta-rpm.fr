// @vitest-environment happy-dom
// Swiping the row under the week strip changes the day, one day at a time, and the neighbouring day
// is what follows the finger (SwipeCards' preview).
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { DEF, useStore } from '../store/useStore.js'
import { todayISO, isoOf } from '../lib/format.js'
import Home from './Home.jsx'

const swipe = vi.hoisted(() => ({ props: null }))
vi.mock('../components/SwipeCards.jsx', () => ({
  default: props => { swipe.props = props; return <div data-swipe>{props.children}</div> },
}))
vi.mock('react-router-dom', () => ({ useNavigate: () => () => {} }))
vi.mock('../sheets.jsx', () => ({
  starterPlanSheet: vi.fn(), bwSheet: vi.fn(), goalSheet: vi.fn(), dayOverrideSheet: vi.fn(),
  calendarSheet: vi.fn(), startFlow: vi.fn(), bwDeltaColor: () => '',
}))

const iso = n => { const d = new Date(todayISO() + 'T12:00:00'); d.setDate(d.getDate() + n); return isoOf(d) }
let host, root
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const S = JSON.parse(JSON.stringify(DEF))
  S.routines = [{ id: 'r1', name: 'Legs', emoji: null, ex: [{ id: '0025' }] }]
  S.week = { [new Date(iso(1) + 'T12:00:00').getDay()]: ['r1'] }
  useStore.setState({ S, user: null })
  host = document.createElement('div'); document.body.appendChild(host)
  root = createRoot(host)
  act(() => root.render(<Home />))
})
afterEach(() => { act(() => root.unmount()); host.remove() })

describe('Home day swipe', () => {
  it('starts on today with a window of days around it', () => {
    expect(swipe.props.index).toBe(swipe.props.count >> 1)
    expect(host.querySelector('.home-day .today-row')).toBeTruthy()
    expect(host.querySelector('[data-day-row]')).toBeNull()
  })
  it('a swipe to the next day shows tomorrow, and the preview already names the day after', () => {
    act(() => swipe.props.onNavigate(1))
    const row = host.querySelector('[data-day-row]')
    expect(row.dataset.dayRow).toBe(iso(1))
    expect(row.textContent).toContain('Legs')
    const preview = document.createElement('div')
    const root2 = createRoot(preview)
    act(() => root2.render(swipe.props.renderPreview(1)))
    expect(preview.querySelector('[data-day-row]').dataset.dayRow).toBe(iso(2))
    act(() => root2.unmount())
  })
  it('swiping back returns to the real today row', () => {
    act(() => swipe.props.onNavigate(1))
    act(() => swipe.props.onNavigate(-1))
    expect(host.querySelector('.home-day .today-row[data-day-row]')).toBeNull()
    expect(host.querySelector('.home-day .today-row')).toBeTruthy()
  })
})
