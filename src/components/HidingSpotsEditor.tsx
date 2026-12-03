import { useState } from 'react'
import { addHidingSpot, deleteHidingSpot, renameHidingSpot } from '../lib/mutations'
import { useSeason } from '../lib/season'

/** Setup section: manage the standard "where did you hide it?" places. */
export default function HidingSpotsEditor() {
  const { ref, reload } = useSeason()
  const [name, setName] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const spots = ref?.hidingSpots ?? []

  const act = (fn: () => Promise<unknown>) => fn().then(reload, (e: Error) => setErr(e.message))
  const add = () => { if (name.trim()) act(async () => { await addHidingSpot(name); setName('') }) }

  return (
    <section className="mb-4 rounded-xl border border-stone-200 bg-white p-5">
      <h2 className="font-semibold">🤫 Hiding spots</h2>
      <p className="mt-1 text-sm text-stone-500">Shown as quick picks when you mark a gift bought or arrived.</p>
      <ul className="mt-3 divide-y divide-stone-100">
        {spots.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-2 py-2">
            <span>{s.name}</span>
            <span className="flex shrink-0 gap-3 text-sm">
              <button className="text-stone-500 underline" onClick={() => {
                const next = prompt('Rename hiding spot', s.name)
                if (next && next.trim() && next !== s.name) act(() => renameHidingSpot(s.id, next))
              }}>Rename</button>
              <button className="text-berry-600 underline" onClick={() => {
                if (confirm(`Remove "${s.name}" from the list? Gifts already hidden there keep their note.`)) act(() => deleteHidingSpot(s.id))
              }}>Remove</button>
            </span>
          </li>
        ))}
        {spots.length === 0 && <li className="py-2 text-sm text-stone-400">No spots yet.</li>}
      </ul>
      <div className="mt-3 flex gap-2">
        <input className="w-full rounded-lg border border-stone-300 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-pine-600"
          placeholder="Add a hiding spot…" value={name} onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()} />
        <button className="rounded-lg bg-pine-800 px-4 font-medium text-white" onClick={add}>Add</button>
      </div>
      {err && <p className="mt-2 text-sm text-berry-600">{err}</p>}
    </section>
  )
}
