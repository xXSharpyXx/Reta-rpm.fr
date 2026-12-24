import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import { HOME_WIDGETS, canHalf, homeLayout, setWidgetHalf, setWidgetHidden, setWidgetOrder } from '../lib/home-layout.js'
import { pushBackLayer } from '../lib/back.js'
import Icon from './Icon.jsx'
import { Button } from './ui.jsx'

const HOLD_MS = 500
const LIFT_MS = 260
const SLOP = 8
// How close to the top or bottom of the screen a held card scrolls the page, and how fast.
const EDGE = 90
const STEP = 9

/** Press and hold anywhere on a card to start editing; a tap or a scroll leaves it alone. */
export function Held({ onHold, half, children }) {
  const g = useRef(null)
  const cancel = () => { if (g.current) { clearTimeout(g.current.tm); g.current = null } }
  useEffect(() => cancel, [])
  return <div data-widget-held="" className={half ? 'half' : undefined}
    onPointerDown={e => {
      cancel()
      // A held finger in a text field is a paste, not an edit of the page.
      if (e.target?.closest?.('input,textarea')) return
      g.current = { x: e.clientX, y: e.clientY, tm: setTimeout(() => { g.current = null; onHold() }, HOLD_MS) }
    }}
    onPointerMove={e => { if (g.current && Math.hypot(e.clientX - g.current.x, e.clientY - g.current.y) > SLOP) cancel() }}
    onPointerUp={cancel} onPointerCancel={cancel} onPointerLeave={cancel}>
    {children}
  </div>
}

const labelOf = id => t(HOME_WIDGETS.find(w => w.id === id)?.label || id)

/**
 * Press and hold a card to pick it up, then drag it anywhere on the page; a plain swipe scrolls.
 * The cards keep their place in the DOM and are re-ordered with CSS `order`, so the one under
 * the finger is never torn out and put back mid-gesture.
 */
function useHoldDrag(shown, commit) {
  const gridRef = useRef(null)
  const g = useRef(null)            // the gesture: pending (holding) or lifted
  const [drag, setDrag] = useState(null)   // { id, order } while a card is up
  const latest = useRef({})
  latest.current = { shown, commit, drag }

  const itemOf = id => gridRef.current?.querySelector(`[data-widget-row="${id}"]`)

  // The held card follows the finger from wherever the grid has put its slot.
  const place = () => {
    const s = g.current
    if (!s?.lifted) return
    const el = itemOf(s.id)
    if (!el) return
    const box = gridRef.current.getBoundingClientRect()
    el.style.transform = `translate(${s.x - box.left - s.dx - el.offsetLeft}px, ${s.y - box.top - s.dy - el.offsetTop}px)`
  }

  const retarget = () => {
    const s = g.current
    const { drag } = latest.current
    if (!s?.lifted || !drag) return
    const box = gridRef.current.getBoundingClientRect()
    const px = s.x - box.left, py = s.y - box.top
    const over = drag.order.find(id => {
      if (id === s.id) return false
      const el = itemOf(id)
      return el && px >= el.offsetLeft && px <= el.offsetLeft + el.offsetWidth && py >= el.offsetTop && py <= el.offsetTop + el.offsetHeight
    })
    // The card just passed slides under the finger: not swapped back until the finger has left it.
    if (!over) { s.passed = null; return }
    if (over === s.passed) return
    s.passed = over
    const order = drag.order.filter(id => id !== s.id)
    order.splice(drag.order.indexOf(over), 0, s.id)
    setDrag({ id: s.id, order })
  }

  const finish = save => {
    const s = g.current
    if (!s) return
    clearTimeout(s.tm)
    clearInterval(s.scroll)
    s.off?.()
    g.current = null
    if (!s.lifted) return
    const el = itemOf(s.id)
    if (el) el.style.transform = ''
    const { drag, commit } = latest.current
    setDrag(null)
    if (save && drag) commit(drag.order)
  }

  const lift = () => {
    const s = g.current
    if (!s) return
    const el = itemOf(s.id)
    if (!el) return
    const r = el.getBoundingClientRect()
    s.lifted = true
    s.dx = s.x - r.left
    s.dy = s.y - r.top
    s.scroll = setInterval(() => {
      const by = s.y < EDGE ? -STEP : s.y > window.innerHeight - EDGE ? STEP : 0
      if (!by) return
      window.scrollBy(0, by)
      place()
      retarget()
    }, 16)
    setDrag({ id: s.id, order: [...latest.current.shown] })
    try { navigator.vibrate?.(12) } catch { /* no buzz */ }
  }

  const handle = id => ({
    onPointerDown: e => {
      if (e.button != null && e.button !== 0) return
      finish(false)
      const s = { id, pointer: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, lifted: false }
      g.current = s
      const move = ev => {
        if (ev.pointerId !== s.pointer) return
        s.x = ev.clientX; s.y = ev.clientY
        // Moved before the card was up: that is a scroll, and the page gets it.
        if (!s.lifted) { if (Math.hypot(s.x - s.x0, s.y - s.y0) > SLOP) finish(false); return }
        place()
        retarget()
      }
      const up = ev => { if (ev.pointerId === s.pointer) finish(true) }
      const gone = ev => { if (ev.pointerId === s.pointer) finish(false) }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
      window.addEventListener('pointercancel', gone)
      s.off = () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
        window.removeEventListener('pointercancel', gone)
      }
      s.tm = setTimeout(lift, LIFT_MS)
    },
    onContextMenu: e => e.preventDefault(),
    onClick: e => e.stopPropagation(),
    onKeyDown: e => {
      const d = e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : 0
      if (!d) return
      e.preventDefault()
      const order = [...latest.current.shown]
      const from = order.indexOf(id), to = from + d
      if (to < 0 || to >= order.length) return
      order.splice(from, 1)
      order.splice(to, 0, id)
      latest.current.commit(order)
    },
  })

  // Only while a card is up may the finger stop the page from scrolling. The listener is on from
  // the start: a browser decides whether a touch can be stopped when the touch begins.
  useEffect(() => {
    const el = gridRef.current
    if (!el) return undefined
    const stop = e => { if (g.current?.lifted && e.cancelable) e.preventDefault() }
    el.addEventListener('touchmove', stop, { passive: false })
    return () => { el.removeEventListener('touchmove', stop); finish(false) }
  }, [])

  useLayoutEffect(place)

  return { gridRef, drag, handle }
}

