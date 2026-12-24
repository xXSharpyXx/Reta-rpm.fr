import { afterAll, describe, expect, it } from 'vitest'
import { _setLangState } from './i18n-core.js'
import { weekdayShort, spanLabel } from './format.js'

afterAll(() => _setLangState('en', {}))

describe('short labels follow the language', () => {
  it('names a weekday so it cannot be read as a word ("Je" is "I" in French)', () => {
    _setLangState('fr', {})
    expect(weekdayShort(4)).toBe('jeu.')
    expect(weekdayShort(0)).toBe('dim.')
    _setLangState('en', {})
    expect(weekdayShort(4)).toBe('Thu')
  })

  it('writes a chart span in the language', () => {
    _setLangState('fr', {})
    expect(spanLabel(30, 'day').replace(/\s/g, ' ')).toBe('30 j')
    expect(spanLabel(1, 'year').replace(/\s/g, ' ')).toBe('1 an')
    _setLangState('en', {})
    expect(spanLabel(90, 'day')).toBe('90d')
  })
})
