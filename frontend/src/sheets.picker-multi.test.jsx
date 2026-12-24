// @vitest-environment happy-dom
// Building a session: tick several exercises and add them in one go, in the order ticked.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { DEF, useStore } from './store/useStore.js'
import { useUI } from './store/useUI.js'
import { exercisePicker } from './sheets.jsx'

let root, host
const mount = opts => {
  const onPick = vi.fn()
  act(() => { exercisePicker(onPick, opts) })
  const sheet = useUI.getState().sheets.at(-1)
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => root.render(sheet.render(() => useUI.getState().closeSheet(sheet.id))))
  return onPick
}
const button = text => [...host.querySelectorAll('button')].find(b => b.textContent.trim() === text)
const rows = () => [...host.querySelectorAll('.list .item:not(.ex-new)')]
const click = el => act(() => { el.click() })

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  localStorage.clear()
  useStore.setState({ S: JSON.parse(JSON.stringify(DEF)), user: null })
  useUI.setState({ sheets: [] })
})
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = '' })

describe('picking several exercises', () => {
  it('ticks them, then adds them all in that order', () => {
    const onPick = mount({ multi: true })
    click(button('Several'))
    click(rows()[2])
    click(rows()[0])
    expect(onPick).not.toHaveBeenCalled()
    expect(rows()[2].getAttribute('aria-pressed')).toBe('true')
    const ids = [rows()[2], rows()[0]].map(r => r.getAttribute('data-ex'))
    click(button('Add (2)'))
    expect(onPick.mock.calls.map(([e, quick]) => [e.id, quick])).toEqual(ids.map(id => [id, true]))
    expect(useUI.getState().sheets).toHaveLength(0)
  })

  it('unticks on a second tap', () => {
    const onPick = mount({ multi: true })
    click(button('Several'))
    click(rows()[0])
    click(rows()[0])
    expect(button('Add (1)')).toBeFalsy()
    expect(onPick).not.toHaveBeenCalled()
  })

  it('is not offered where only one exercise can be chosen', () => {
    mount({})
    expect(button('Several')).toBeFalsy()
  })
})
