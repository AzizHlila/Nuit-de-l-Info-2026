import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { inject } from '@vercel/analytics'
import App from './App.jsx'
import 'leaflet/dist/leaflet.css'
import './index.css'
import 'leaflet/dist/leaflet.css'

if (import.meta.env.PROD) {
  inject()
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
