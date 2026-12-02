import { EXIDX } from '../lib/exercises.js'
import { fmtNum } from '../lib/format.js'
import { t, exerciseNameFor, exerciseNameClass } from '../lib/i18n.js'
import { finishCompare } from '../lib/finish-compare.js'
import Icon from './Icon.jsx'
import NextEditor from './NextEditor.jsx'

// "60 kg × 5, 5, 4", or "60×5 · 62.5×5" when the weight changed between sets; a bodyweight lift
// without load is just its reps. A set taken to failure keeps its "F", as it does in the history.
export function setsLine(sets, unit) {
  const ws = new Set(sets.map(s => s.w))
  const reps = s => s.r + (s.f ? ' ' + t('F') : '')
  if (ws.size === 1) {
    const w0 = sets[0].w
    return (w0 > 0 ? fmtNum(w0) + ' ' + unit + ' × ' : '') + sets.map(reps).join(', ')
  }
  return sets.map(s => (s.w > 0 ? fmtNum(s.w) + '×' : '') + reps(s)).join(' · ')
}
const TREND = { 1: ['arrowUp', 'var(--green)'], 0: ['minus', 'var(--text-2)'], [-1]: ['arrowDown', 'var(--orange)'] }
export default function LastAndNext({ st, w, rows: given, thinking = false }) {
  const rows = given || finishCompare(st, w)
  if (!rows.length) return null
  const nextWord = { up: t('step up'), hold: t('same again'), down: t('lighter'), deload: t('deload') }
  return <div style={{ textAlign: 'start', marginBottom: 14 }}>
    <h4 className="sec">{t('Last time and next time')}</h4>
    <div className="list">{rows.map(row => {
      const ex = EXIDX[row.id]
      const tr = row.trend == null ? null : TREND[row.trend]
      return <div key={row.id} className="item" style={{ display: 'block' }}>
        <div className="row between" style={{ gap: 8 }}>
          <span className={'tt ' + exerciseNameClass(ex)} style={{ fontWeight: 600 }}>{ex ? exerciseNameFor(ex) : row.id}</span>
          {tr ? <span style={{ color: tr[1], display: 'inline-flex' }} aria-label={row.trend > 0 ? t('Up on last time') : row.trend < 0 ? t('Down on last time') : t('Same as last time')}><Icon name={tr[0]} /></span>
            : <span className="tag nocap">{t('First time')}</span>}
        </div>
        <div className="small">{t('Today')}: {setsLine(row.today, st.unit)}</div>
        {row.last && <div className="fin-last dim" style={{ fontSize: '1rem', textDecoration: row.next && (row.next.kind === 'up' || row.next.kind === 'down') ? 'line-through' : 'none' }}>{t('Last time')}: {setsLine(row.last, st.unit)}</div>}
        {thinking && row.next
          ? <div className="fin-thinking dim small" data-thinking role="status" style={{ fontSize: '1rem' }}>{t('The Coach is reading your session…')}</div>
          : row.next && row.cfg
          ? <NextEditor exId={row.id} st={st} w={w} row={row} cfg={row.cfg} />
          : row.next && <div className={'fin-next ' + (row.next.kind === 'up' ? 'next-up' : row.next.kind === 'down' ? 'next-down' : 'accent')}
            style={{ fontSize: '1.05rem', fontWeight: 600, ...(row.next.kind === 'up' ? { color: 'var(--green)' } : row.next.kind === 'down' ? { color: 'var(--red)' } : {}) }}>
            {t('Next time')}: {row.next.w != null ? fmtNum(row.next.w) + ' ' + st.unit : ''}{row.next.w != null && row.next.r != null ? ' × ' : ''}{row.next.r != null ? row.next.r : ''} · {nextWord[row.next.kind]}</div>}
      </div>
    })}</div>
  </div>
}

