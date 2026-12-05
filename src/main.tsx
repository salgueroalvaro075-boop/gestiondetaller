import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { PWAProvider } from './hooks/usePWA'
import { PwaBanner } from './components/PwaUI'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <PWAProvider>
      <BrowserRouter>
        <App />
      </BrowserRouter>
      <PwaBanner />
    </PWAProvider>
  </React.StrictMode>,
)
