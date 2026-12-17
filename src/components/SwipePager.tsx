import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Group } from '../lib/gifts'

/**
 * Phone view: one full-width page per group; swipe sideways (or tap arrows / chips) to move between groups.
 * Remembers the page you were on (by group, e.g. "Emily") per memoryKey, so Back returns you there.
 */
export default function SwipePager({ groups, resetKey, memoryKey, render }: {
  groups: Group[]; resetKey: string; memoryKey: string; render: (g: Group) => ReactNode
}) {
  const track = useRef<HTMLDivElement>(null)
  const top = useRef<HTMLDivElement>(null)
  const chips = useRef<HTMLDivElement>(null)
  const [idx, setIdx] = useState(0)
  const restoring = useRef(false)

  const storeKey = `swipe.${memoryKey}`

  // On arrival (or new grouping / filters): go back to the remembered page if it still exists, else the first.
  useEffect(() => {
    const saved = localStorage.getItem(storeKey)
    const i = Math.max(0, groups.findIndex((g) => g.key === saved))
    setIdx(i)
    restoring.current = true
    setTimeout(() => { restoring.current = false }, 500)
    requestAnimationFrame(() => { const el = track.current; if (el) el.scrollTo({ left: i * el.clientWidth }) })
  }, [resetKey])

  // Keep the active chip visible.
  useEffect(() => {
    const chip = chips.current?.children[idx] as HTMLElement | undefined
    chip?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [idx])

  const go = (i: number) => {
    const el = track.current
    if (!el) return
    const n = Math.max(0, Math.min(groups.length - 1, i))
    el.scrollTo({ left: n * el.clientWidth, behavior: 'smooth' })
  }

  function onScroll() {
    const el = track.current!
    const n = Math.round(el.scrollLeft / el.clientWidth)
    if (n !== idx) {
      setIdx(n)
      if (groups[n]) localStorage.setItem(storeKey, groups[n].key)
      // If we'd scrolled down a long page, start the next one at its top.
      const t = top.current
      if (t && !restoring.current && t.getBoundingClientRect().top < 0) t.scrollIntoView({ block: 'start' })
    }
  }

  if (!groups.length) return null
  const cur = groups[Math.min(idx, groups.length - 1)]

  return (
    <div ref={top}>
      <div className="sticky top-0 z-10 -mx-4 bg-cream/95 px-4 pb-2 pt-1 backdrop-blur">
        <div className="flex items-center justify-between">
          <button aria-label="Previous" onClick={() => go(idx - 1)} disabled={idx === 0}
            className="h-10 w-10 rounded-full text-2xl text-pine-800 disabled:opacity-20">‹</button>
          <div className="text-center">
            <div className="text-lg font-semibold text-pine-800">{cur.label}</div>
            <div className="text-xs text-stone-500">{idx + 1} of {groups.length} · {cur.rows.length} slot{cur.rows.length === 1 ? '' : 's'}</div>
          </div>
          <button aria-label="Next" onClick={() => go(idx + 1)} disabled={idx === groups.length - 1}
            className="h-10 w-10 rounded-full text-2xl text-pine-800 disabled:opacity-20">›</button>
        </div>
        <div ref={chips} className="mt-1 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
          {groups.map((g, i) => (
            <button key={g.key} onClick={() => go(i)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs ${i === idx ? 'bg-pine-800 text-white' : 'bg-white text-stone-600 border border-stone-200'}`}>
              {g.label}
            </button>
          ))}
        </div>
      </div>

      <div ref={track} onScroll={onScroll}
        className="-mx-4 flex snap-x snap-mandatory items-start overflow-x-auto [scrollbar-width:none]">
        {groups.map((g) => (
          <div key={g.key} className="w-full shrink-0 snap-start px-4 pt-2">{render(g)}</div>
        ))}
      </div>
    </div>
  )
}
