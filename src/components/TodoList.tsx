import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { daysUntil } from '../lib/manager'
import { useSeason } from '../lib/season'
import { addTodo, byOrder, deleteTodo, saveOrder, updateTodo, type Todo } from '../lib/todos'
import type { Slot } from '../lib/types'
import { fmtDate } from './ItemSheet'
import Sheet from './Sheet'

/**
 * A checklist of to-dos. slotId = this list belongs to one gift slot (new to-dos attach to it);
 * null = the To do tab: general to-dos, each of which can be linked to a gift.
 */
export default function TodoList({ todos, slotId, emptyText, sortable = false }: {
  todos: Todo[]; slotId: string | null; emptyText?: string
  /** Show ⠿ handles to drag to-dos into your own order. */
  sortable?: boolean
}) {
  const { active, reload, todos: allTodos } = useSeason()
  const [title, setTitle] = useState('')
  const [due, setDue] = useState('')
  const [newSlot, setNewSlot] = useState<string | null>(null)
  const [picking, setPicking] = useState<Todo | 'new' | null>(null)
  const [showDone, setShowDone] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const slotLabel = useSlotLabel()

  const sorted = todos.filter((t) => !t.done).sort(byOrder)
  const drag = useDrag(sorted, (ids) => saveOrder(ids, sorted).then(reload, (e: Error) => { setErr(e.message); throw e }))
  const openList = drag.list
  const doneList = todos.filter((t) => t.done)
  const act = (fn: () => Promise<unknown>) => {
    setErr(null)
    fn().then(reload, (e: Error) => setErr(/todos/.test(e.message) ? 'Run the latest SQL script (0006) in Supabase to turn on to-dos.' : e.message))
  }
  const add = () => {
    if (!title.trim() || !active) return
    act(async () => {
      await addTodo({ season_id: active.id, slot_id: slotId ?? newSlot, title, due_date: due || null, sort: Math.max(0, ...allTodos.map((t) => t.sort)) + 1 })
      setTitle(''); setDue(''); setNewSlot(null)
    })
  }
  const moveTo = (t: Todo, slot: string | null) => act(() => updateTodo(t.id, { slot_id: slot, item_id: null }))

  const row = (t: Todo) => {
    const days = t.due_date ? daysUntil(t.due_date) : null
    const handle = sortable && !t.done
    return (
      <li key={t.id} ref={handle ? drag.refFor(t.id) : undefined} style={handle ? drag.styleFor(t.id) : undefined}
        className="flex items-start gap-2 bg-white py-2">
        {handle && (
          <span aria-label="Drag to reorder" onPointerDown={(e) => drag.start(e, t.id)}
            className="-my-1 -ml-1 shrink-0 cursor-grab touch-none select-none px-1 py-1 text-lg leading-none text-stone-300 active:text-pine-700">⠿</span>
        )}
        <input type="checkbox" checked={t.done} aria-label={`Done: ${t.title}`} className="mt-0.5 h-5 w-5 shrink-0 accent-pine-800"
          onChange={() => act(() => updateTodo(t.id, { done: !t.done }))} />
        <div className="min-w-0 flex-1">
          <button className={`break-words text-left ${t.done ? 'text-stone-400 line-through' : ''}`} onClick={() => {
            const next = prompt('Edit to-do', t.title)?.trim()
            if (next && next !== t.title) act(() => updateTodo(t.id, { title: next }))
          }}>{t.title}</button>
          <div className="flex flex-wrap items-center gap-x-3 text-xs">
            <DateLink value={t.due_date} done={t.done} days={days} onChange={(d) => act(() => updateTodo(t.id, { due_date: d }))} />
            <GiftTag todo={t} compact={slotId !== null} label={t.slot_id ? slotLabel(t.slot_id) : null}
              onPick={() => setPicking(t)} onGeneral={() => moveTo(t, null)} />
          </div>
        </div>
        <button aria-label="Delete to-do" className="-my-1 shrink-0 px-2 py-1 text-lg leading-none text-stone-400 active:text-berry-600"
          onClick={() => { if (confirm(`Delete "${t.title}"?`)) act(() => deleteTodo(t.id)) }}>×</button>
      </li>
    )
  }

  return (
    <div className="min-w-0 rounded-xl border border-stone-200 bg-white px-3 py-2">
      {openList.length === 0 && <p className="py-2 text-sm text-stone-400">{emptyText ?? 'Nothing to do yet.'}</p>}
      <ul className="divide-y divide-stone-100">{openList.map(row)}</ul>

      <div className="border-t border-stone-100 py-2">
        <div className="flex gap-2">
          <input className="min-w-0 flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm" placeholder="Add a to-do…"
            value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <button className="shrink-0 rounded-lg bg-pine-800 px-3 text-sm font-medium text-white" onClick={add}>Add</button>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 px-1 text-xs">
          <DateLink value={due || null} done={false} days={due ? daysUntil(due) : null} onChange={(d) => setDue(d ?? '')} />
          {slotId === null && (
            <button type="button" className={newSlot ? 'text-pine-700' : 'text-stone-400'} onClick={() => setPicking('new')}>
              🎁 {newSlot ? slotLabel(newSlot) : 'gift'}
            </button>
          )}
          {slotId === null && newSlot && <button type="button" className="text-stone-400" onClick={() => setNewSlot(null)}>× general</button>}
        </div>
      </div>

      {doneList.length > 0 && (
        <>
          <button className="py-1 text-xs text-stone-500 underline" onClick={() => setShowDone(!showDone)}>
            {showDone ? 'Hide' : 'Show'} done ({doneList.length})
          </button>
          {showDone && <ul className="divide-y divide-stone-100">{doneList.map(row)}</ul>}
        </>
      )}
      {err && <p className="pb-2 text-sm text-berry-600">{err}</p>}

      {picking && (
        <SlotChooser current={picking === 'new' ? newSlot : picking.slot_id} onClose={() => setPicking(null)}
          onPick={(id) => { if (picking === 'new') setNewSlot(id); else moveTo(picking, id); setPicking(null) }} />
      )}
    </div>
  )
}

