// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  requestNext: vi.fn(), coachStatus: vi.fn(), resolvePending: vi.fn(async () => ({})), settleAwaited: vi.fn(),
}))
vi.mock('./coach-api.js', () => api)
import { useStore, DEF } from '../store/useStore.js'
import { useNextReview, startNextReview } from './next-review.js'

const reviewed = id => useNextReview.getState().byId[id]
const wait = () => new Promise(r => setTimeout(r, 5))

beforeEach(() => {
  vi.clearAllMocks()
  useNextReview.setState({ byId: {} })
  useStore.setState({ S: JSON.parse(JSON.stringify(DEF)), user: null })
})

describe('startNextReview', () => {
  it('asks once, waits for the job, applies the answer and frees the slot', async () => {
    api.requestNext.mockResolvedValue({ job: { id: 'j1' } })
    api.coachStatus
      .mockResolvedValueOnce({ job: { id: 'j1' } })
      .mockResolvedValueOnce({ job: null, pending: { kind: 'next', workout: { id: 'w1' }, summary: 'Up a step', exercises: [{ id: 'a', weight: 62.5, reps: 8, sets: 3, reason: 'up' }] } })
    startNextReview('w1', { poll: 1 })
    startNextReview('w1', { poll: 1 })
    expect(api.requestNext).toHaveBeenCalledTimes(1)
    expect(reviewed('w1').state).toBe('running')
    await vi.waitFor(() => expect(reviewed('w1').state).toBe('done'))
    expect(reviewed('w1').summary).toBe('Up a step')
    expect(useStore.getState().S.nextPlan.a).toMatchObject({ w: 62.5, from: 'w1' })
    expect(api.resolvePending).toHaveBeenCalled()
  })
  it('falls back to the rules when the Coach is off or refuses', async () => {
    api.requestNext.mockRejectedValue(Object.assign(new Error('off'), { code: 'off' }))
    startNextReview('w2', { poll: 1 })
    await vi.waitFor(() => expect(reviewed('w2').state).toBe('rules'))
    expect(useStore.getState().S.nextPlan).toEqual({})
  })
  it('falls back to the rules when the job ends without an answer', async () => {
    api.requestNext.mockResolvedValue({ job: { id: 'j3' } })
    api.coachStatus.mockResolvedValue({ job: null, pending: null, lastError: { errorClass: 'unusable' } })
    startNextReview('w3', { poll: 1 })
    await vi.waitFor(() => expect(reviewed('w3').state).toBe('rules'))
  })
  it('gives up at the ceiling', async () => {
    api.requestNext.mockResolvedValue({ job: { id: 'j4' } })
    api.coachStatus.mockResolvedValue({ job: { id: 'j4' } })
    startNextReview('w4', { poll: 1, ceiling: 20 })
    await vi.waitFor(() => expect(reviewed('w4').state).toBe('rules'))
  })
})
