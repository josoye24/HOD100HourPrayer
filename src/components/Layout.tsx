import { NavLink, Outlet } from 'react-router-dom'
import { isMemberName } from '../data/members'
import { usePrayer } from '../context/PrayerContext'

export function Layout() {
  const { signedInName, signOut } = usePrayer()
  const signedIn = isMemberName(signedInName)

  return (
    <div className="app-shell">
      <header className="topbar">
        <NavLink to={signedIn ? '/watches' : '/'} className="brand-link">
          <span className="brand-mark">HOD</span>
          <span>
            <strong>HOD Protocol</strong>
            <small>100 Hours of Prayer</small>
          </span>
        </NavLink>
        <nav className="nav">
          {signedIn ? (
            <>
              <NavLink
                to="/watches"
                className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              >
                My watches
              </NavLink>
              <NavLink
                to="/signup"
                className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              >
                Choose
              </NavLink>
              <NavLink
                to="/coverage"
                className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              >
                Coverage
              </NavLink>
              <button type="button" className="nav-link nav-btn" onClick={signOut}>
                Sign out
              </button>
            </>
          ) : (
            <NavLink
              to="/coverage"
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
            >
              Coverage
            </NavLink>
          )}
        </nav>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </div>
  )
}
