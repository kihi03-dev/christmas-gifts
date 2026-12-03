import { useState } from 'react'
import { drawSide, loadTemplates, useAsync } from '../lib/data'
import { insertRow, setSlotGivers, updateRow } from '../lib/mutations'
import { useSeason } from '../lib/season'
import {
  drawSlot, lastGivers, loadDeadlines, saveSeasonBasics, setDeadline, setDraw, setOneOff,
} from '../lib/seasonEdit'
import type { Season } from '../lib/types'
import { Card, ErrorText, inputCls, PersonChips, primaryBtn } from './ui'

const label = 'mb-1 block text-sm font-medium text-stone-600'

/** Shop-by / wrap-by dates and optional budget. */
export function BasicsCard({ season }: { season: Season }) {
  const { reload } = useSeason()
  const [f, setF] = useState({ shop_by: season.shop_by ?? '', wrap_by: season.wrap_by ?? '', budget: season.budget?.toString() ?? '' })
  const [msg, setMsg] = useState<string | null>(null)
  const save = () => saveSeasonBasics(season.id, {
    shop_by: f.shop_by || null, wrap_by: f.wrap_by || null, budget: f.budget ? Number(f.budget) : null,
  }).then(reload).then(() => setMsg('Saved'), (e) => setMsg(e.message))
  return (
    <Card title="📅 Key dates & budget" desc="The Today screen counts down to these and nudges you as they get close.">
      <div className="grid gap-3 sm:grid-cols-3">
        <label><span className={label}>Done shopping by</span><input type="date" className={inputCls} value={f.shop_by} onChange={(e) => setF({ ...f, shop_by: e.target.value })} /></label>
        <label><span className={label}>Everything wrapped by</span><input type="date" className={inputCls} value={f.wrap_by} onChange={(e) => setF({ ...f, wrap_by: e.target.value })} /></label>
        <label><span className={label}>Budget (optional)</span><input type="number" inputMode="decimal" min="0" placeholder="$" className={inputCls} value={f.budget} onChange={(e) => setF({ ...f, budget: e.target.value })} /></label>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button className={primaryBtn} onClick={save}>Save</button>
        {msg && <span className="text-sm text-stone-500">{msg}</span>}
      </div>
    </Card>
  )
}

/** Per-group due dates (e.g. Hill party, teacher gifts before school lets out). */
export function DeadlinesCard({ season }: { season: Season }) {
  const { ref } = useSeason()
  const deadlines = useAsync(() => loadDeadlines(season.id), [season.id])
  const [err, setErr] = useState<string | null>(null)
  if (!ref || !deadlines.data) return null
  const get = (gid: string) => deadlines.data!.find((d) => d.group_id === gid)
  const save = (gid: string, due: string | null, lbl: string | null) =>
    setDeadline(season.id, gid, due, lbl).then(deadlines.reload, (e) => setErr(e.message))

  return (
    <Card title="⏰ Group deadlines" desc="Optional. For groups due before Christmas Day: cousin exchange parties, teacher gifts, ministering visits…">
      <ul className="divide-y divide-stone-100">
        {[...ref.groups.values()].map((g) => {
          const d = get(g.id)
          return (
            <li key={g.id} className="grid grid-cols-[1fr_auto] items-center gap-2 py-2 sm:grid-cols-[10rem_10rem_1fr]">
              <span className="font-medium">{g.name}</span>
              <input type="date" aria-label={`${g.name} due date`} defaultValue={d?.due_date ?? ''}
                className="rounded-lg border border-stone-300 bg-white px-2 py-1.5"
                onChange={(e) => save(g.id, e.target.value || null, d?.label ?? null)} />
              <input placeholder="What's happening? (e.g. Hill family party)" defaultValue={d?.label ?? ''} disabled={!d}
                className="col-span-2 rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-sm disabled:opacity-40 sm:col-span-1"
                onBlur={(e) => d && e.target.value !== (d.label ?? '') && save(g.id, d.due_date, e.target.value)} />
            </li>
          )
        })}
      </ul>
      <ErrorText>{err}</ErrorText>
    </Card>
  )
}

