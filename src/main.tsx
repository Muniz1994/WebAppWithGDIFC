import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// StrictMode removed: it double-mounts components in dev,
// which re-injects viewer.js and causes "already declared" errors.
createRoot(document.getElementById('root')!).render(
  <App />,
)
