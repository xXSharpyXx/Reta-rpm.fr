// Exercises added during a routine's session, offered to that routine for next time (#592). One
// tap adds them with today's setup; "No thanks" or leaving the summary changes nothing. Their
// proposed weight, reps and sets sit in "Last time and next time" either way.
import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { EXIDX } from '../lib/exercises.js'
import { exerciseNameText } from '../lib/format.js'
import { t, tn } from '../lib/i18n.js'
import { addToRoutine } from '../lib/session-routines.js'
import Icon from './Icon.jsx'
import { Button } from './ui.jsx'

export default function KeepInRoutine({ additions }) {
  const [answer, setAnswer] = useState({})
  if (!additions?.length) return null
  const keep = a => {
    let n = 0
    useStore.getState().update(s => { n = addToRoutine(s.routines.find(r => r.id === a.routineId), a.ex) })
    setAnswer(x => ({ ...x, [a.routineId]: 'kept' }))
    if (n) useUI.getState().toast(t('Routine updated'))
  }
  return <div style={{ textAlign: 'start', marginBottom: 14 }} data-keep-in-routine>
    <h4 className="sec">{t('New in this workout')}</h4>
    {additions.map(a => <div key={a.routineId} style={{ marginBottom: 8 }}>
      <div className="small dim" style={{ marginBottom: 6 }}>{a.ex.map(cfg => EXIDX[cfg.id] ? exerciseNameText(EXIDX[cfg.id]) : cfg.id).join(', ')}</div>
      {answer[a.routineId] === 'kept'
        ? <div className="small accent row" style={{ gap: 6 }}><Icon name="checkCircle" /><span>{t('Added to “{0}”', a.name)}</span></div>
        : answer[a.routineId] === 'skipped'
          ? <div className="small dim">{t('Not kept')}</div>
          : <>
            <div className="small" style={{ marginBottom: 6 }}>{t('Keep it for next time?')}</div>
            <div className="row" style={{ gap: 8 }}>
              <Button icon="plusCircle" onClick={() => keep(a)}>{tn('Add it to “{1}”', 'Add them to “{1}”', a.ex.length, a.name)}</Button>
              <Button variant="ghost" onClick={() => setAnswer(x => ({ ...x, [a.routineId]: 'skipped' }))}>{t('No thanks')}</Button>
            </div>
          </>}
    </div>)}
  </div>
}
