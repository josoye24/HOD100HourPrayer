import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { NamePicker } from '../components/NamePicker'
import { Spinner } from '../components/Spinner'
import { usePrayer } from '../context/PrayerContext'
import { isMemberName } from '../data/members'

export function HomePage() {
  const navigate = useNavigate()
  const { signedInName, signIn, ready, refresh } = usePrayer()
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [signingIn, setSigningIn] = useState(false)

  if (isMemberName(signedInName)) {
    return <Navigate to="/watches" replace />
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (signingIn) return
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Enter your name to continue.')
      return
    }
    if (!isMemberName(trimmed)) {
      setError('Select your name from the HOD Protocol list.')
      return
    }
    if (!ready) {
      setSigningIn(true)
      await refresh()
    }
    signIn(trimmed)
    navigate('/watches')
  }

  return (
    <div className="stack">
      <section className="hero-card">
        <p className="eyebrow">Household of David</p>
        <h1>
          100 Hours of <span>Prayer</span>
        </h1>
        <p className="hero-dates">Sunday, 27 December 2026 · 5 PM — Thursday, 31 December · 9 PM</p>
        <p className="hero-copy">
          HOD Protocol members can join the continuous 100 hours of prayer. Sign in with your name,
          then choose, view, or edit your watches.
        </p>
      </section>

      <section className="panel">
        <p className="eyebrow">HOD Protocol</p>
        <h2>Choose your prayer watches</h2>
        <p className="muted">
          A watch is 3 hours. Take any
          watch you are available for. Choose the full watch, or one hour at a time.
        </p>

        <form className="signin-form" onSubmit={submit}>
          <h3>Find your record</h3>
          <p className="muted">Use the name on the HOD Protocol list.</p>
          <NamePicker
            value={name}
            onChange={(next) => {
              setName(next)
              setError('')
            }}
          />
          {error && <p className="error">{error}</p>}
          <button
            type="submit"
            className="btn primary signin-btn"
            disabled={signingIn}
            aria-busy={signingIn}
          >
            {signingIn && <Spinner />}
            {signingIn ? 'Loading…' : 'View my prayer watches'}
          </button>
        </form>
      </section>
    </div>
  )
}
