import './lib/zod-config'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './i18n/config'
import './styles/globals.css'
import App from './App.tsx'
import { HostAwareRoot } from '@/features/public-site/host/host-aware-root'
import { enableEntranceMotion } from '@/lib/motion'
import { captureStaffOctorateCallback } from '@/features/admin/staff-octorate-callback'

// React owns metadata after boot, including navigation away from the search entry.
if (document.querySelector('[data-search-entry]')) {
  document.querySelectorAll('[data-search-entry]').forEach(element => element.remove())
  document.title = 'CasaZen'
}
captureStaffOctorateCallback()
enableEntranceMotion()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HostAwareRoot>
      <App />
    </HostAwareRoot>
  </StrictMode>,
)
