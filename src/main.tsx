import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { installPwa } from './pwa/install'
import './styles.css'

installPwa()

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
