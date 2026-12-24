// @vitest-environment happy-dom
// The plan page after Finish starts the Coach's read of the saved session, shows a loading line while
// it runs, never blocks Apply, swaps in what the Coach decided, and keeps the explanation behind an
// "Advice" button. Refuse goes back to the routine's own numbers.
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
const settle = () => act(async () => { await new Promise(r => setTimeout(r, 0)) })

function install() {
  const st = clone(DEF)
  st.routines = [{ id: 'r1', name: 'Push A', ex: [{ id: '0025', sets: 2, reps: 5, weight: 60 }] }]
  st.active = {
    id: 'fin', d: '2026-09-28', start: Date.now() - 20 * 60000, routineIds: ['r1'], routineId: 'r1', name: 'Push A', bw: null, cur: 0,
    entries: [{ id: '0025', rid: 'r1', target: { sets: 2, reps: 5, weight: 60 }, sets: [{ w: 70, r: 5, done: true }, { w: 70, r: 5, done: true }] }],
  }
  useStore.setState({ S: st, user: null })
}
async function finish() {
  act(() => finishWorkoutNow())
  const sheet = useUI.getState().sheets.at(-1)
  host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push(root)
  act(() => root.render(sheet.render(() => useUI.getState().closeSheet(sheet.id))))
  await settle()
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  localStorage.clear()
  vi.clearAllMocks()
  useNextReview.setState({ byId: {} })
  useUI.setState({ sheets: [], timer: null, work: null, toastMsg: '' })
})
afterEach(() => {
  mounted.splice(0).forEach(r => act(() => r.unmount()))
  document.body.innerHTML = ''
})

describe('finish plan: the Coach reads the session', () => {
  it('shows a loading line while it runs, then the Coach\'s numbers and its advice', async () => {
    let release
    api.requestNext.mockResolvedValue({ job: { id: 'j' } })
    api.coachStatus.mockImplementation(() => new Promise(r => {
      release = () => r({ job: null, pending: { kind: 'next', workout: { id: useStore.getState().S.workouts.at(-1).id }, summary: 'Go up a step.', exercises: [{ id: '0025', weight: 72.5, reps: 5, sets: 3, reason: 'clean' }] } })
    }))
    install()
    await finish()
    expect(api.requestNext).toHaveBeenCalledOnce()
    expect(host.querySelector('[data-thinking]')).toBeTruthy()
    act(() => host.querySelector('[data-advice]').click())
    expect(host.querySelector('[data-advice-text]').textContent).toContain('still thinking')
    await vi.waitFor(() => expect(release).toBeTypeOf('function'), { timeout: 5000 })
    await act(async () => { release(); await new Promise(r => setTimeout(r, 0)) })
    await vi.waitFor(() => expect(host.querySelector('[data-thinking]')).toBeNull())
    expect(host.querySelector('[data-plan-card="0025"] .setrow input').value).toBe('72.5')
    expect(host.querySelector('[data-next-sets]').textContent).toContain('3')
    expect(host.querySelector('[data-reason]').textContent).toContain('clean')
    expect(host.querySelector('[data-advice-text]').textContent).toContain('Go up a step.')
  })

  it('without a Coach the rules answer, and the advice says so', async () => {
    api.requestNext.mockRejectedValue(Object.assign(new Error('off'), { code: 'off' }))
    install()
    await finish()
    expect(host.querySelector('[data-thinking]')).toBeNull()
    act(() => host.querySelector('[data-advice]').click())
    expect(host.querySelector('[data-advice-text]').textContent).toContain('usual rules')
  })

  it('Refuse goes back to the routine\'s numbers, not today\'s', async () => {
    api.requestNext.mockRejectedValue(new Error('off'))
    install()
    await finish()
    act(() => host.querySelector('[data-plan-card="0025"] [data-refuse]').click())
    act(() => [...host.querySelectorAll('button')].find(b => b.textContent.trim() === 'Apply').click())
    const entry = useStore.getState().S.workouts.at(-1).entries[0]
    expect(entry.next).toEqual({ w: 60, r: 5 })
  })

  it('Validate shows it took', async () => {
    api.requestNext.mockRejectedValue(new Error('off'))
    install()
    await finish()
    act(() => host.querySelector('[data-plan-card="0025"] [data-validate]').click())
    expect(host.querySelector('[data-validated]')).toBeTruthy()
  })
})
