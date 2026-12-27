import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { PrayerProvider } from './context/PrayerContext'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <PrayerProvider>
        <App />
      </PrayerProvider>
    </BrowserRouter>
  </StrictMode>,
)
