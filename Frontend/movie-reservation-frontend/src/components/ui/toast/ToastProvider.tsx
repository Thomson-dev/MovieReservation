import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ToastContext, type Toast, type ToastInput } from './ToastContext'

const AUTO_DISMISS_MS = 4000
const MAX_VISIBLE = 3

// Holds the list of toasts and renders them in a fixed corner, above every page.
// Any component calls useToast().showToast({ title: '...' }) to add one.
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const showToast = useCallback((input: ToastInput) => {
    const toast: Toast = { id: nextId.current++, variant: 'success', ...input }
    // Newest last; drop the oldest if too many stack up.
    setToasts((prev) => [...prev, toast].slice(-MAX_VISIBLE))
  }, [])

  // useMemo keeps the context value stable, so consumers don't re-render on every toast change.
  const value = useMemo(() => ({ showToast }), [showToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/*
        The live region is always in the DOM: screen readers only announce changes
        inside a region that already existed, not a region that appears with the message.
      */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-3"
      >
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false)

  // Auto-dismiss, but not while the user is hovering/focusing it (gives time to read).
  useEffect(() => {
    if (paused) return
    const timer = setTimeout(() => onDismiss(toast.id), AUTO_DISMISS_MS)
    return () => clearTimeout(timer) // cleanup: cancel if paused, dismissed early, or unmounted
  }, [paused, toast.id, onDismiss])

  const isSuccess = toast.variant === 'success'

  return (
    // No role here: the aria-live wrapper already announces it (a role would announce it twice).
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={
        'pointer-events-auto flex items-start gap-3 rounded-md border bg-[#111] p-4 shadow-lg shadow-black/50 motion-safe:animate-toast-in ' +
        (isSuccess ? 'border-success/40' : 'border-red-500/40')
      }
    >
      <span
        aria-hidden="true"
        className={
          'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-black ' +
          (isSuccess ? 'bg-success' : 'bg-red-500')
        }
      >
        {isSuccess ? '✓' : '!'}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{toast.title}</p>
        {toast.description && <p className="mt-0.5 text-xs text-muted">{toast.description}</p>}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="-m-1 rounded p-1 text-muted hover:text-white focus-visible:outline-2 focus-visible:outline-signal"
      >
        ✕
      </button>
    </div>
  )
}
