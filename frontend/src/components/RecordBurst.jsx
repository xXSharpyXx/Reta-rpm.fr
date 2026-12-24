// The moment a ticked set beats this machine's best (lib/live-record.js): a card that drops in over
// the workout for a couple of seconds. It takes no taps, so the next set is never in its way.
import { useEffect } from 'react'
import { t } from '../lib/i18n.js'
import { fmtNum } from '../lib/format.js'
import Icon from './Icon.jsx'

export default function RecordBurst({ record, onDone }) {
  useEffect(() => {
    if (!record) return
    const tm = setTimeout(onDone, 2600)
    return () => clearTimeout(tm)
  }, [record?.id])
  if (!record) return null
  return <div className="recburst" role="status" key={record.id}>
    <span className="recburst-cup"><Icon name="trophy" /></span>
    <span className="recburst-t">{record.gym ? t('Record at {0}', record.gym) : t('New record')}</span>
    <span className="recburst-w">{fmtNum(record.w)} {record.unit}</span>
  </div>
}
