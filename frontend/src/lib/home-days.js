// The day row on Home, swiped a day at a time (components/SwipeCards.jsx). The row is a window of
// days around today: far enough to look a couple of months ahead or back, bounded so the swipe
// component's index and count stay small numbers.
export const DAY_SWIPE_SPAN = 60

/** `base` moved by `n` calendar days, at noon so a clock change never lands on the wrong date. */
export function dayShift(base, n) {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 12)
  d.setDate(d.getDate() + n)
  return d
}

/** A day offset held inside the window. */
export const clampDayOffset = n => Math.max(-DAY_SWIPE_SPAN, Math.min(DAY_SWIPE_SPAN, Math.round(Number(n) || 0)))
