// The end of a session, told: the volume counts up and the muscles worked light one after another.
// Both arrive at once for anyone who asked their phone for less motion.
import { useEffect, useMemo, useState } from 'react'
import { loadOfWorkouts, levelsOf } from '../lib/muscles.js'
import BodyMap from './BodyMap.jsx'

const still = () => !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches
const COUNT_MS = 900
const STEP_MS = 140

/** `value` counted up from zero, written by `format`. A screen reader hears only the total. */
export function CountUp({ value, format }) {
  const [shown, setShown] = useState(() => (still() ? value : 0))
  useEffect(() => {
    if (still()) { setShown(value); return }
    let frame, start
    const tick = now => {
      start ??= now
      const k = Math.min(1, (now - start) / COUNT_MS)
      setShown(k < 1 ? Math.round(value * (1 - (1 - k) ** 3)) : value)
      if (k < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <span aria-label={format(value)}><span aria-hidden="true">{format(shown)}</span></span>
}

/** The body map of what `w` trained, the hardest-worked muscle lighting first. Nothing to show, nothing drawn. */
export function FinishMuscles({ w, body }) {
  const load = useMemo(() => loadOfWorkouts([w]), [w])
  const order = useMemo(() => Object.keys(load).filter(k => load[k] > 0).sort((a, b) => load[b] - load[a]), [load])
  const [lit, setLit] = useState(() => (still() ? order.length : 0))
  useEffect(() => {
    if (lit >= order.length) return
    const tm = setTimeout(() => setLit(n => n + 1), lit ? STEP_MS : 350)
    return () => clearTimeout(tm)
  }, [lit, order.length])
  if (!order.length) return null
  // Shaded as the finished map is; muscles not lit yet wait at nothing.
  const full = levelsOf(load)
  const levels = { ...full, ...Object.fromEntries(order.slice(lit).map(k => [k, 0])) }
  return <div className="fin2-body" aria-hidden="true"><BodyMap levels={levels} body={body} /></div>
}
