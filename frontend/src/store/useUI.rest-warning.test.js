// @vitest-environment happy-dom
// Ten seconds before the end of a rest the phone taps once, so you can get back under the bar.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../lib/sound.js', () => ({ beep: vi.fn(), chime: vi.fn(), vibrate: vi.fn(), alertBuzz: vi.fn() }))
vi.mock('../lib/api.js', () => ({ api: vi.fn(() => Promise.resolve({ ok: true })) }))

import { useUI } from './useUI.js'
import { alertBuzz } from '../lib/sound.js'

beforeEach(() => { vi.useFakeTimers(); useUI.setState({ timer: null }); alertBuzz.mockClear() })
afterEach(() => { useUI.getState().stopRest(); vi.useRealTimers() })

const warnings = () => alertBuzz.mock.calls.filter(([p]) => String(p) === '120').length

describe('warning before the end of a rest', () => {
  it('taps once at ten seconds left', () => {
    useUI.getState().startRest(30)
    vi.advanceTimersByTime(19000)
    expect(warnings()).toBe(0)
    vi.advanceTimersByTime(1000)
    expect(warnings()).toBe(1)
    vi.advanceTimersByTime(8000)
    expect(warnings()).toBe(1)
  })

  it('stays quiet on a rest too short for it to say anything', () => {
    useUI.getState().startRest(15)
    vi.advanceTimersByTime(14000)
    expect(warnings()).toBe(0)
  })
})
