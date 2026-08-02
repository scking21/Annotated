import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { SidePanel } from './SidePanel'

const container = document.getElementById('root')
if (!container) throw new Error('side panel root element is missing')

createRoot(container).render(
  <StrictMode>
    <SidePanel />
  </StrictMode>,
)
