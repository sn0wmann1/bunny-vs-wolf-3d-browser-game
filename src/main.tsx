import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { installBack } from './pwa/android'
import { installPwa } from './pwa/install'
import { applyLang } from './game/lang'
import './styles.css'

installPwa()
installBack()
applyLang()

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