/** Which one-off people get something this year, and from whom. */
export function OneOffsCard({ season }: { season: Season }) {
  const { ref, slots, items, reload } = useSeason()
  const other = ref && [...ref.groups.values()].find((g) => g.name === 'Other')
  const prev = useAsync(async () => (other ? lastGivers(other.id) : new Map<string, string[]>()), [other?.id])
  const [givers, setGivers] = useState<Record<string, string[]>>({})
  const [newName, setNewName] = useState('')
  const [err, setErr] = useState<string | null>(null)
  if (!ref || !other || !prev.data) return null

  const people = [...ref.people.values()]
  const oneOffs = people.filter((p) => p.role === 'One-off' && !p.retired)
  const family = people.filter((p) => (p.role === 'Kid' || p.role === 'Parent') && !p.retired)
  const slotFor = (pid: string) => slots.find((s) => s.group_id === other.id && s.recipient_id === pid)
  const giversFor = (pid: string) => slotFor(pid)?.giver_ids ?? givers[pid] ?? prev.data!.get(pid) ?? []
  const act = (fn: () => Promise<unknown>) => { setErr(null); fn().then(reload, (e: Error) => setErr(e.message)) }

  /** Add someone and tick them for this year. Reuses an existing (or retired) one-off with the same name. */
  function addNew() {
    const n = newName.trim()
    if (!n) return
    const existing = people.find((p) => p.name.toLowerCase() === n.toLowerCase())
    if (existing && existing.role !== 'One-off') {
      setErr(`${existing.name} is already in your people list as ${existing.role}${existing.retired ? ' (retired)' : ''}. ` +
        'To list them here, change their role to One-off in Setup → People & cousins.')
      return
    }
    act(async () => {
      if (existing?.retired) await updateRow('people', existing.id, { retired: false })
      const id = existing?.id ?? await insertRow('people', { name: n, role: 'One-off', sort: 9000 })
      await setOneOff(season.id, other!.id, id, true, prev.data!.get(id) ?? [], slots, items)
      setNewName('')
    })
  }

  return (
    <Card title="🙋 One-offs this year" desc="Tick who gets something this year. Each becomes a slot in the Other group.">
      <ul className="divide-y divide-stone-100">
        {oneOffs.map((p) => {
          const slot = slotFor(p.id)
          return (
            <li key={p.id} className="py-2">
              <label className="flex items-center gap-3">
                <input type="checkbox" className="h-5 w-5" checked={!!slot}
                  onChange={(e) => act(() => setOneOff(season.id, other.id, p.id, e.target.checked, giversFor(p.id), slots, items))} />
                <span className="font-medium">{p.name}</span>
              </label>
              {slot && (
                <div className="ml-8 mt-2">
                  <span className="mb-1 block text-xs text-stone-500">From</span>
                  <PersonChips people={family} value={giversFor(p.id)} onChange={(v) => {
                    setGivers({ ...givers, [p.id]: v })
                    act(() => setSlotGivers(slot.id, v))
                  }} />
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <div className="mt-3 flex gap-2">
        <input className={inputCls} placeholder="Someone new (teacher, neighbor…)" value={newName} onChange={(e) => setNewName(e.target.value)} />
        <button className={primaryBtn} onClick={addNew}>Add</button>
      </div>
      <ErrorText>{err}</ErrorText>
    </Card>
  )
}

/** Who each kid drew for the cousin exchanges. */
export function DrawsCard({ season }: { season: Season }) {
  const { ref, slots, items, reload } = useSeason()
  const templates = useAsync(loadTemplates, [])
  const [err, setErr] = useState<string | null>(null)
  if (!ref || !templates.data) return null

  // Grouped by family (Thatcher, then Hill), kids in their usual order within each.
  const sideOrder = { Thatcher: 0, Hill: 1 }
  const sideOf = (t: { group_id: string }) => drawSide(ref.groups.get(t.group_id)?.name ?? '')
  const kidSort = (t: { giver_ids: string[] }) => ref.people.get(t.giver_ids[0])?.sort ?? 999
  const drawTemplates = templates.data
    .filter((t) => t.active && !t.recipient_id && sideOf(t))
    .sort((a, b) => sideOrder[sideOf(a)!] - sideOrder[sideOf(b)!] || kidSort(a) - kidSort(b))
  if (!drawTemplates.length) return null
  const people = [...ref.people.values()].filter((p) => !p.retired)

  return (
    <Card title="🎲 Cousin draws" desc="Pick who each kid drew. You can come back and fill these in whenever the draw happens.">
      <ul className="divide-y divide-stone-100">
        {drawTemplates.map((t) => {
          const side = drawSide(ref.groups.get(t.group_id)!.name)!
          const kid = t.giver_ids[0]
          const current = drawSlot(t, slots)?.recipient_id ?? ''
          const cousins = people.filter((p) => p.role === `${side} Cousin`)
          return (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span><span className="font-medium">{ref.people.get(kid)?.name}</span> <span className="text-stone-500">drew ({side})</span></span>
              <select className="min-w-48 rounded-lg border border-stone-300 bg-white px-2 py-1.5" value={current}
                onChange={(e) => { setErr(null); setDraw(season.id, t, e.target.value || null, ref, slots, items).then(reload, (er) => setErr(er.message)) }}>
                <option value="">Not drawn yet</option>
                {cousins.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </li>
          )
        })}
      </ul>
      <ErrorText>{err}</ErrorText>
    </Card>
  )
}
