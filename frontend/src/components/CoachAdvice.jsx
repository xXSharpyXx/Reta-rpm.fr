import { useState } from 'react'
import { t } from '../lib/i18n.js'
import { Button } from './ui.jsx'

// The Coach's explanation of what it decided, behind a button: its own words when it answered, a
// word that it is still thinking, or that the usual rules chose the numbers (lib/next-review.js).
export default function CoachAdvice({ review }) {
  const [open, setOpen] = useState(false)
  if (!review) return null
  const text = review.state === 'running' ? t('The Coach is still thinking. It can take about a minute.')
    : review.state === 'done' && review.summary ? review.summary
    : t('The Coach wasn’t available, so the usual rules chose these numbers.')
  return <div style={{ textAlign: 'start', margin: '4px 0 12px' }}>
    <Button data-advice onClick={() => setOpen(o => !o)}>{t('Advice')}</Button>
    {open && <div className="card small" data-advice-text role="status" style={{ marginTop: 8, whiteSpace: 'pre-wrap' }}>{text}</div>}
  </div>
}
