import { useState } from 'react'
import { loadChips, addChip, deleteChip, isQuick, presetConfig, saveChips, sameConfig, type Chip, type ViewConfig } from '../lib/views'
import { NO_FILTERS, type Filters, type GroupBy } from '../lib/gifts'
import { useAsync } from '../lib/data'
import { useSeason } from '../lib/season'
import Sheet from './Sheet'

const chipCls = (on: boolean) =>
  `shrink-0 rounded-full border px-3 py-1.5 text-sm ${on ? 'border-pine-800 bg-pine-800 text-white' : 'border-stone-300 bg-white'}`

/** The row of quick chips on the Gifts screen: built-in ones plus views you saved. */
export default function ChipBar({ groupBy, filters, setGroupBy, setFilters }: {
  groupBy: GroupBy; filters: Filters; setGroupBy: (g: GroupBy) => void; setFilters: (f: Filters) => void
}) {
  const { ref } = useSeason()
  const chips = useAsync(loadChips, [])
  const [editing, setEditing] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  if (!ref || !chips.data) return null
  const current: ViewConfig = { groupBy, filters }

  function isOn(c: Chip) {
    if (c.config) return sameConfig(current, c.config)
    const key = c.builtin_key!
    if (isQuick(key)) return filters.quick.includes(key)
    const p = presetConfig(key, ref!)
    return !!p && groupBy === p.groupBy && filters.group.length === 1 && filters.group[0] === p.groupId
  }

  function tap(c: Chip) {
    const on = isOn(c)
    if (c.config) {
      if (on) { setGroupBy('person'); setFilters(NO_FILTERS) } else { setGroupBy(c.config.groupBy); setFilters({ ...NO_FILTERS, ...c.config.filters }) }
      return
    }
    const key = c.builtin_key!
    if (isQuick(key)) {
      setFilters({ ...filters, quick: on ? filters.quick.filter((x) => x !== key) : [...filters.quick, key] })
      return
    }
    const p = presetConfig(key, ref!)
    if (!p) return
    if (on) { setGroupBy('person'); setFilters({ ...filters, group: [] }) }
    else { setGroupBy(p.groupBy); setFilters({ ...filters, group: [p.groupId] }) }
  }

  const all = chips.data
  const visible = all.filter((c) => !c.hidden)
  const isDefault = groupBy === 'person' && sameConfig(current, { groupBy: 'person', filters: NO_FILTERS })
  const alreadySaved = all.some((c) => c.config && sameConfig(current, c.config))

  async function saveCurrent() {
    const name = prompt('Name this chip (e.g. "Target run")')?.trim()
    if (!name) return
    try { await addChip(name, current, all.length); chips.reload() } catch (e) { setErr((e as Error).message) }
  }

  return (
    <>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
        {visible.map((c) => (
          <button key={c.id ?? c.builtin_key} className={chipCls(isOn(c))} onClick={() => tap(c)}>{c.name}</button>
        ))}
        {!isDefault && !alreadySaved && (
          <button className={`${chipCls(false)} border-dashed text-pine-700`} onClick={saveCurrent}>☆ Save as chip</button>
        )}
        <button className={`${chipCls(false)} text-stone-500`} onClick={() => setEditing(true)} aria-label="Edit chips">✎ Edit</button>
      </div>
      {err && <p className="text-sm text-berry-600">{err} (has the saved_views SQL been run?)</p>}
      {editing && <ChipEditor chips={all} onClose={() => setEditing(false)} onSaved={() => { chips.reload(); setEditing(false) }} />}
    </>
  )
}

function ChipEditor({ chips, onClose, onSaved }: { chips: Chip[]; onClose: () => void; onSaved: () => void }) {
  const [list, setList] = useState(chips)
  const [removed, setRemoved] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const update = (i: number, patch: Partial<Chip>) => setList(list.map((c, j) => (j === i ? { ...c, ...patch } : c)))
  const move = (i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= list.length) return
    const next = [...list];[next[i], next[j]] = [next[j], next[i]]; setList(next)
  }

  async function save() {
    setBusy(true); setErr(null)
    try {
      for (const id of removed) await deleteChip(id)
      await saveChips(list)
      onSaved()
    } catch (e) { setErr((e as Error).message); setBusy(false) }
  }

  return (
    <Sheet title="Edit chips" onClose={onClose}>
      <p className="mb-3 text-sm text-stone-500">
        Reorder, rename or hide chips. To make a new one, set up the Gifts screen the way you want and tap ☆ Save as chip.
      </p>
      <ul className="space-y-2">
        {list.map((c, i) => (
          <li key={c.id ?? c.builtin_key} className={`flex items-center gap-2 rounded-lg border border-stone-200 bg-white p-2 ${c.hidden ? 'opacity-50' : ''}`}>
            <div className="flex flex-col">
              <button aria-label="Move up" className="px-1 text-stone-400 disabled:opacity-20" disabled={i === 0} onClick={() => move(i, -1)}>▲</button>
              <button aria-label="Move down" className="px-1 text-stone-400 disabled:opacity-20" disabled={i === list.length - 1} onClick={() => move(i, 1)}>▼</button>
            </div>
            <input value={c.name} onChange={(e) => update(i, { name: e.target.value })}
              className="min-w-0 flex-1 rounded-md border border-stone-200 px-2 py-1.5" />
            {c.builtin_key
              ? <button className="w-16 text-sm text-stone-600 underline" onClick={() => update(i, { hidden: !c.hidden })}>{c.hidden ? 'Show' : 'Hide'}</button>
              : <button className="w-16 text-sm text-berry-600 underline" onClick={() => { setRemoved([...removed, c.id!]); setList(list.filter((_, j) => j !== i)) }}>Delete</button>}
          </li>
        ))}
      </ul>
      {err && <p className="mt-3 text-sm text-berry-600">{err}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button className="rounded-lg border border-stone-300 bg-white px-4 py-2.5" onClick={onClose}>Cancel</button>
        <button disabled={busy} className="rounded-lg bg-pine-800 px-5 py-2.5 font-medium text-white disabled:opacity-50" onClick={save}>Save</button>
      </div>
    </Sheet>
  )
}
