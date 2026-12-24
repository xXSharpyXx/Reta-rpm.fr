// Which of your machine lists you are standing in, from the places of the gym reminder
// (lib/gym-reminder.js). Phone app only, and only where location was already allowed for the
// reminder: nothing is asked for here, and the position is read, matched and dropped.
import { gymsOf, gymNameOf } from './gyms.js'
import { distanceM, loadGymConfig, currentPosition } from './gym-reminder.js'

// A fix indoors is rough: its own error widens the circle, up to this much.
const SLACK_M = 150

const plain = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

/** The machine id for the place around `pos`, matched by name ("Gigafit Lyon" is "Gigafit"); or null. */
export function machineAt(places, pos, gyms) {
  if (!pos) return null
  const slack = Math.min(SLACK_M, Math.max(0, Number(pos.accuracy) || 0))
  const around = (places || [])
    .map(p => ({ p, d: distanceM(p, pos) }))
    .filter(x => x.d <= (x.p.radius || 0) + slack)
    .sort((a, b) => a.d - b.d)
  for (const { p } of around) {
    const name = plain(p.name)
    const hit = name && (gyms || []).find(g => name.includes(plain(g.name)) || plain(g.name).includes(name))
    if (hit) return hit.id
  }
  return null
}

/** `{ id, name }` of the machine list here, or null when nothing can tell. Never asks for anything. */
export async function machineHere(S) {
  const gyms = gymsOf(S)
  if (!gyms.length) return null
  const { config, permission } = await loadGymConfig()
  if (!config.gyms.length || permission?.location !== 'granted') return null
  const id = machineAt(config.gyms, await currentPosition(), gyms)
  return id ? { id, name: gymNameOf(S, id) } : null
}
