import { describe, expect, it } from 'vitest'
import { HOME_WIDGETS, homeLayout, moveWidget, setWidgetHidden } from './home-layout.js'

const all = HOME_WIDGETS.map(w => w.id)

describe('homeLayout', () => {
  it('shows today\'s three cards by default, in their old order, and offers the rest hidden', () => {
    const l = homeLayout({}, all)
    expect(l.shown).toEqual(['checkin', 'weight', 'streak'])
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
    moveWidget(S, all, 0, 2)
    expect(homeLayout(S, all).shown).toEqual(['weight', 'streak', 'checkin'])
  })
  it('hides and shows a widget', () => {
    const S = {}
    setWidgetHidden(S, all, 'weight', true)
    expect(homeLayout(S, all).shown).toEqual(['checkin', 'streak'])
    setWidgetHidden(S, all, 'muscle', false)
    expect(homeLayout(S, all).shown).toContain('muscle')
    expect(homeLayout(S, all).shown.at(-1)).toBe('muscle')
  })
})