function useSlotLabel() {
  const { ref, slots } = useSeason()
  return (id: string) => {
    const s = slots.find((x) => x.id === id)
    return s ? `${ref?.people.get(s.recipient_id)?.name} · ${s.slot_name}` : 'Gift'
  }
}

/** Small "+ date" link; tapping opens the phone's date picker. */
function DateLink({ value, done, days, onChange }: { value: string | null; done: boolean; days: number | null; onChange: (d: string | null) => void }) {
  const tone = days != null && days < 0 && !done ? 'font-semibold text-berry-600' : days != null && days <= 2 && !done ? 'text-amber-700' : value ? 'text-stone-500' : 'text-stone-400'
  return (
    <label className={`relative cursor-pointer ${tone}`}>
      {value ? `${days! < 0 && !done ? '⚠️ ' : '📅 '}${fmtDate(value)}` : '+ date'}
      <input type="date" className="absolute inset-0 h-full w-full opacity-0" value={value ?? ''}
        onChange={(e) => onChange(e.target.value || null)}
        onClick={(e) => (e.currentTarget as HTMLInputElement).showPicker?.()} />
    </label>
  )
}

/** Which gift a to-do belongs to. Linked: tap for Open / Change / Make general. Not linked: tap to pick one. */
function GiftTag({ todo, label, compact, onPick, onGeneral }: {
  todo: Todo; label: string | null; compact: boolean; onPick: () => void; onGeneral: () => void
}) {
  const navigate = useNavigate()
  const [menu, setMenu] = useState(false)
  if (!todo.slot_id) return <button type="button" className="text-stone-400" onClick={onPick}>🎁 gift</button>
  const item = 'block w-full px-3 py-2 text-left text-sm active:bg-stone-100'
  return (
    <span className="relative">
      <button type="button" className="text-pine-700" onClick={() => setMenu(!menu)}>🎁 {compact ? 'move…' : label}</button>
      {menu && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setMenu(false)} />
          <div className="absolute left-0 top-5 z-30 w-44 rounded-lg border border-stone-200 bg-white py-1 shadow-lg">
            {!compact && <button className={item} onClick={() => navigate(`/slot/${todo.slot_id}`)}>Open gift</button>}
            <button className={item} onClick={() => { setMenu(false); onPick() }}>Change gift…</button>
            <button className={item} onClick={() => { setMenu(false); onGeneral() }}>Make general</button>
          </div>
        </>
      )}
    </span>
  )
}