/**
 * Edit mode, the way a phone's home screen does it: the cards stay as they are but shrink a
 * little, each has a "−" on its top corner to take it off and a switch for half or a whole line,
 * a held finger drags it to another place, and a "+" at the bottom brings a hidden one back.
 * Every change is saved the moment it is made, so there is no Save: Done, or simply going back,
 * leaves the editor.
 */
export default function WidgetEditor({ S, available, defs }) {
  const { shown, hidden, half } = homeLayout(S, available)
  const [adding, setAdding] = useState(false)
  const upd = fn => useStore.getState().update(s => fn(s))
  const reorder = useHoldDrag(shown, order => upd(s => setWidgetOrder(s, available, order)))
  const order = reorder.drag?.order || shown
  return <div data-widget-editor="" className="widget-edit">
    <p className="muted small widget-edit-hint">{t('Hold a card to move it')}</p>
    <div className="widget-grid widget-edit-grid" ref={reorder.gridRef}>
      {shown.map(id => {
        const isHalf = half.has(id)
        return <div key={id} data-widget-row={id} className={'widget-edit-row' + (isHalf ? ' half' : '') + (reorder.drag?.id === id ? ' up' : '')} style={{ order: order.indexOf(id) }}>
          <div className="widget-edit-card">
            {defs[id](isHalf)}
            <div className="widget-edit-grab" aria-label={t('Hold to move') + ': ' + labelOf(id)} role="button" tabIndex={0} {...reorder.handle(id)} />
            <button type="button" className="reorder-minus widget-edit-minus" data-widget-hide={id} aria-label={t('Hide') + ' ' + labelOf(id)} onClick={() => upd(s => setWidgetHidden(s, available, id, true))}><Icon name="minus" /></button>
            {canHalf(id) && <button type="button" className="widget-edit-size" data-widget-size={id} aria-pressed={isHalf}
              aria-label={(isHalf ? t('Full width') : t('Half width')) + ': ' + labelOf(id)}
              onClick={() => upd(s => setWidgetHalf(s, available, id, !isHalf))}><Icon name={isHalf ? 'expand' : 'grid'} /></button>}
          </div>
        </div>
      })}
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
    // The Android app hears its back button from the system, not as a popstate (lib/back.js).
    const unlayer = pushBackLayer(() => leaveRef.current())
    return () => {
      unlayer()
      window.removeEventListener('popstate', onPop)
      if (!popped && history.state && history.state.openGymWidgets) history.back()
    }
  }, [editing])
}
