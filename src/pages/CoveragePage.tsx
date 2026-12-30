import { useEffect } from 'react'
import { isMemberName, MEMBERS } from '../data/members'
import { SyncStatus } from '../components/Spinner'
import { usePrayer } from '../context/PrayerContext'
import {
  EVENT_DAYS,
  formatSlotRange,
  formatWatchRange,
  hoursLabel,
  slotsForWatch,
  totalMinutes,
} from '../lib/watches'

export function CoveragePage() {
  const { registrations: allRegistrations, checkIns, refresh, syncing } = usePrayer()
  const registrations = allRegistrations.filter((row) => isMemberName(row.name))
  const signedNames = new Set(registrations.map((row) => row.name))
  const missing = MEMBERS.filter((name) => !signedNames.has(name))
  const pledgedRows = registrations
    .map((row) => {
      const checkedWatchIds = new Set(
        checkIns.filter((checkIn) => checkIn.name === row.name).map((checkIn) => checkIn.watchId),
      )
      const pledgedMinutes = totalMinutes(row.slots)
      const checkedMinutes = totalMinutes(
        row.slots.filter((slot) => checkedWatchIds.has(slot.watchId)),
      )
      return {
        name: row.name,
        watchCount: new Set(row.slots.map((slot) => slot.watchId)).size,
        pledgedMinutes,
        checkedMinutes,
        completion: pledgedMinutes > 0 ? checkedMinutes / pledgedMinutes : 0,
      }
    })
    .sort(
      (a, b) =>
        b.checkedMinutes - a.checkedMinutes ||
        b.completion - a.completion ||
        a.name.localeCompare(b.name),
    )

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
        <SyncStatus active={syncing} />
      </section>

      <section className="panel">
        <h2>Pledged hours</h2>
        <ul className="saved-list">
          {pledgedRows.map((row) => (
            <li key={row.name}>
              <strong>{row.name}</strong>
              <span>
                {row.watchCount === 1 ? '1 watch' : `${row.watchCount} watches`} ·{' '}
                {hoursLabel(row.pledgedMinutes)} ·{' '}
                <span className={row.checkedMinutes > 0 ? 'checked-hours' : undefined}>
                  {hoursLabel(row.checkedMinutes)} checked in
                </span>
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
                .map((row) => {
                  const slots = slotsForWatch(row.slots, watch.id).sort(
                    (a, b) => a.offsetMin - b.offsetMin,
                  )
                  const checkedIn = checkIns.some(
                    (checkIn) => checkIn.name === row.name && checkIn.watchId === watch.id,
                  )
                  return {
                    name: row.name,
                    slots,
                    checkedIn,
                  }
                })
                .filter((row) => row.slots.length > 0)
                .sort(
                  (a, b) =>
                    a.slots[0].offsetMin - b.slots[0].offsetMin || a.name.localeCompare(b.name),
                )
              const came = people.filter((row) => row.checkedIn).length
              return (
                <li key={watch.id}>
                  <div className="coverage-head">
                    <strong>
                      Watch {String(watch.id).padStart(2, '0')} · {formatWatchRange(watch)}
                    </strong>
                    {people.length > 0 && (
                      <span>
                        {people.length === 1 ? '1 signed' : `${people.length} signed`}
                        {` · ${came === 1 ? '1 checked in' : `${came} checked in`}`}
                      </span>
                    )}
                  </div>
                  {people.length === 0 ? (
                    <p className="muted coverage-empty">No member on this watch yet.</p>
                  ) : (
                    <ul className="people">
                      {people.map(({ name, slots, checkedIn }) => (
                        <li key={name}>
                          <div>
                            <b>{name}</b>
                            <span>{slots.map((slot) => formatSlotRange(slot)).join(' · ')}</span>
                          </div>
                          <em className={`attendance ${checkedIn ? 'came' : 'pending'}`}>
                            {checkedIn ? 'Checked in' : 'Not checked in'}
                          </em>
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