/** Pick one gift slot: type a name, tap the slot. */
function SlotChooser({ current, onPick, onClose }: { current: string | null; onPick: (id: string) => void; onClose: () => void }) {
  const { ref, slots } = useSeason()
  const [q, setQ] = useState('')
  const name = (s: Slot) => ref?.people.get(s.recipient_id)?.name ?? ''
  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return slots
      .filter((s) => words.every((w) => `${name(s)} ${s.slot_name} ${ref?.groups.get(s.group_id)?.name ?? ''}`.toLowerCase().includes(w)))
      .sort((a, b) => (ref?.people.get(a.recipient_id)?.sort ?? 0) - (ref?.people.get(b.recipient_id)?.sort ?? 0))
  }, [q, slots, ref])
  return (
    <Sheet title="Which gift is this for?" onClose={onClose}>
      <input autoFocus className="mb-2 w-full rounded-lg border border-stone-300 px-3 py-2.5" placeholder="Type a name, e.g. Ezra"
        value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="divide-y divide-stone-100">
        {list.map((s) => (
          <li key={s.id}>
            <button className={`w-full px-1 py-2.5 text-left ${s.id === current ? 'font-semibold text-pine-800' : ''}`} onClick={() => onPick(s.id)}>
              {name(s)} · {s.slot_name} <span className="text-sm text-stone-400">{ref?.groups.get(s.group_id)?.name}</span>
            </button>
          </li>
        ))}
        {!list.length && <li className="py-3 text-sm text-stone-400">No match.</li>}
      </ul>
    </Sheet>
  )
}

/**
 * Drag to reorder with a finger or mouse (pointer events, no library). The dragged row follows
 * the pointer; the rows it passes slide out of the way; dropping calls onDrop with the new id order.
 */
function useDrag(list: Todo[], onDrop: (ids: string[]) => Promise<unknown>) {
  const els = useRef(new Map<string, HTMLElement>())
  const [d, setD] = useState<{ id: string; from: number; to: number; dy: number; h: number } | null>(null)
  const [pending, setPending] = useState<string[] | null>(null) // new order shown until the reload lands

  const ids = list.map((t) => t.id)
  const order = pending && pending.length === ids.length && pending.every((id) => ids.includes(id)) ? pending : ids
  const key = ids.join()
  useEffect(() => setPending(null), [key]) // the saved order (or any other change) has arrived
  const shown = order.map((id) => list.find((t) => t.id === id)!)

  function start(e: RPointerEvent, id: string) {
    const row = els.current.get(id)
    const scroller = row?.closest('main')
    if (!row || !scroller) return
    e.preventDefault()
    const from = order.indexOf(id)
    const rects = order.map((x) => els.current.get(x)!.getBoundingClientRect())
    const startY = e.clientY, startScroll = scroller.scrollTop
    const h = rects[from].height
    const centers = rects.map((r) => r.top + r.height / 2)
    let cur = { id, from, to: from, dy: 0, h }
    setD(cur)

    const move = (ev: PointerEvent) => {
      if (ev.clientY < 90) scroller.scrollBy(0, -10)                          // near the edges: scroll along
      else if (ev.clientY > window.innerHeight - 110) scroller.scrollBy(0, 10)
      const dy = ev.clientY - startY + (scroller.scrollTop - startScroll)
      const c = centers[from] + dy
      let to = 0
      centers.forEach((cc, i) => { if (i !== from && cc < c) to++ })
      cur = { ...cur, dy, to }
      setD(cur)
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      setD(null)
      if (cur.to !== cur.from) {
        const next = [...order]
        next.splice(cur.to, 0, ...next.splice(cur.from, 1))
        setPending(next)
        onDrop(next).catch(() => setPending(null)) // didn't save: snap back
      }
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  const styleFor = (id: string): CSSProperties | undefined => {
    if (!d) return undefined
    const i = order.indexOf(id)
    if (id === d.id) return { transform: `translateY(${d.dy}px)`, position: 'relative', zIndex: 10, boxShadow: '0 4px 14px rgba(0,0,0,.15)' }
    const shift = d.from < d.to && i > d.from && i <= d.to ? -d.h : d.from > d.to && i >= d.to && i < d.from ? d.h : 0
    return { transform: `translateY(${shift}px)`, transition: 'transform 150ms' }
  }
  const refFor = (id: string) => (el: HTMLElement | null) => { if (el) els.current.set(id, el); else els.current.delete(id) }

  return { list: shown, start, styleFor, refFor }
}
