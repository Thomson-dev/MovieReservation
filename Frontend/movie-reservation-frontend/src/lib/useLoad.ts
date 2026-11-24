import { useEffect, useState } from 'react'
import type { ApiError } from './apiClient'

// Each result remembers which id it was loaded for. "Loading" is then simply
// "the result we have isn't for the id we want", so moving from one cinema to another
// can never show the previous cinema's data, and no effect has to reset state by hand.
type Loaded<T> = { key: string; data?: T; error?: ApiError | Error }

export function useLoad<T>(key: string | undefined, load: (key: string, signal: AbortSignal) => Promise<T>) {
  const [result, setResult] = useState<Loaded<T> | null>(null)
  useEffect(() => {
    if (!key) return
    const controller = new AbortController()
    load(key, controller.signal)
      .then((data) => setResult({ key, data }))
      .catch((error) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setResult({ key, error })
      })
    return () => controller.abort()
  }, [key, load]) // load is a service function defined once, so in practice only key changes
  const current = result?.key === key ? result : null
  return { data: current?.data, error: current?.error, isLoading: Boolean(key) && !current }
}
