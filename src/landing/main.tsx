import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { applyLang } from '../game/lang'
import { Landing } from './Landing'
import './landing.css'

applyLang()
createRoot(document.getElementById('root')!).render(<StrictMode><Landing /></StrictMode>)
