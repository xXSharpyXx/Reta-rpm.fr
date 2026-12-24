// @vitest-environment happy-dom
// The set's number is the button that opens its type sheet. A warm-up or failure mark must not
// take the tap away from it, or the set can never be turned back.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const css = ['index.css', 'brand.css']
  .map(f => readFileSync(new URL(f, import.meta.url), 'utf8'))
  .join('\n')
  .replace(/\/\*[\s\S]*?\*\//g, '')

test.each(['setrow', 'setrow-side'])('a warm-up or failure set number in .%s stays tappable', wrap => {
  const dead = [...css.matchAll(/([^{}]+)\{[^{}]*pointer-events\s*:\s*none[^{}]*\}/g)]
    .flatMap(m => m[1].split(','))
    .map(s => s.trim())
    .filter(s => s && !s.includes('::'))
  for (const mark of ['warm', 'fail']) {
    const row = document.createElement('div')
    row.innerHTML = `<div class="${wrap}"><button type="button" class="n ${mark}">x</button></div>`
    document.body.replaceChildren(row)
    const button = row.querySelector('button')
    const hits = dead.filter(sel => { try { return button.matches(sel) } catch { return false } })
    expect(hits, mark).toEqual([])
  }
})
