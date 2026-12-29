import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { RequireSignIn } from './components/RequireSignIn'
import { CoveragePage } from './pages/CoveragePage'
import { HomePage } from './pages/HomePage'
import { MyWatchesPage } from './pages/MyWatchesPage'
import { SignupPage } from './pages/SignupPage'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="coverage" element={<CoveragePage />} />
        <Route element={<RequireSignIn />}>
          <Route path="watches" element={<MyWatchesPage />} />
          <Route path="signup" element={<SignupPage />} />
          <Route path="checkin" element={<Navigate to="/watches" replace />} />
          <Route path="me" element={<Navigate to="/watches" replace />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
