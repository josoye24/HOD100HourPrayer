import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { usePrayer } from '../context/PrayerContext'
import { formatSlotRange, getWatch, hoursLabel, totalMinutes } from '../lib/watches'

function uniqueWatchCount(slots: { watchId: number }[]): number {
  return new Set(slots.map((slot) => slot.watchId)).size
}

export function MyWatchesPage() {
  const { signedInName, signOut, refresh, registrations, ready } = usePrayer()
  const registration = registrations.find((row) => row.name === signedInName)
  const hours = registration ? totalMinutes(registration.slots) : 0
  const watchCount = registration ? uniqueWatchCount(registration.slots) : 0

  useEffect(() => {
    void refresh()
  }, [refresh])

  return (
    <div className="stack">
      <section className="panel">
        <p className="eyebrow">Signed in</p>
        <div className="section-head">
          <div>
            <h1>{signedInName}</h1>
            <p className="muted">View or amend your prayer watches.</p>
          </div>
          <button type="button" className="btn ghost" onClick={signOut}>
            Sign out
          </button>
        </div>
      </section>

      {!ready && !registration && (
        <section className="panel">
          <h2>Loading your watches</h2>
          <p className="muted">Checking the shared prayer board.</p>
        </section>
      )}

      {ready && !registration && (
        <section className="panel">
          <h2>No watches saved yet</h2>
          <p className="muted">Choose the watches you can take, then save.</p>
          <Link className="btn primary" to="/signup">
            Choose my watches
          </Link>
        </section>
      )}

      {registration && (
        <section className="panel">
          <div className="section-head">
            <div>
              <h2>Your prayer watches</h2>
              <p className="muted">
                {watchCount === 1 ? '1 watch' : `${watchCount} watches`} · {hoursLabel(hours)}
              </p>
            </div>
            <Link className="btn primary" to="/signup">
              View or amend
            </Link>
          </div>
          <ul className="saved-list">
            {registration.slots.map((slot) => {
              const watch = getWatch(slot.watchId)
              return (
                <li key={`${slot.watchId}-${slot.offsetMin}-${slot.durationMin}`}>
                  <strong>
                    Watch {String(watch.id).padStart(2, '0')} · {formatSlotRange(slot)}
                  </strong>
                  <span>
                    {slot.kind === 'full' ? 'Full watch' : '1 hour'} · {hoursLabel(slot.durationMin)}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
