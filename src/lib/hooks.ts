import { useEffect, useState } from 'react'

/** True when the screen is at least `px` wide (tracks resizes / rotation). */
export function useMinWidth(px: number) {
  const q = `(min-width: ${px}px)`
  const [match, setMatch] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const on = () => setMatch(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [q])
  return match
}

/** useState that remembers its value on this device. */
export function useStored<T>(key: string, initial: T) {
  const [v, setV] = useState<T>(() => {
    try {
      const s = localStorage.getItem(key)
      if (!s) return initial
      const saved = JSON.parse(s)
      // Merge objects so settings added in later versions get their defaults.
      return initial && typeof initial === 'object' && !Array.isArray(initial) ? { ...initial, ...saved } : saved
    } catch { return initial }
  })
  useEffect(() => { localStorage.setItem(key, JSON.stringify(v)) }, [key, v])
  return [v, setV] as const
}
