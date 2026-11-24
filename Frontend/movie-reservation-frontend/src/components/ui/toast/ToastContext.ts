import { createContext } from 'react'

export type ToastVariant = 'success' | 'error'

export type ToastInput = {
  title: string
  description?: string
  variant?: ToastVariant // default: 'success'
}

export type Toast = Required<Omit<ToastInput, 'description'>> & {
  id: number
  description?: string
}

export type ToastContextValue = {
  showToast: (toast: ToastInput) => void
}

// null default: useToast throws a clear error if <ToastProvider> is missing (same idea as AuthContext).
export const ToastContext = createContext<ToastContextValue | null>(null)
