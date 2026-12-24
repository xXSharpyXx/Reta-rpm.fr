// The record a ticked set has just made, for the moment it happens on the workout screen. Judged
// as the finish judges it (lib/gyms.js recordLog): the machine's own log, nothing the first time.
import { recordLog } from './gyms.js'
import { bestWeightFor, bestWeightForEntry } from './history.js'
import { betterWeight, beatsWeight } from './exercises.js'
import { entryDbLoad } from './dumbbells.js'
import { isWarmupRow } from './workout-model.js'

/** `{ w, gym }` when set `i` of the running entry beats everything before it, else null. */
export function liveRecord(S, entry, i) {
  const row = entry?.sets?.[i]
  if (!row?.done || isWarmupRow(row)) return null
  const w = bestWeightForEntry({ ...entry, sets: [row] })
  const log = w > 0 ? recordLog(S, entry.id, entry.gym || null) : null
  if (!log) return null
  const before = bestWeightFor(log, entry.id, entryDbLoad(entry))
  if (!(before > 0)) return null
  // What this session already lifted counts too, so one weight is announced once.
  const today = bestWeightForEntry({ ...entry, sets: entry.sets.filter((_, j) => j !== i) })
  const top = today > 0 ? betterWeight(entry.id, before, today) : before
  return beatsWeight(entry.id, w, top) ? { w, gym: entry.gym || null } : null
}
