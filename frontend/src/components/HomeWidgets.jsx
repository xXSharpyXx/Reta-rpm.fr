import { useRef } from 'react'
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

/** The editing view: the calendar card stays on top, the others are moved by their handle and hidden or added back. */
export default function WidgetEditor({ S, available }) {
  const { shown, hidden } = homeLayout(S, available)
  const upd = fn => useStore.getState().update(s => fn(s))
  const reorder = useListReorder(shown.length, (from, to) => upd(s => moveWidget(s, available, from, to)))
  return <div className="card" data-widget-editor="">
    <div className="muted small" style={{ marginBottom: 8 }}>{t('Hold a card to rearrange. Hidden cards can be added back.')}</div>
    <div className="reorder-list" ref={reorder.listRef} style={{ padding: 0, overflow: 'visible' }}>
      {shown.map((id, i) => <div key={id} data-reorder-row="" data-widget-row={id} className="reorder-row" style={reorder.rowStyle(i)}>
        <div className="reorder-members"><div className="reorder-member">
          <button type="button" className="reorder-minus" data-widget-hide={id} aria-label={t('Hide')} onClick={() => upd(s => setWidgetHidden(s, available, id, true))}><Icon name="minus" /></button>
          <span className="reorder-name">{labelOf(id)}</span>
        </div></div>
        <button type="button" className="reorder-handle" aria-label={t('Hold to move')} {...reorder.handle(i)}><Icon name="hamburger" /></button>
      </div>)}
    </div>
    {hidden.length > 0 && <>
      <h4 className="sec" style={{ marginTop: 12 }}>{t('Not shown')}</h4>
      {hidden.map(id => <div key={id} className="row between" data-widget-off={id} style={{ padding: '8px 0' }}>
        <span>{labelOf(id)}</span>
        <Button size="sm" variant="tinted" data-widget-add={id} onClick={() => upd(s => setWidgetHidden(s, available, id, false))}>{t('Add')}</Button>
      </div>)}
    </>}
  </div>
}
