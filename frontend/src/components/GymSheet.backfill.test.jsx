// @vitest-environment happy-dom
// Settings → Machines: sessions from before the list get their machine in one tap, with an Undo.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createRoot } from 'react-dom/client'
import { DEF, useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { gymSheet } from './GymSheet.jsx'

let root, host
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  localStorage.clear()
  const S = JSON.parse(JSON.stringify(DEF))
  S.gyms = [{ id: 'mx', name: 'Matrix' }]
  // '0007' is a cable pulldown (a machine); '0025' is a barbell press (not one).
  S.workouts = [{ id: 'w1', d: '2026-10-01', start: 1, entries: [{ id: '0007', sets: [{ w: 40, r: 8, done: true }] }, { id: '0025', sets: [{ w: 60, r: 8, done: true }] }] }]
  useStore.setState({ S, user: null })
  useUI.setState({ sheets: [], toastMsg: '', toastAction: null })
  gymSheet({ manage: true })
  const sheet = useUI.getState().sheets.at(-1)
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => root.render(sheet.render(() => useUI.getState().closeSheet(sheet.id))))
})
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = '' })

const gymsInLog = () => useStore.getState().S.workouts[0].entries.map(e => e.gym)

describe('old sessions with no machine', () => {
  it('are set to the machine tapped, and Undo takes it back', () => {
    act(() => host.querySelector('[data-tag-old="mx"]').click())
    expect(gymsInLog()).toEqual(['mx', undefined])
    act(() => useUI.getState().toastAction.run())
    expect(gymsInLog()).toEqual([undefined, undefined])
  })

  it('are not offered once none is left', () => {
    act(() => host.querySelector('[data-tag-old="mx"]').click())
    expect(host.querySelector('[data-tag-old]')).toBeNull()
  })
})
