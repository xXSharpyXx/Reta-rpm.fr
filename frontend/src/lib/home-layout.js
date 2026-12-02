// Which cards Home shows under the calendar, and in what order (S.homeWidgets = { order, hidden }).
// The calendar card at the top is not a widget: it stays where it is. A profile that never edited
// the layout sees what Home always showed (check-in, weight, streak); the others are there to add.
export const HOME_WIDGETS = [
  { id: 'checkin', label: 'Gym check-in', on: true },
  { id: 'weight', label: 'Body weight', on: true },
  { id: 'streak', label: 'Week streak', on: true },
  { id: 'measurements', label: 'Body measurements', on: false },
  { id: 'muscle', label: 'Muscle balance', on: false },
  { id: 'weekly', label: 'Weekly muscle volume', on: false },
  { id: 'effort', label: 'Effort', on: false },
]
const KNOWN = new Set(HOME_WIDGETS.map(w => w.id))

/** { shown, hidden }: ids in display order. `available` are the ones the screen can draw now. */
export function homeLayout(S, available) {
  const ok = new Set((available || []).filter(id => KNOWN.has(id)))
  const saved = S && S.homeWidgets && typeof S.homeWidgets === 'object' ? S.homeWidgets : null
  const order = [...new Set([...(saved?.order || []).filter(id => ok.has(id)), ...HOME_WIDGETS.map(w => w.id).filter(id => ok.has(id))])]
  const hiddenSet = new Set(saved ? (saved.hidden || []) : HOME_WIDGETS.filter(w => !w.on).map(w => w.id))
  // A widget added after the layout was saved appears as its default says, never silently shown.
  if (saved) HOME_WIDGETS.forEach(w => { if (!w.on && !(saved.order || []).includes(w.id) && !(saved.hidden || []).includes(w.id)) hiddenSet.add(w.id) })
  const shown = order.filter(id => !hiddenSet.has(id))
  return { shown, hidden: order.filter(id => hiddenSet.has(id)) }
}

const write = (S, available, shown, hidden) => { S.homeWidgets = { order: [...shown, ...hidden], hidden: [...hidden] } }

/** Moves the widget at position `from` of the shown list to `to`. Writes into a draft `S`. */
export function moveWidget(S, available, from, to) {
  const { shown, hidden } = homeLayout(S, available)
  if (from === to || from < 0 || to < 0 || from >= shown.length || to >= shown.length) return
  const [id] = shown.splice(from, 1)
  shown.splice(to, 0, id)
  write(S, available, shown, hidden)
}

/** Hides a widget, or shows it at the end of the shown list. */
export function setWidgetHidden(S, available, id, hide) {
  const { shown, hidden } = homeLayout(S, available)
  const s = shown.filter(x => x !== id), h = hidden.filter(x => x !== id)
  if (!(shown.includes(id) || hidden.includes(id))) return
  if (hide) h.push(id); else s.push(id)
  write(S, available, s, h)
}
