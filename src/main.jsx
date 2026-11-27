import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { FeedbackProvider } from './components/Feedback'
import { AutorizacionProvider } from './components/Autorizacion'
import './styles/index.css'
import './styles/v2.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <FeedbackProvider>
        <AutorizacionProvider>
          <App />
        </AutorizacionProvider>
      </FeedbackProvider>
    </BrowserRouter>
  </React.StrictMode>
)

// Tras un nuevo despliegue, una pestaña abierta puede pedir pantallas que ya no existen: se recarga una vez.
window.addEventListener('vite:preloadError', () => {
  if (!sessionStorage.getItem('coolbox_recarga')) { sessionStorage.setItem('coolbox_recarga', '1'); window.location.reload() }
})
