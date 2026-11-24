import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './features/auth/context/AuthProvider'
import { ToastProvider } from './components/ui/toast/ToastProvider'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Everything inside ToastProvider can call useToast(). It wraps AuthProvider so that
        AuthProvider itself can show "You are logged out" / "Your session has expired". */}
    <ToastProvider>
      {/* Everything inside AuthProvider can call useAuth(). */}
      <AuthProvider>
        <App />
      </AuthProvider>
    </ToastProvider>
  </StrictMode>,
)
