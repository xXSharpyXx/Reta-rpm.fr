// @vitest-environment happy-dom
// The finish summary starts the Coach's read of the saved session, shows a loading line while it
// runs, never blocks, and keeps the explanation behind an "Advice" button.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRoot } from 'react-dom/client'

const api = vi.hoisted(() => ({ requestNext: vi.fn(), coachStatus: vi.fn(), resolvePending: vi.fn(async () => ({})), settleAwaited: vi.fn() }))
vi.mock('./lib/coach-api.js', () => api)
import { DEF, useStore } from './store/useStore.js'
import { useUI } from './store/useUI.js'
import { useNextReview } from './lib/next-review.js'
import { finishWorkoutNow } from './sheets.jsx'

const clone = v => JSON.parse(JSON.stringify(v))
const mounted = []
let host

function renderTopSheet() {
  const sheet = useUI.getState().sheets.at(-1)
  host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push(root)
  act(() => root.render(sheet.render(() => useUI.getState().closeSheet(sheet.id))))
}
const settle = () => act(async () => { await new Promise(r => setTimeout(r, 0)) })
const bench = { id: '0025', rid: 'r1', target: { sets: 1, reps: 5, weight: 60 }, sets: [{ w: 60, r: 5, done: true }] }

function install() {
  const st = clone(DEF)
  st.routines = [{ id: 'r1', name: 'Push A', ex: [{ id: '0025', sets: 1, reps: 5, weight: 60 }] }]
  st.active = { id: 'fin', d: '2026-09-28', start: Date.now() - 20 * 60000, routineIds: ['r1'], routineId: 'r1', name: 'Push A', bw: null, cur: 0, entries: [clone(bench)] }
  useStore.setState({ S: st, user: null })
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  localStorage.clear()
  vi.clearAllMocks()
  useNextReview.setState({ byId: {} })
  useUI.setState({ sheets: [], timer: null, work: null })
})
afterEach(() => {
  mounted.splice(0).forEach(r => act(() => r.unmount()))
  document.body.innerHTML = ''
})

describe('finish summary: the Coach reads the session', () => {
  it('shows a loading line while it runs, the numbers once it is done, and the advice on demand', async () => {
    let release
    api.requestNext.mockResolvedValue({ job: { id: 'j' } })
    api.coachStatus.mockImplementation(() => new Promise(r => { release = () => r({ job: null, pending: { kind: 'next', workout: { id: useStore.getState().S.workouts.at(-1).id }, summary: 'Go up a step.', exercises: [{ id: '0025', weight: 62.5, reps: 5, sets: 1, reason: 'clean' }] } }) }))
    install()
    act(() => finishWorkoutNow())
    renderTopSheet()
    await settle()
    expect(api.requestNext).toHaveBeenCalledOnce()
    expect(host.querySelector('[data-thinking]')).toBeTruthy()
    act(() => host.querySelector('[data-advice]').click())
    expect(host.querySelector('[data-advice-text]').textContent).toContain('still thinking')
    await vi.waitFor(() => expect(release).toBeTypeOf('function'), { timeout: 5000 })
    await act(async () => { release(); await new Promise(r => setTimeout(r, 0)) })
    await vi.waitFor(() => expect(host.querySelector('[data-thinking]')).toBeNull())
    expect(useStore.getState().S.nextPlan['0025']).toMatchObject({ w: 62.5 })
    expect(host.querySelector('[data-advice-text]').textContent).toContain('Go up a step.')
  })

  it('without a Coach the rules answer, the summary says so, and nothing waits', async () => {
    api.requestNext.mockRejectedValue(Object.assign(new Error('off'), { code: 'off' }))
    install()
    act(() => finishWorkoutNow())
    renderTopSheet()
    await settle()
    expect(host.querySelector('[data-thinking]')).toBeNull()
    expect(host.querySelector('[data-next="w"]')).toBeTruthy()
    act(() => host.querySelector('[data-advice]').click())
    expect(host.querySelector('[data-advice-text]').textContent).toContain('usual rules')
  })
})
