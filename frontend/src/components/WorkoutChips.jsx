import { useEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import { exOr } from '../lib/exercises.js'
import { exerciseNameText } from '../lib/format.js'
import { exerciseChips } from '../lib/exercise-chips.js'
import { revealChip } from '../lib/use-sheet-keyboard.js'
import { t } from '../lib/i18n.js'

// The chip row at the top of a running workout (#323, the "coloured dots" of #163): one numbered
// chip per exercise, a superset as one chip, filled as far as it is done (empty, half, full), so
// the state reads without the colour too. The current one wears the accent ring. A tap jumps
// there; what "there" means is the view's call (onPick), since Cards, List and Focus each go to
// an exercise differently.
//
// The row has one fixed height whatever happens in it, so ticking a set or typing a weight never
// moves the page under your thumb, and it scrolls sideways on its own (the .chips strip rules in
// index.css), never the page.
// Functions, so each word is a literal t() call the string checks can see.
const STATE_WORD = { done: () => t('Finished'), partial: () => t('Started'), todo: () => t('Not started yet') }

// Hold a chip for this long and it lifts: then it follows the finger along the strip and lands where
// you let go (onReorder gets the entry index of the held block and of the one it lands on).
const LIFT_MS = 450
const SCROLL_SLOP = 8

export default function WorkoutChips({ entries, cur, onPick, onAdd, onReorder }) {
  const strip = useRef(null)
  const press = useRef(null)      // { i, x0, timer, active, to, el, id }
  const justDragged = useRef(false)
  const [held, setHeld] = useState(null)   // { from, to, dx } while a chip is lifted
  const chips = exerciseChips(entries, cur)
  const curKey = chips.find(c => c.current)?.key
  // Keep the current chip in view along the strip, as the filter strips do (useRevealActiveChip):
  // after a tap, a swipe to the next card, or the marker moving on. Only the strip scrolls.
  useEffect(() => {
    const el = strip.current
    const chip = el?.querySelector?.('[aria-current]')
    if (chip) revealChip(el, chip)
  }, [curKey, chips.length])
  // Once lifted, the strip must not scroll under the finger: a touchmove that cannot be passive.
  useEffect(() => {
    const el = strip.current
    if (!el) return undefined
    const stop = e => { if (press.current?.active) e.preventDefault() }
    el.addEventListener('touchmove', stop, { passive: false })
    return () => el.removeEventListener('touchmove', stop)
  }, [])
  useEffect(() => () => clearTimeout(press.current?.timer), [])
  if (!chips.length) return null
  const targetAt = x => {
    const els = [...(strip.current?.querySelectorAll('.wchip') || [])]
    if (!els.length) return 0
    const rects = els.map(el => el.getBoundingClientRect())
    const hit = rects.findIndex(r => x >= r.left - 2 && x <= r.right + 2)
    if (hit >= 0) return hit
    return x < rects[0].left ? 0 : rects.length - 1
  }
  const down = (e, i) => {
    if (!onReorder || (e.button != null && e.button !== 0)) return
    clearTimeout(press.current?.timer)
    const p = { i, x0: e.clientX, active: false, to: i, el: e.currentTarget, id: e.pointerId }
    p.timer = setTimeout(() => {
      if (press.current !== p) return
      p.active = true
      try { p.el.setPointerCapture?.(p.id) } catch { /* unsupported */ }
      try { navigator.vibrate?.(10) } catch { /* no haptics */ }
      setHeld({ from: i, to: i, dx: 0 })
    }, LIFT_MS)
    press.current = p
  }
  const move = e => {
    const p = press.current
    if (!p) return
    if (!p.active) {
      // The strip is being scrolled, not held: let it.
      if (Math.abs(e.clientX - p.x0) > SCROLL_SLOP) { clearTimeout(p.timer); press.current = null }
      return
    }
    p.to = targetAt(e.clientX)
    setHeld({ from: p.i, to: p.to, dx: e.clientX - p.x0 })
  }
  const up = () => {
    const p = press.current
    if (!p) return
    clearTimeout(p.timer)
    press.current = null
    if (!p.active) return
    justDragged.current = true
    setHeld(null)
    if (p.to !== p.i) onReorder(chips[p.i].unit[0], chips[p.to].unit[0])
  }
  const cancel = () => { clearTimeout(press.current?.timer); press.current = null; setHeld(null) }
  return <nav ref={strip} className="chips wchips" aria-label={t('Exercises in this workout')}>
    {chips.map(c => {
      const names = c.unit.map(idx => exerciseNameText(exOr(entries[idx].id))).join(' + ')
      const label = c.unit.length > 1
        ? t('Superset {0}: {1} ({2})', c.n, names, STATE_WORD[c.state]())
        : t('Exercise {0}: {1} ({2})', c.n, names, STATE_WORD[c.state]())
      const i = chips.indexOf(c)
      return <button key={c.key} type="button" className={'wchip ' + c.state + (c.current ? ' cur' : '') + (held?.from === i ? ' lifted' : '')}
        data-unit-key={c.key} aria-current={c.current ? 'step' : undefined} aria-label={label} title={names}
        style={held?.from === i ? { transform: `translateX(${held.dx}px) scale(1.12)`, zIndex: 2, transition: 'none' } : undefined}
        onPointerDown={e => down(e, i)} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}
        onClick={() => { if (justDragged.current) { justDragged.current = false; return } onPick(c) }}>
        <span>{c.n}</span>{c.unit.length > 1 && <Icon name="link" />}
      </button>
    })}
    {/* Under the last number: one more exercise, without the header's menu. */}
    {onAdd && <button type="button" className="wchip add" aria-label={t('Add exercise')} title={t('Add exercise')} onClick={onAdd}><Icon name="plus" /></button>}
  </nav>
}
