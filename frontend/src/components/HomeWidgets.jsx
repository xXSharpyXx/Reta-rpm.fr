import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { HOME_WIDGETS, homeLayout, moveWidget, setWidgetHidden } from '../lib/home-layout.js'
import { useListReorder } from '../lib/use-list-reorder.js'
import Icon from './Icon.jsx'
import { Button } from './ui.jsx'

const HOLD_MS = 500
const SLOP = 8

/** Press and hold anywhere on a card to start editing; a tap or a scroll leaves it alone. */
export function Held({ onHold, children }) {
  const g = useRef(null)
  const cancel = () => { if (g.current) { clearTimeout(g.current.tm); g.current = null } }
  return <div data-widget-held=""
    onPointerDown={e => { cancel(); g.current = { x: e.clientX, y: e.clientY, tm: setTimeout(() => { g.current = null; onHold() }, HOLD_MS) } }}
    onPointerMove={e => { if (g.current && Math.hypot(e.clientX - g.current.x, e.clientY - g.current.y) > SLOP) cancel() }}
    onPointerUp={cancel} onPointerCancel={cancel} onPointerLeave={cancel}>
    {children}
  </div>
}

const labelOf = id => t(HOME_WIDGETS.find(w => w.id === id)?.label || id)

/**
 * Edit mode, the way a phone's home screen does it: the cards stay as they are but shrink a
 * little, each has a "−" on its top corner to take it off, a finger on a card drags it to another
 * place, and a "+" at the bottom brings a hidden one back. Every change is saved the moment it is
 * made, so there is no Save: Done, or simply going back, leaves the editor.
 */
export default function WidgetEditor({ S, available, defs }) {
  const { shown, hidden } = homeLayout(S, available)
  const [adding, setAdding] = useState(false)
  const upd = fn => useStore.getState().update(s => fn(s))
  const reorder = useListReorder(shown.length, (from, to) => upd(s => moveWidget(s, available, from, to)))
  return <div data-widget-editor="" className="widget-edit">
    <div className="reorder-list widget-edit-list" ref={reorder.listRef} style={{ padding: 0, overflow: 'visible' }}>
      {shown.map((id, i) => <div key={id} data-reorder-row="" data-widget-row={id} className="widget-edit-row" style={reorder.rowStyle(i)}>
        <div className="widget-edit-card">
          {defs[id]}
          <div className="widget-edit-grab" aria-label={t('Hold to move')} role="button" tabIndex={0} {...reorder.handle(i)} />
          <button type="button" className="reorder-minus widget-edit-minus" data-widget-hide={id} aria-label={t('Hide') + ' ' + labelOf(id)} onClick={() => upd(s => setWidgetHidden(s, available, id, true))}><Icon name="minus" /></button>
        </div>
      </div>)}
    </div>
    {hidden.length > 0 && <button type="button" className="widget-edit-plus" data-widget-plus="" aria-expanded={adding} onClick={() => setAdding(a => !a)}>
      <Icon name="plus" /><span>{t('Add')}</span>
    </button>}
    {adding && hidden.length > 0 && <div className="card" data-widget-off-list="">
      <h4 className="sec" style={{ marginTop: 0 }}>{t('Not shown')}</h4>
      {hidden.map(id => <div key={id} className="row between" data-widget-off={id} style={{ padding: '8px 0' }}>
        <span>{labelOf(id)}</span>
        <Button size="sm" variant="tinted" data-widget-add={id} onClick={() => { upd(s => setWidgetHidden(s, available, id, false)); if (hidden.length === 1) setAdding(false) }}>{t('Add')}</Button>
      </div>)}
    </div>}
  </div>
}

/**
 * While editing, the system back (Android's gesture or button, the browser's) leaves the editor
 * instead of the screen, and what was changed is already saved. One history entry is pushed for
 * it, and taken off again when the editor closes some other way (Done).
 */
export function useBackLeavesEditor(editing, leave) {
  const leaveRef = useRef(leave)
  leaveRef.current = leave
  useEffect(() => {
    if (!editing) return undefined
    history.pushState({ openGymWidgets: true }, '')
    let popped = false
    const onPop = () => { popped = true; leaveRef.current() }
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      if (!popped && history.state && history.state.openGymWidgets) history.back()
    }
  }, [editing])
}
