import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Spinner } from '../components/Spinner'
import { usePrayer } from '../context/PrayerContext'
import type { SlotChoice } from '../lib/types'
import {
  EVENT_DAYS,
  formatWatchRange,
  hourOptions,
  hoursLabel,
  isFullWatchSelected,
  isHourSelected,
  normalizeSlots,
  toggleFullWatch,
  toggleHour,
  totalMinutes,
  watchSlots,
} from '../lib/watches'

export function SignupPage() {
  const navigate = useNavigate()
  const { signedInName, findRegistration, saveSlots, registrations } = usePrayer()
  const initialRegistration = findRegistration(signedInName)
  const [dayKey, setDayKey] = useState(EVENT_DAYS[0].dayKey)
  const [slots, setSlots] = useState<SlotChoice[]>(normalizeSlots(initialRegistration?.slots ?? []))
  const [openWatch, setOpenWatch] = useState<number | null>(null)
  const [dirty, setDirty] = useState(false)
  const savedRegistration = findRegistration(signedInName)
  const message = savedRegistration
    ? 'Your saved watches are loaded. You can edit them below.'
    : ''
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (dirty) return
    const registration = findRegistration(signedInName)
    if (registration) setSlots(normalizeSlots(registration.slots))
  }, [dirty, findRegistration, registrations, signedInName])

  const selectedDay = EVENT_DAYS.find((day) => day.dayKey === dayKey) ?? EVENT_DAYS[0]
  const minutes = totalMinutes(slots)
  const selectedWatchIds = useMemo(() => new Set(slots.map((slot) => slot.watchId)), [slots])

  async function save() {
    if (saving) return
    if (slots.length === 0) {
      setError('Select at least one prayer hour.')
      return
    }
    setError('')
    setSaving(true)
    try {
      await saveSlots(signedInName, slots)
      navigate('/watches')
    } catch {
      setError('Could not save your watches. Try again.')
      setSaving(false)
    }
  }

  return (
    <div className="stack">
      <section className="panel">
        <p className="eyebrow">{signedInName}</p>
        <h1>Choose your prayer watches</h1>
        <p className="muted">
          Take any watch you are available for. Choose the full watch, or pick one hour at a time.
        </p>
      </section>

      <section className="panel">
        <div className="daybar">
          {EVENT_DAYS.map((day) => {
            const count = day.watches.filter((watch) =>
              slots.some((slot) => slot.watchId === watch.id),
            ).length
            return (
              <button
                key={day.dayKey}
                type="button"
                className={day.dayKey === selectedDay.dayKey ? 'day active' : 'day'}
                onClick={() => setDayKey(day.dayKey)}
              >
                <span>{day.weekday}</span>
                <b>{day.dateNum}</b>
                <small>{count ? `${count} picked` : `${day.watches.length} watches`}</small>
              </button>
            )
          })}
        </div>

        <h2>{selectedDay.label}</h2>
        <ul className="watch-list">
          {selectedDay.watches.map((watch) => {
            const selected = watchSlots(slots, watch.id)
            const expanded = openWatch === watch.id
            const selectedMinutes = totalMinutes(selected)
            const full = isFullWatchSelected(slots, watch)
            return (
              <li key={watch.id} className={selected.length ? 'watch picked' : 'watch'}>
                <button
                  type="button"
                  className="watch-toggle"
                  onClick={() => setOpenWatch(expanded ? null : watch.id)}
                >
                  <span>
                    <strong>
                      Watch {String(watch.id).padStart(2, '0')} · {formatWatchRange(watch)}
                    </strong>
                    <small>
                      {watch.durationMin === 60 ? 'Closing watch · 1 hour' : '3 hours'}
                      {selected.length ? ` · ${hoursLabel(selectedMinutes)} selected` : ''}
                    </small>
                  </span>
                  <em>{selected.length ? 'Selected' : expanded ? 'Close' : 'Choose'}</em>
                </button>
                {expanded && (
                  <div className="option-grid">
                    {watch.durationMin > 60 && (
                      <button
                        type="button"
                        className={full ? 'option active' : 'option'}
                        onClick={() => {
                          setError('')
                          setDirty(true)
                          setSlots((current) => toggleFullWatch(current, watch))
                        }}
                      >
                        <strong>Full watch · 3 hours</strong>
                        <span>{formatWatchRange(watch)}</span>
                      </button>
                    )}
                    {hourOptions(watch).map((option) => {
                      const active = isHourSelected(slots, watch, option.offsetMin)
                      return (
                        <button
                          key={option.offsetMin}
                          type="button"
                          className={active ? 'option active' : 'option'}
                          onClick={() => {
                            setError('')
                            setDirty(true)
                            setSlots((current) => toggleHour(current, watch, option.offsetMin))
                          }}
                        >
                          <strong>{option.label}</strong>
                          <span>{option.detail}</span>
                        </button>
                      )
                    })}
                    {selected.length > 0 && (
                      <button
                        type="button"
                        className="option clear"
                        onClick={() => {
                          setDirty(true)
                          setSlots((current) => current.filter((slot) => slot.watchId !== watch.id))
                        }}
                      >
                        Remove this watch
                      </button>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      <footer className="savebar">
        <div>
          <strong>
            {selectedWatchIds.size === 1 ? '1 watch' : `${selectedWatchIds.size} watches`} · {hoursLabel(minutes)}
          </strong>
          <span>{message || 'Review your times, then save.'}</span>
          {error && <span className="error">{error}</span>}
        </div>
        <div className="savebar-actions">
          <Link className="btn ghost" to="/watches">
            View
          </Link>
          <button
            type="button"
            className="btn primary"
            onClick={save}
            disabled={saving}
            aria-busy={saving}
          >
            {saving && <Spinner />}
            {saving ? 'Saving…' : 'Save watches'}
          </button>
        </div>
      </footer>
    </div>
  )
}
