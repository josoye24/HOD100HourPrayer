import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Spinner, SyncStatus } from '../components/Spinner'
import { usePrayer } from '../context/PrayerContext'
import { getLocationOnce } from '../lib/geofence'
import {
  formatMyWatchSlot,
  formatTime,
  getWatch,
  groupMyWatchSlots,
  hoursLabel,
  isWatchCheckInOpen,
  myWatchHoursLabel,
  pledgedWatchIds,
  slotsForWatch,
  totalMinutes,
  watchCheckInOpensAt,
} from '../lib/watches'

function uniqueWatchCount(slots: { watchId: number }[]): number {
  return new Set(slots.map((slot) => slot.watchId)).size
}

export function MyWatchesPage() {
  const { signedInName, signOut, refresh, registrations, checkIns, ready, syncing, checkIn } = usePrayer()
  const myCheckIns = checkIns.filter((row) => row.name === signedInName)
  const registration = registrations.find((row) => row.name === signedInName)
  const hours = registration ? totalMinutes(registration.slots) : 0
  const watchCount = registration ? uniqueWatchCount(registration.slots) : 0
  const watchIds = useMemo(
    () => (registration ? pledgedWatchIds(registration.slots) : []),
    [registration],
  )
  const [busyWatchId, setBusyWatchId] = useState(0)
  const [error, setError] = useState('')
  const [errorWatchId, setErrorWatchId] = useState(0)
  const [errorTick, setErrorTick] = useState(0)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const errorRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!error || !errorWatchId) return
    const errorEl = errorRef.current
    if (!errorEl) return
    const rect = errorEl.getBoundingClientRect()
    const headerClearance = 96
    const fullyVisible = rect.top >= headerClearance && rect.bottom <= window.innerHeight - 16
    if (fullyVisible) return
    errorEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [error, errorWatchId, errorTick])

  function showCheckInError(watchId: number, message: string) {
    setError(message)
    setErrorWatchId(watchId)
    setErrorTick((value) => value + 1)
  }

  async function onCheckIn(watchId: number) {
    setBusyWatchId(watchId)
    setError('')
    setErrorWatchId(0)
    try {
      const fix = await getLocationOnce()
      if (!fix.withinGeofence) {
        showCheckInError(
          watchId,
          'You are not at the church. Move onto the church premises, then check in.',
        )
        return
      }
      await checkIn({
        name: signedInName,
        watchId,
        latitude: fix.latitude,
        longitude: fix.longitude,
        accuracy: fix.accuracy,
      })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not check in.'
      showCheckInError(
        watchId,
        message === 'PERMISSION_DENIED'
          ? 'Allow location access, then try check-in again.'
          : message,
      )
    } finally {
      setBusyWatchId(0)
    }
  }

  return (
    <div className="stack">
      <section className="panel">
        <p className="eyebrow">Signed in</p>
        <div className="section-head">
          <div>
            <h1>{signedInName}</h1>
            <p className="muted">View or amend your prayer watches.</p>
            <SyncStatus active={syncing} />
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
            <Link className="btn ghost" to="/signup">
              View or amend
            </Link>
          </div>
          <ul className="saved-list checkin-list">
            {watchIds.map((watchId) => {
              const watch = getWatch(watchId)
              const watchSlots = slotsForWatch(registration.slots, watchId)
              const groups = groupMyWatchSlots(watchSlots)
              const checkedIn = myCheckIns.some((row) => row.watchId === watchId)
              const open = isWatchCheckInOpen(registration.slots, watchId, nowMs)
              const opensAt = watchCheckInOpensAt(registration.slots, watchId)
              const showError = error && errorWatchId === watchId
              return (
                <li key={watchId}>
                  <div>
                    <strong>
                      Watch {String(watch.id).padStart(2, '0')} ·{' '}
                      {groups.map((group) => formatMyWatchSlot(group)).join(' · ')}
                    </strong>
                    <span>
                      {groups.length === 1
                        ? myWatchHoursLabel(groups[0].durationMin)
                        : hoursLabel(totalMinutes(watchSlots))}
                    </span>
                    {showError && (
                      <p ref={errorRef} className="error checkin-error" role="alert">
                        {error}
                      </p>
                    )}
                  </div>
                  {checkedIn ? (
                    <em className="checkin-status done">Checked in</em>
                  ) : open ? (
                    <button
                      type="button"
                      className="btn primary"
                      disabled={busyWatchId !== 0}
                      aria-busy={busyWatchId === watchId}
                      onClick={() => void onCheckIn(watchId)}
                    >
                      {busyWatchId === watchId && <Spinner />}
                      {busyWatchId === watchId ? 'Checking…' : 'Check in'}
                    </button>
                  ) : opensAt !== null && nowMs < opensAt ? (
                    <em className="checkin-status">Check-in opens {formatTime(opensAt)}</em>
                  ) : (
                    <em className="checkin-status">Closed</em>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
