import { useEffect } from 'react'
import { isMemberName, MEMBERS } from '../data/members'
import { usePrayer } from '../context/PrayerContext'
import {
  EVENT_DAYS,
  formatSlotRange,
  formatWatchRange,
  hoursLabel,
  totalMinutes,
} from '../lib/watches'

export function CoveragePage() {
  const { registrations: allRegistrations, refresh } = usePrayer()
  const registrations = allRegistrations.filter((row) => isMemberName(row.name))
  const signedNames = new Set(registrations.map((row) => row.name))
  const missing = MEMBERS.filter((name) => !signedNames.has(name))

  useEffect(() => {
    void refresh()
  }, [refresh])

  return (
    <div className="stack">
      <section className="panel">
        <p className="eyebrow">coverage</p>
        <h1>Watch board</h1>
        <p className="muted">
          {registrations.length === 1 ? '1 member' : `${registrations.length} members`} signed up
        </p>
      </section>

      <section className="panel">
        <h2>Pledged hours</h2>
        <ul className="saved-list">
          {registrations.map((row) => (
            <li key={row.name}>
              <strong>{row.name}</strong>
              <span>
                {new Set(row.slots.map((slot) => slot.watchId)).size === 1
                  ? '1 watch'
                  : `${new Set(row.slots.map((slot) => slot.watchId)).size} watches`}{' '}
                · {hoursLabel(totalMinutes(row.slots))}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {EVENT_DAYS.map((day) => (
        <section className="panel" key={day.dayKey}>
          <h2>{day.label}</h2>
          <ul className="coverage-list">
            {day.watches.map((watch) => {
              const people = registrations
                .map((row) => ({
                  name: row.name,
                  slots: row.slots.filter((slot) => slot.watchId === watch.id),
                }))
                .filter((row) => row.slots.length > 0)
              return (
                <li key={watch.id}>
                  <div className="coverage-head">
                    <strong>
                      Watch {String(watch.id).padStart(2, '0')} · {formatWatchRange(watch)}
                    </strong>
                    {people.length > 0 && (
                      <span>{people.length === 1 ? '1 signed' : `${people.length} signed`}</span>
                    )}
                  </div>
                  {people.length === 0 ? (
                    <p className="muted coverage-empty">No member on this watch yet.</p>
                  ) : (
                    <ul className="people">
                      {people.map(({ name, slots }) => (
                        <li key={name}>
                          <b>{name}</b>
                          <span>{slots.map((slot) => formatSlotRange(slot)).join(' · ')}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      <section className="panel">
        <h2>Members yet to sign up</h2>
        {missing.length === 0 ? (
          <p className="muted">Every protocol member has saved watches.</p>
        ) : (
          <ul className="missing-list">
            {missing.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
