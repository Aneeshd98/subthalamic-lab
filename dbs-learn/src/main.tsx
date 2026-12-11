import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import '@fontsource/jetbrains-mono/600.css'
import App from './ui/App'
import './style.css'
import { receiveCarry } from './app/carry'

// Progress sent from the course's old address has to land before the course reads it.
receiveCarry()
createRoot(document.getElementById('root')!).render(<App />)
