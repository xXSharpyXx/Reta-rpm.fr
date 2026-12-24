// Which cards Home shows under the calendar, in what order, and which take half a line
// (S.homeWidgets = { order, hidden, half }). The calendar card at the top is not a widget: it
// stays where it is. A profile that never edited the layout sees what Home always showed
// (check-in, weight, streak) plus the Coach; the others are there to add.
// `wide`: a card that needs the whole line, so it has no half-width switch.
export const HOME_WIDGETS = [
  { id: 'coach', label: 'Coach', on: true },
  { id: 'checkin', label: 'Gym check-in', on: true },
  { id: 'weight', label: 'Body weight', on: true },
  { id: 'streak', label: 'Week streak', on: true },
  { id: 'next', label: 'Next session', on: false },
  { id: 'quick', label: 'Quick start', on: false },
  { id: 'week', label: 'My week', on: false },
  { id: 'records', label: 'Latest records', on: false },
  { id: 'fatigue', label: 'Fatigue', on: false },
  { id: 'strength', label: 'Strength', on: false, wide: true },
  { id: 'stopwatch', label: 'Stopwatch', on: false },
  { id: 'timer', label: 'Timer', on: false },
  { id: 'onerm', label: '1RM calculator', on: false },
  { id: 'measurements', label: 'Body measurements', on: false },
  { id: 'muscle', label: 'Muscle balance', on: false, wide: true },
  { id: 'weekly', label: 'Weekly muscle volume', on: false, wide: true },
  { id: 'effort', label: 'Effort', on: false, wide: true },
]
const BY_ID = new Map(HOME_WIDGETS.map(w => [w.id, w]))
export const canHalf = id => !!BY_ID.get(id) && !BY_ID.get(id).wide

/** { shown, hidden, half }: ids in display order, `half` a Set. `available` are the ones the screen can draw now. */
export function homeLayout(S, available) {
  const ok = new Set((available || []).filter(id => BY_ID.has(id)))
  const saved = S && S.homeWidgets && typeof S.homeWidgets === 'object' ? S.homeWidgets : null
  const order = [...new Set([...(saved?.order || []).filter(id => ok.has(id)), ...HOME_WIDGETS.map(w => w.id).filter(id => ok.has(id))])]
  const hiddenSet = new Set(saved ? (saved.hidden || []) : HOME_WIDGETS.filter(w => !w.on).map(w => w.id))
  // A widget added after the layout was saved appears as its default says, never silently shown.
  if (saved) HOME_WIDGETS.forEach(w => { if (!w.on && !(saved.order || []).includes(w.id) && !(saved.hidden || []).includes(w.id)) hiddenSet.add(w.id) })
  const half = new Set((saved?.half || []).filter(id => ok.has(id) && canHalf(id)))
  return { shown: order.filter(id => !hiddenSet.has(id)), hidden: order.filter(id => hiddenSet.has(id)), half }
}

const write = (S, shown, hidden, half) => { S.homeWidgets = { order: [...shown, ...hidden], hidden: [...hidden], half: [...half] } }

/** The shown widgets in a new order (a drag's result). Ids not shown now are ignored. */
export function setWidgetOrder(S, available, order) {
  const { shown, hidden, half } = homeLayout(S, available)
  const next = order.filter(id => shown.includes(id))
  for (const id of shown) if (!next.includes(id)) next.push(id)
  write(S, next, hidden, half)
}

/** Moves the widget at position `from` of the shown list to `to`. Writes into a draft `S`. */
export function moveWidget(S, available, from, to) {
  const { shown } = homeLayout(S, available)
  if (from === to || from < 0 || to < 0 || from >= shown.length || to >= shown.length) return
  const [id] = shown.splice(from, 1)
  shown.splice(to, 0, id)
  setWidgetOrder(S, available, shown)
}

/** Hides a widget, or shows it at the end of the shown list. */
export function setWidgetHidden(S, available, id, hide) {
  const { shown, hidden, half } = homeLayout(S, available)
  const s = shown.filter(x => x !== id), h = hidden.filter(x => x !== id)
  if (!(shown.includes(id) || hidden.includes(id))) return
  if (hide) h.push(id); else s.push(id)
  write(S, s, h, half)
}

/** Half a line or the whole one. Two halves that follow each other share a line. */
export function setWidgetHalf(S, available, id, isHalf) {
  const { shown, hidden, half } = homeLayout(S, available)
  if (!canHalf(id) || !(shown.includes(id) || hidden.includes(id))) return
  if (isHalf) half.add(id); else half.delete(id)
  write(S, shown, hidden, half)
}
