// @vitest-environment happy-dom
// The finish summary's "last time and next time": the next weight reads green when it goes up and
// red when it goes down, and last time is written larger than it was.
import React, { act } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { createRoot } from 'react-dom/client'
import LastAndNext from './LastAndNext.jsx'

const mounted = []
function render(node) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push([root, host])
  act(() => root.render(node))
  return host
}
afterEach(() => { while (mounted.length) { const [root, host] = mounted.pop(); act(() => root.unmount()); host.remove() } })

const row = next => ({ id: 'bench', today: [{ w: 60, r: 8 }], last: [{ w: 57.5, r: 8 }], trend: 1, next })
const st = { unit: 'kg' }

describe('LastAndNext', () => {
  it('colours the next weight green when it goes up', () => {
    const host = render(<LastAndNext st={st} rows={[row({ w: 62.5, r: 8, sets: 3, kind: 'up' })]} />)
    expect(host.querySelector('.next-up')).toBeTruthy()
    expect(host.querySelector('.next-down')).toBeNull()
  })
  it('colours the next weight red when it goes down', () => {
    const host = render(<LastAndNext st={st} rows={[row({ w: 57.5, r: 8, sets: 3, kind: 'down' })]} />)
    expect(host.querySelector('.next-down')).toBeTruthy()
  })
  it('writes last time in its own, larger line', () => {
    const host = render(<LastAndNext st={st} rows={[row({ w: 60, r: 8, sets: 3, kind: 'hold' })]} />)
    const last = host.querySelector('.fin-last')
    expect(last).toBeTruthy()
    expect(last.textContent).toContain('57.5')
  })
})
