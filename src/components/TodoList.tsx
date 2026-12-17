import { useState, type ReactNode } from 'react'
import { daysUntil } from '../lib/manager'
import { useSeason } from '../lib/season'
import { addTodo, byDue, deleteTodo, updateTodo, type Todo } from '../lib/todos'
import { fmtDate } from './ItemSheet'

/**
 * A checklist of to-dos. slotId = attach new ones to that gift slot; null = general to-dos.
 * describe() can add a line under each to-do (e.g. which slot it belongs to, on the To do tab).
 */
export default function TodoList({ todos, slotId, describe, emptyText, allowAdd = true }: {
  todos: Todo[]; slotId: string | null; describe?: (t: Todo) => ReactNode; emptyText?: string; allowAdd?: boolean
}) {
  const { active, reload } = useSeason()
  const [title, setTitle] = useState('')
  const [due, setDue] = useState('')
  const [showDone, setShowDone] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const openList = todos.filter((t) => !t.done).sort(byDue)
  const doneList = todos.filter((t) => t.done)
  const act = (fn: () => Promise<unknown>) => {
    setErr(null)
    fn().then(reload, (e: Error) => setErr(/todos/.test(e.message) ? 'Run the latest SQL script (0006) in Supabase to turn on to-dos.' : e.message))
  }
  const add = () => {
    if (!title.trim() || !active) return
    act(async () => { await addTodo({ season_id: active.id, slot_id: slotId, title, due_date: due || null }); setTitle(''); setDue('') })
  }

  const row = (t: Todo) => {
    const days = t.due_date ? daysUntil(t.due_date) : null
    return (
      <li key={t.id} className="flex items-start gap-3 py-2">
        <input type="checkbox" checked={t.done} aria-label={`Done: ${t.title}`} className="mt-0.5 h-5 w-5 shrink-0 accent-pine-800"
          onChange={() => act(() => updateTodo(t.id, { done: !t.done }))} />
        <div className="min-w-0 flex-1">
          <button className={`text-left ${t.done ? 'text-stone-400 line-through' : ''}`} onClick={() => {
            const next = prompt('Edit to-do', t.title)?.trim()
            if (next && next !== t.title) act(() => updateTodo(t.id, { title: next }))
          }}>{t.title}</button>
          {describe && <div className="text-xs text-stone-500">{describe(t)}</div>}
        </div>
        <label className={`shrink-0 text-xs ${days != null && days < 0 && !t.done ? 'font-semibold text-berry-600' : days != null && days <= 2 && !t.done ? 'text-amber-700' : 'text-stone-500'}`}>
          {t.due_date ? `${days! < 0 && !t.done ? '⚠️ ' : ''}${fmtDate(t.due_date)}` : <span className="text-stone-300">+ date</span>}
          <input type="date" className="sr-only" value={t.due_date ?? ''} onChange={(e) => act(() => updateTodo(t.id, { due_date: e.target.value || null }))}
            onClick={(e) => (e.currentTarget as HTMLInputElement).showPicker?.()} />
        </label>
        <button aria-label="Delete to-do" className="shrink-0 px-1 text-stone-300 hover:text-berry-600"
          onClick={() => confirm(`Delete "${t.title}"?`) && act(() => deleteTodo(t.id))}>×</button>
      </li>
    )
  }

  return (
    <div className="rounded-xl border border-stone-200 bg-white px-4 py-2">
      {openList.length === 0 && <p className="py-2 text-sm text-stone-400">{emptyText ?? 'Nothing to do yet.'}</p>}
      <ul className="divide-y divide-stone-100">{openList.map(row)}</ul>
      {allowAdd && (
        <div className="flex gap-2 border-t border-stone-100 py-2">
          <input className="min-w-0 flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm" placeholder="Add a to-do…"
            value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <input type="date" aria-label="Due date (optional)" className="w-32 shrink-0 rounded-lg border border-stone-300 px-2 text-sm"
            value={due} onChange={(e) => setDue(e.target.value)} />
          <button className="shrink-0 rounded-lg bg-pine-800 px-3 text-sm font-medium text-white" onClick={add}>Add</button>
        </div>
      )}
      {doneList.length > 0 && (
        <>
          <button className="py-1 text-xs text-stone-500 underline" onClick={() => setShowDone(!showDone)}>
            {showDone ? 'Hide' : 'Show'} done ({doneList.length})
          </button>
          {showDone && <ul className="divide-y divide-stone-100">{doneList.map(row)}</ul>}
        </>
      )}
      {err && <p className="pb-2 text-sm text-berry-600">{err}</p>}
    </div>
  )
}
