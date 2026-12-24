import { describe, expect, it } from 'vitest'
import { liveRecord } from './live-record.js'

const set = (w, done = true, over = {}) => ({ w, r: 5, done, ...over })
const past = (w, gym) => ({ id: gym + w, d: '2026-10-01', entries: [{ id: '0025', gym, sets: [set(w)] }] })
const S = workouts => ({ unit: 'kg', gyms: [{ id: 'mx', name: 'Matrix' }, { id: 'gf', name: 'Gigafit' }], workouts, exWeights: {} })
const entry = (sets, gym = 'gf') => ({ id: '0025', gym, sets })

describe('is the set just ticked a record', () => {
  const log = S([past(100, 'mx'), past(60, 'gf')])

  it('is, when it beats this machine, whatever another one did', () => {
    expect(liveRecord(log, entry([set(65)]), 0)).toEqual({ w: 65, gym: 'gf' })
  })

  it('is not at or under the machine best', () => {
    expect(liveRecord(log, entry([set(60)]), 0)).toBe(null)
    expect(liveRecord(log, entry([set(65)], 'mx'), 0)).toBe(null)
  })

  it('is announced once: a second set at that weight says nothing, a heavier one does', () => {
    expect(liveRecord(log, entry([set(65), set(65)]), 1)).toBe(null)
    expect(liveRecord(log, entry([set(65), set(70)]), 1)).toEqual({ w: 70, gym: 'gf' })
  })

  it('is never a warm-up, an unticked row or a first time', () => {
    expect(liveRecord(log, entry([set(90, true, { warmup: true, phase: 'warmup' })]), 0)).toBe(null)
    expect(liveRecord(log, entry([set(90, false)]), 0)).toBe(null)
    expect(liveRecord(S([past(100, 'mx')]), entry([set(120)]), 0)).toBe(null)
    expect(liveRecord(S([]), entry([set(40)]), 0)).toBe(null)
  })

  it('works with no machine at all, against the whole log', () => {
    expect(liveRecord(S([past(100, 'mx')]), { id: '0025', sets: [set(105)] }, 0)).toEqual({ w: 105, gym: null })
  })
})
