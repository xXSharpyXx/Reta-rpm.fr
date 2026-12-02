// The Reorder screen of a running workout: one row per exercise with its round picture and name, a
// red minus on the left to take it out, a handle on the right to hold and move it. A superset is
// one block (its members stay together, as everywhere else in the workout). Moving and removing are
// the caller's: it owns the session state and the timers that follow an exercise's index.
import { supersetUnits } from '../lib/history.js'
import { EXIDX } from '../lib/exercises.js'
import { exerciseNameFor } from '../lib/i18n.js'
import { t } from '../lib/i18n.js'
import { useListReorder } from '../lib/use-list-reorder.js'
import { Thumb } from './Media.jsx'
import Icon from './Icon.jsx'
import { Button } from './ui.jsx'

export default function WorkoutReorder({ entries, onMove, onRemove, onDone, onBack }) {
  const units = supersetUnits(entries)
  const reorder = useListReorder(units.length, onMove)
  return <div className="reorder-page" role="dialog" aria-label={t('Reorder')}>
    <div className="reorder-hdr">
      <button type="button" className="iconbtn" data-reorder-back="" aria-label={t('Back')} onClick={onBack}><Icon name="chevronLeft" /></button>
      <h3>{t('Reorder')}</h3>
      <span style={{ width: 36 }} />
    </div>
    <div className="reorder-list" ref={reorder.listRef}>
      {units.map((unit, i) => <div key={unit.join('-')} data-reorder-row="" className="reorder-row" style={reorder.rowStyle(i)}>
        <div className="reorder-members">{unit.map(idx => {
          const ex = EXIDX[entries[idx].id]
          return <div key={idx} className="reorder-member">
            <button type="button" className="reorder-minus" data-reorder-remove="" aria-label={t('Remove exercise')} onClick={() => onRemove(idx)}><Icon name="minus" /></button>
            <span className="reorder-pic">{ex ? <Thumb ex={ex} /> : null}</span>
            <span className="reorder-name">{ex ? exerciseNameFor(ex) : entries[idx].id}</span>
          </div>
        })}</div>
        <button type="button" className="reorder-handle" aria-label={t('Hold to move')} {...reorder.handle(i)}><Icon name="hamburger" /></button>
      </div>)}
    </div>
    <div className="reorder-foot"><Button variant="primary" data-reorder-done="" onClick={onDone}>{t('Done')}</Button></div>
  </div>
}
