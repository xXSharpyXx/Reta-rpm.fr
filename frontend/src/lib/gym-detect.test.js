import { describe, expect, it } from 'vitest'
import { machineAt } from './gym-detect.js'

const gyms = [{ id: 'mx', name: 'Matrix' }, { id: 'gf', name: 'Gigafit' }]
// about 111 m per 0.001° of latitude
const places = [{ name: 'Gigafit Lyon', lat: 45, lng: 4.8, radius: 100 }, { name: 'matrix', lat: 45.02, lng: 4.8, radius: 100 }]

describe('which machine list the phone is standing in', () => {
  it('matches the reminder place around you by its name', () => {
    expect(machineAt(places, { lat: 45.0005, lng: 4.8 }, gyms)).toBe('gf')
    expect(machineAt(places, { lat: 45.02, lng: 4.8 }, gyms)).toBe('mx')
  })

  it('says nothing away from every place', () => {
    expect(machineAt(places, { lat: 45.01, lng: 4.8 }, gyms)).toBe(null)
  })

  it('allows for a rough indoor fix, within reason', () => {
    expect(machineAt(places, { lat: 45.0015, lng: 4.8, accuracy: 90 }, gyms)).toBe('gf')
    expect(machineAt(places, { lat: 45.01, lng: 4.8, accuracy: 5000 }, gyms)).toBe(null)
  })

  it('says nothing for a place no machine is named after, or without a fix', () => {
    expect(machineAt([{ name: 'Maison', lat: 45, lng: 4.8, radius: 100 }], { lat: 45, lng: 4.8 }, gyms)).toBe(null)
    expect(machineAt([{ name: '', lat: 45, lng: 4.8, radius: 100 }], { lat: 45, lng: 4.8 }, gyms)).toBe(null)
    expect(machineAt(places, null, gyms)).toBe(null)
  })
})
