// @vitest-environment happy-dom
// After Finish with a Coach the lifter agreed to: the session note is asked first, the Coach reads
// it before choosing, nothing computed by a rule is proposed meanwhile, and a Coach that cannot
// answer leaves today's weights.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRoot } from 'react-dom/client'

const api = vi.hoisted(() => ({ requestNext: vi.fn(), coachStatus: vi.fn(), resolvePending: vi.fn(async () => ({})), settleAwaited: vi.fn() }))
vi.mock('./lib/coach-api.js', () => api)
vi.mock('./lib/use-coach-gate.js', () => ({ useCoachGate: () => ({ known: true, ok: true }) }))
import { DEF, useStore } from './store/useStore.js'
import { useUI } from './store/useUI.js'
import { useNextReview } from './lib/next-review.js'
import { finishWorkoutNow } from './sheets.jsx'

const clone = v => JSON.parse(JSON.stringify(v))
const mounted = []
let host
const settle = () => act(async () => { await new Promise(r => setTimeout(r, 0)) })
const click = sel => act(async () => { host.querySelector(sel).click(); await new Promise(r => setTimeout(r, 0)) })
const button = label => [...host.querySelectorAll('button')].find(b => b.textContent.trim() === label)

async function finish() {
  const st = clone(DEF)
  st.coach = { consent: { agreedAt: 1 } }
  st.routines = [{ id: 'r1', name: 'Push A', ex: [{ id: '0025', sets: 2, reps: 5, weight: 60 }] }]
  st.active = {
    id: 'fin', d: '2026-09-28', start: Date.now() - 20 * 60000, routineIds: ['r1'], routineId: 'r1', name: 'Push A', bw: null, cur: 0,
    entries: [{ id: '0025', rid: 'r1', target: { sets: 2, reps: 5, weight: 60 }, sets: [{ w: 70, r: 5, done: true }, { w: 70, r: 5, done: true }] }],
  }
  useStore.setState({ S: st, user: null, pushState: async () => {} })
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

describe('finish with the Coach', () => {
  it('asks for the note first, saves it, then asks the Coach and shows no numbers while it thinks', async () => {
    api.requestNext.mockResolvedValue({ job: { id: 'j' } })
    api.coachStatus.mockImplementation(() => new Promise(() => {}))
    await finish()
    expect(host.querySelector('[data-finish-feeling]')).toBeTruthy()
    expect(api.requestNext).not.toHaveBeenCalled()
    act(() => button('Back pain').click())
    await click('[data-send-feeling]')
    expect(useStore.getState().S.workouts.at(-1).note).toBe('Back pain')
    expect(api.requestNext).toHaveBeenCalledOnce()
    expect(host.querySelector('[data-thinking]')).toBeTruthy()
    expect(host.querySelector('[data-plan-card]')).toBeNull()
    await click('[data-no-wait]')
    expect(host.querySelector('textarea').value).toBe('Back pain')
  })

  it('a Coach that cannot answer leaves today’s weights, not the rules’, and can be asked again', async () => {
    api.requestNext.mockRejectedValue(new Error('off'))
    await finish()
    await click('[data-send-feeling]')
    expect(host.querySelector('[data-ai-failed]')).toBeTruthy()
    expect(host.querySelector('[data-plan-card="0025"] .setrow input').value).toBe('70')
    await click('[data-ai-retry]')
    expect(api.requestNext).toHaveBeenCalledTimes(2)
    act(() => button('Apply').click())
    expect(useStore.getState().S.workouts.at(-1).entries[0].next).toEqual({ w: 70, r: 5 })
  })
})
