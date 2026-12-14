import { describe, expect, it } from 'vitest'
import { HOME_WIDGETS, homeLayout, moveWidget, setWidgetHalf, setWidgetHidden, setWidgetOrder } from './home-layout.js'

const all = HOME_WIDGETS.map(w => w.id)

describe('homeLayout', () => {
  it('shows the Coach and the three first cards by default, and offers the rest hidden', () => {
    const l = homeLayout({}, all)
    expect(l.shown).toEqual(['coach', 'checkin', 'weight', 'streak'])
    expect(l.hidden).toEqual(all.filter(id => !l.shown.includes(id)))
  })
  it('follows the saved order and hidden list, and appends widgets added later', () => {
    const l = homeLayout({ homeWidgets: { order: ['streak', 'weight'], hidden: ['checkin'] } }, all)
    expect(l.shown.slice(0, 2)).toEqual(['streak', 'weight'])
    expect(l.hidden).toContain('checkin')
    expect(l.shown).not.toContain('checkin')
  })
  it('ignores unknown ids and widgets that cannot be offered', () => {
    const l = homeLayout({ homeWidgets: { order: ['nope', 'weight'], hidden: [] } }, ['weight', 'streak'])
    expect(l.shown).toEqual(['weight', 'streak'])
    expect(l.hidden).toEqual([])
  })
})

describe('moveWidget / setWidgetHidden', () => {
  it('moves one shown widget to a new place and keeps the rest in order', () => {
    const S = {}
    moveWidget(S, all, 1, 3)
    expect(homeLayout(S, all).shown).toEqual(['coach', 'weight', 'streak', 'checkin'])
  })
  it('hides and shows a widget', () => {
    const S = {}
    setWidgetHidden(S, all, 'weight', true)
    expect(homeLayout(S, all).shown).toEqual(['coach', 'checkin', 'streak'])
    setWidgetHidden(S, all, 'muscle', false)
    expect(homeLayout(S, all).shown).toContain('muscle')
    expect(homeLayout(S, all).shown.at(-1)).toBe('muscle')
  })
})

describe('half width and drag order', () => {
  it('sets a card to half a line and back, and keeps it through other changes', () => {
    const S = {}
    setWidgetHalf(S, all, 'weight', true)
    setWidgetHidden(S, all, 'checkin', true)
    expect(homeLayout(S, all).half.has('weight')).toBe(true)
    setWidgetHalf(S, all, 'weight', false)
    expect(homeLayout(S, all).half.size).toBe(0)
  })
  it('keeps a wide card on a whole line', () => {
    const S = {}
    setWidgetHalf(S, all, 'muscle', true)
    expect(homeLayout(S, all).half.size).toBe(0)
  })
  it('takes the order a drag ended in, and loses nothing it did not name', () => {
    const S = {}
    setWidgetOrder(S, all, ['streak', 'coach', 'nope'])
    expect(homeLayout(S, all).shown).toEqual(['streak', 'coach', 'checkin', 'weight'])
  })
})
