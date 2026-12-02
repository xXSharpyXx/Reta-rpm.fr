import { describe, expect, it } from 'vitest'
import { dayShift, clampDayOffset, DAY_SWIPE_SPAN } from './home-days.js'

describe('home days', () => {
  it('moves by calendar days across a month end', () => {
    expect(dayShift(new Date(2026, 0, 31, 23, 50), 1).getDate()).toBe(1)
    expect(dayShift(new Date(2026, 0, 31), 1).getMonth()).toBe(1)
    expect(dayShift(new Date(2026, 2, 1), -1).getDate()).toBe(28)
  })
  it('keeps the offset inside the window', () => {
    expect(clampDayOffset(500)).toBe(DAY_SWIPE_SPAN)
    expect(clampDayOffset(-500)).toBe(-DAY_SWIPE_SPAN)
    expect(clampDayOffset('x')).toBe(0)
    expect(clampDayOffset(3)).toBe(3)
  })
})
