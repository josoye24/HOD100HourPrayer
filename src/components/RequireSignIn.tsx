import { Navigate, Outlet } from 'react-router-dom'
import { isMemberName } from '../data/members'
import { usePrayer } from '../context/PrayerContext'

export function RequireSignIn() {
  const { signedInName } = usePrayer()
  if (!isMemberName(signedInName)) return <Navigate to="/" replace />
  return <Outlet />
}
