import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { installPwa } from './pwa/install'
import { applyLang } from './game/lang'
import './styles.css'

installPwa()
applyLang()

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
