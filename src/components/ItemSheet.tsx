import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  addHidingSpot, addStore, createIdea, deleteItem, setItemSlots, setItemStatus, setItemStores, updateItem, type ItemFields,
} from '../lib/mutations'
import { photoUrl, removePhoto, uploadPhoto } from '../lib/photos'
import { useSeason } from '../lib/season'
import { ITEM_STATUS } from '../lib/status'
import { addTodo } from '../lib/todos'
import type { Item, ItemStatus, PurchaseRoute, Slot } from '../lib/types'
import Sheet from './Sheet'
import { PersonChips } from './ui'

const input = 'w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-pine-600'
const btn = 'rounded-lg px-4 py-2.5 font-medium disabled:opacity-50'
const primary = `${btn} bg-pine-800 text-white`
const secondary = `${btn} border border-stone-300 bg-white`

export const STAGES: ItemStatus[] = ['idea', 'chosen', 'bought', 'ordered', 'arrived', 'wrapped']
const SHORT: Record<ItemStatus, string> = { idea: 'Idea', chosen: 'Chosen', bought: 'Bought', ordered: 'Ordered', arrived: 'Arrived', wrapped: 'Wrapped' }
const needsHiding = (s: ItemStatus) => s === 'bought' || s === 'arrived' || s === 'wrapped'

type Props = {
  item: Item | null
  /** The slot it was opened from; null for the Ideas inbox (unassigned ideas). */
  slot: Slot | null
  onClose: () => void
  readOnly?: boolean
  /** Only ask "where did you hide it?" (after a one-tap Bought / Arrived). */
  askHiddenFirst?: boolean
  /** Stage to start on (new gifts from the slot's stage row, or one-tap Choose / Ordered). */
  initialStage?: ItemStatus
}

/**
 * Add / edit one gift. Tap any stage in the row, answer only what that stage needs, and
 * one "Save as …" saves and closes. Link, photo, notes, to-do and more sit behind ＋ chips.
 */
export default function ItemSheet({ item, slot, onClose, readOnly, askHiddenFirst, initialStage }: Props) {
  const { ref, slots, active, reload } = useSeason()
  const isNew = !item
  const [f, setF] = useState({
    title: item?.title ?? '', link: item?.link ?? '', notes: item?.notes ?? '',
    price: item?.price?.toString() ?? '', quantity: item?.quantity?.toString() ?? '1',
    expected_arrival: item?.expected_arrival ?? '', hidden_location: item?.hidden_location ?? '',
  })
  const [stage, setStage] = useState<ItemStatus>(initialStage ?? item?.status ?? 'idea')
  const [storeIds, setStoreIds] = useState<string[]>(item?.store_ids ?? [])
  const [slotIds, setSlotIds] = useState<string[]>(item?.slot_ids ?? (slot ? [slot.id] : []))
  const [maybe, setMaybe] = useState<string[]>(item?.maybe_for ?? [])
  const [photo, setPhoto] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [todo, setTodo] = useState({ title: '', due: '' })
  const [open, setOpen] = useState<Set<Section>>(new Set())
  const toggle = (k: Section, on = !open.has(k)) => setOpen((o) => { const n = new Set(o); if (on) n.add(k); else n.delete(k); return n })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (photo) { const u = URL.createObjectURL(photo); setPhotoPreview(u); return () => URL.revokeObjectURL(u) }
    if (item?.photo_path) photoUrl(item.photo_path).then(setPhotoPreview)
  }, [photo, item?.photo_path])

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const was: ItemStatus = item?.status ?? 'idea'

  function fields(): ItemFields {
    return {
      title: f.title.trim(), link: f.link.trim() || null, notes: f.notes.trim() || null,
      price: f.price ? Number(f.price) : null, quantity: Math.max(1, Number(f.quantity) || 1),
      expected_arrival: f.expected_arrival || null, hidden_location: f.hidden_location.trim() || null,
      // Only sent when changed, so saving still works before the maybe_for column exists.
      ...(sameIds(maybe, item?.maybe_for ?? []) ? {} : { maybe_for: maybe }),
    }
  }

  async function run(fn: () => Promise<void>) {
    if (!f.title.trim()) { setErr('Give it a name first'); return }
    setBusy(true); setErr(null)
    try { await fn(); await reload(); onClose() }
    catch (e) { setErr((e as Error).message) }
    finally { setBusy(false) }
  }

  async function saveCommon(id: string) {
    let photo_path: string | undefined
    if (photo) {
      photo_path = await uploadPhoto(id, photo)
      if (item?.photo_path) await removePhoto(item.photo_path).catch(() => {})
    }
    await updateItem(id, { ...fields(), ...(photo_path ? { photo_path } : {}) })
    await setItemStores(id, storeIds)
    const sameSlots = item && sameIds(slotIds, item.slot_ids)
    if (!sameSlots) await setItemSlots(id, slotIds)
  }

  const route = (): PurchaseRoute | null =>
    stage === 'ordered' ? 'online' : stage === 'bought' ? (item?.status === 'bought' ? item.purchase_route ?? 'store' : 'store') : stage === 'idea' || stage === 'chosen' ? null : item?.purchase_route ?? null

  function save() {
    if (stage !== 'idea' && !slotIds.length) {
      setErr('Pick whose gift this is first (＋ For).'); toggle('for', true); return
    }
    run(async () => {
      const id = item?.id ?? await createIdea(active!.id, slotIds, { title: f.title.trim() })
      await saveCommon(id)
      if (stage !== was || route() !== (item?.purchase_route ?? null)) await setItemStatus(id, stage, { purchase_route: route() })
      if (todo.title.trim() && slotIds.length)
        await addTodo({ season_id: active!.id, title: todo.title, slot_id: slotIds[0], item_id: id, due_date: todo.due || null })
    })
  }

  const remove = () => {
    if (!item || !confirm(`Delete "${item.title}"?`)) return
    setBusy(true)
    deleteItem(item).then(reload).then(onClose, (e) => { setErr(e.message); setBusy(false) })
  }

  // Quick question mode: just "where did you hide it?"
  if (askHiddenFirst && item) {
    return (
      <Sheet title={`🤫 Where did you hide the ${item.title}?`} onClose={onClose}>
        <HidingPicker value={f.hidden_location}
          onPick={(name) => run(async () => { await updateItem(item.id, { hidden_location: name || null }) })} />
        <button className="mt-4 text-sm text-stone-500 underline" onClick={onClose}>Skip for now</button>
        {err && <p className="mt-2 text-sm text-berry-600">{err}</p>}
      </Sheet>
    )
  }

  const forLabel = slot ? `${ref?.people.get(slot.recipient_id)?.name} · ${slot.slot_name}` : null
  const title = isNew ? (forLabel ? `New · ${forLabel}` : 'New idea') : item.title
  const changed = isNew || stage !== was
  const unassigned = slotIds.length === 0
  const slotName = (id: string) => { const x = slots.find((y) => y.id === id); return x ? `${ref?.people.get(x.recipient_id)?.name} · ${x.slot_name}` : '' }

  function pickStage(s: ItemStatus) {
    setStage(s)
    if (needsHiding(s) && !f.hidden_location) toggle('hiding', true) // just got it: where did it go?
  }

  // The ＋ chips. "value" is a short preview shown on the chip when the section is closed.
  const chips: { key: Section; label: string; value?: string | false; show: boolean }[] = [
    { key: 'store', label: 'Store', value: storeIds.map((id) => ref?.stores.get(id)?.name).filter(Boolean).join(', '), show: stage !== 'idea' },
    { key: 'price', label: 'Price', value: f.price && `$${f.price}${Number(f.quantity) > 1 ? ` ×${f.quantity}` : ''}`, show: true },
    { key: 'hiding', label: 'Hiding Spot', value: f.hidden_location && `🤫 ${f.hidden_location}`, show: needsHiding(stage) },
    { key: 'link', label: 'Link', value: f.link && '🔗 Link', show: true },
    { key: 'photo', label: 'Photo', value: !!(photoPreview || photo) && '📷 Photo', show: true },
    { key: 'notes', label: 'Notes', value: f.notes && '📝 Notes', show: true },
    { key: 'todo', label: 'To-do', value: todo.title && '☑️ To-do', show: !unassigned },
    { key: 'for', label: 'For', value: unassigned ? (maybe.length ? `Maybe ${maybe.map((p) => ref?.people.get(p)?.name).join(', ')}` : '')
      : slotIds.length > 1 ? `👨‍👩‍👧‍👦 Shared ×${slotIds.length}` : isNew && slot ? '' : slotName(slotIds[0]), show: true },
  ]
  const shown = chips.filter((c) => c.show)

  // One opened section, with its name as the toggle to close it again.
  const section = (k: Section, body: ReactNode) => open.has(k) && shown.some((c) => c.key === k) && (
    <div key={k} className="rounded-xl border border-stone-200 bg-white p-3">
      <button type="button" className="mb-2 flex w-full items-center justify-between text-sm font-medium text-stone-600" onClick={() => toggle(k, false)}>
        {chips.find((c) => c.key === k)!.label}<span className="text-stone-400">▴</span>
      </button>
      {body}
    </div>
  )

  return (
    <Sheet title={title} onClose={onClose}>
      <fieldset disabled={busy || readOnly} className="space-y-4">
        <input className={`${input} text-lg font-medium`} value={f.title} onChange={set('title')} placeholder="What is it?" autoFocus={isNew} />

        {/* Stage row */}
        <div className="grid grid-cols-6 gap-1" role="radiogroup" aria-label="Where's it at?">
          {STAGES.map((s) => (
            <button key={s} type="button" role="radio" aria-checked={stage === s} onClick={() => pickStage(s)}
              className={`flex min-w-0 flex-col items-center rounded-lg border px-0.5 py-1.5 text-[11px] leading-tight ${
                stage === s ? 'border-pine-800 bg-pine-800 text-white' : s === was && !isNew ? 'border-pine-600 bg-pine-50 text-pine-800' : 'border-stone-200 bg-white text-stone-600'}`}>
              <span className="text-lg leading-none">{ITEM_STATUS[s].icon}</span>{SHORT[s]}
            </button>
          ))}
        </div>

        {/* Ordered: the arrival date drives the "did it arrive?" check-ins, so it's always shown. */}
        {stage === 'ordered' && (
          <Field label="Arrives (optional)">
            <input type="date" className={input} value={f.expected_arrival} onChange={set('expected_arrival')} />
          </Field>
        )}

        {/* ＋ chips: tap to open a section, tap again (or its name) to close it */}
        {!readOnly && (
          <div className="flex flex-wrap gap-2">
            {shown.map((c) => {
              const on = open.has(c.key)
              return (
                <button key={c.key} type="button" onClick={() => toggle(c.key)}
                  className={`max-w-full truncate rounded-full border px-3 py-1.5 text-sm ${
                    on ? 'border-pine-800 bg-pine-800 text-white' : c.value ? 'border-pine-600 bg-pine-50 text-pine-800' : 'border-dashed border-stone-300 bg-white text-stone-600'}`}>
                  {c.value && !on ? c.value : `${on ? '−' : '＋'} ${c.label}`}
                </button>
              )
            })}
          </div>
        )}

        {section('store', <StorePicker value={storeIds} onChange={setStoreIds} />)}
        {section('price', <PriceQty f={f} set={set} />)}
        {section('hiding', <HidingPicker value={f.hidden_location} onPick={(name) => setF({ ...f, hidden_location: name })} />)}
        {section('link', (
          <div className="flex gap-2">
            <input className={input} type="url" inputMode="url" value={f.link} onChange={set('link')} placeholder="https://…" autoFocus={!f.link} />
            {f.link && <a href={f.link} target="_blank" rel="noreferrer" className={`${secondary} shrink-0`}>Open</a>}
          </div>
        ))}
        {section('photo', (
          <>
            {photoPreview && <img src={photoPreview} alt="" className="mb-2 max-h-48 rounded-lg object-contain" />}
            <div className="flex flex-wrap gap-2">
              {/* capture="environment" opens the back camera directly on phones; computers fall back to a file picker. */}
              <label className={`${secondary} inline-block cursor-pointer`}>
                📷 Take photo
                <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
              </label>
              <label className={`${secondary} inline-block cursor-pointer`}>
                🖼️ Gallery
                <input type="file" accept="image/*" className="hidden" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
              </label>
            </div>
            {photo && <p className="mt-1 text-xs text-amber-700">New photo picked. It’s kept when you save.</p>}
          </>
        ))}
        {section('notes', <textarea className={input} rows={3} value={f.notes} onChange={set('notes')} autoFocus={!f.notes} />)}
        {section('todo', (
          <>
            <input className={input} placeholder="e.g. Ask Carlie for help" value={todo.title} onChange={(e) => setTodo({ ...todo, title: e.target.value })} autoFocus />
            <label className="mt-2 flex items-center gap-2 text-sm text-stone-600">
              Due (optional)
              <input type="date" className="rounded-lg border border-stone-300 bg-white px-2 py-1" value={todo.due} onChange={(e) => setTodo({ ...todo, due: e.target.value })} />
            </label>
            <p className="mt-1 text-xs text-stone-500">Added to this slot’s To do list when you save.</p>
          </>
        ))}
        {section('for', (
          <div className="space-y-3">
            <div>
              <p className="mb-1 text-xs text-stone-500">Whose gift is it? Tick several slots to share it.</p>
              <SlotPicker slots={slots} value={slotIds} onChange={setSlotIds} allowEmpty={stage === 'idea'} />
            </div>
            {stage === 'idea' && unassigned && (
              <div><p className="mb-1 text-xs text-stone-500">Maybe for (just a reminder)</p><MaybeFor value={maybe} onChange={setMaybe} /></div>
            )}
            {!isNew && stage === 'idea' && !unassigned && (
              <button type="button" className="text-sm text-stone-500 underline" onClick={() => setSlotIds([])}>
                Not sure yet: send back to the Ideas inbox
              </button>
            )}
          </div>
        ))}

        {err && <p className="text-sm text-berry-600">{err}</p>}

        {!readOnly && (
          <div className="flex gap-2">
            <button className={`${primary} flex-1`} onClick={save}>{changed ? `Save as ${SHORT[stage]}` : 'Save'}</button>
            {!isNew && <button type="button" className={`${btn} border border-berry-600 text-berry-600`} onClick={remove}>Delete</button>}
          </div>
        )}
      </fieldset>
    </Sheet>
  )
}

type Section = 'store' | 'price' | 'hiding' | 'link' | 'photo' | 'notes' | 'todo' | 'for'

// ------------------------------------------------------------------ helpers

const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))

export const fmtDate = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

/** Label + control. Use group for multi-control fields (chips, pickers) so a stray tap doesn't toggle the first chip. */
function Field({ label, children, group }: { label: string; children: ReactNode; group?: boolean }) {
  const Tag = group ? 'div' : 'label'
  return <Tag className="block"><span className="mb-1 block text-sm font-medium text-stone-600">{label}</span>{children}</Tag>
}

function PriceQty({ f, set }: { f: { price: string; quantity: string }; set: (k: 'price' | 'quantity') => (e: { target: { value: string } }) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Field label="Price, total">
        <input className={input} type="number" inputMode="decimal" min="0" step="0.01" value={f.price} onChange={set('price')} placeholder="$" />
      </Field>
      <Field label="Quantity"><input className={input} type="number" inputMode="numeric" min="1" value={f.quantity} onChange={set('quantity')} /></Field>
    </div>
  )
}

/** Tap a standard hiding spot, or add a new one (saved to the list for next time). */
function HidingPicker({ value, onPick }: { value: string; onPick: (name: string) => void }) {
  const { ref, reload } = useSeason()
  const [other, setOther] = useState(false)
  const [text, setText] = useState('')
  const spots = ref?.hidingSpots ?? []
  const names = spots.map((s) => s.name)
  if (value && !names.includes(value)) names.push(value)
  const chip = (on: boolean) =>
    `rounded-full border px-3 py-2 text-sm ${on ? 'border-pine-800 bg-pine-800 text-white' : 'border-stone-300 bg-white'}`

  async function addOther() {
    const name = text.trim()
    if (!name) return
    await addHidingSpot(name).catch(() => {}) // still record it on the item if the list can't be saved
    await reload()
    setOther(false); setText('')
    onPick(name)
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {names.map((n) => <button type="button" key={n} className={chip(n === value)} onClick={() => onPick(n === value ? '' : n)}>{n}</button>)}
        {!other && <button type="button" className={`${chip(false)} border-dashed text-pine-700`} onClick={() => setOther(true)}>+ Somewhere else</button>}
      </div>
      {other && (
        <div className="flex gap-2">
          <input autoFocus className={input} placeholder="e.g. top shelf of master closet" value={text}
            onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addOther() } }} />
          <button type="button" className={primary} onClick={addOther}>Save</button>
        </div>
      )}
    </div>
  )
}

/** Soft "who might this suit" tags for ideas. Kids first; everyone else on request. */
function MaybeFor({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const { ref } = useSeason()
  const [all, setAll] = useState(false)
  const people = [...(ref?.people.values() ?? [])].filter((p) => !p.retired && (all || p.role === 'Kid' || value.includes(p.id)))
  return (
    <div>
      <PersonChips people={people} value={value} onChange={onChange} />
      {!all && <button type="button" className="mt-2 text-sm text-stone-500 underline" onClick={() => setAll(true)}>Show everyone</button>}
    </div>
  )
}

function StorePicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const { ref, reload } = useSeason()
  const [adding, setAdding] = useState('')
  const stores = [...(ref?.stores.values() ?? [])]
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])
  async function add() {
    if (!adding.trim()) return
    const id = await addStore(adding)
    await reload(); onChange([...value, id]); setAdding('')
  }
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {stores.map((s) => (
          <button type="button" key={s.id} onClick={() => toggle(s.id)}
            className={`rounded-full border px-3 py-1.5 text-sm ${value.includes(s.id) ? 'border-pine-800 bg-pine-800 text-white' : 'border-stone-300 bg-white'}`}>
            {s.name}
          </button>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <input className={input} placeholder="Add a store…" value={adding} onChange={(e) => setAdding(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} />
        {adding && <button type="button" className={secondary} onClick={add}>Add</button>}
      </div>
    </div>
  )
}

function SlotPicker({ slots, value, onChange, allowEmpty }: { slots: Slot[]; value: string[]; onChange: (v: string[]) => void; allowEmpty?: boolean }) {
  const { ref } = useSeason()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const label = (s: Slot) => `${ref?.people.get(s.recipient_id)?.name} · ${s.slot_name}`
  const group = (s: Slot) => ref?.groups.get(s.group_id)?.name ?? ''
  const chosen = slots.filter((s) => value.includes(s.id))
  const matches = useMemo(() => slots.filter((s) => `${label(s)} ${group(s)}`.toLowerCase().includes(q.toLowerCase())),
    [slots, q, ref])
  const toggle = (id: string) => {
    const next = value.includes(id) ? value.filter((x) => x !== id) : [...value, id]
    if (next.length || allowEmpty) onChange(next)
  }
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {chosen.map((s) => <span key={s.id} className="rounded-full bg-stone-100 px-3 py-1 text-sm">{label(s)}</span>)}
        {!chosen.length && <span className="text-sm text-stone-500">Not assigned yet</span>}
        <button type="button" className="text-sm text-pine-700 underline" onClick={() => setOpen(!open)}>
          {open ? 'Done' : chosen.length ? 'Move / share…' : 'Assign to a slot…'}
        </button>
      </div>
      {open && (
        <div className="mt-2 rounded-lg border border-stone-200 bg-white">
          <input className="w-full border-b border-stone-200 px-3 py-2 text-sm focus:outline-none" placeholder="Search people or slots…"
            value={q} onChange={(e) => setQ(e.target.value)} />
          <ul className="max-h-56 overflow-y-auto">
            {matches.map((s) => (
              <li key={s.id}>
                <label className="flex items-center gap-3 px-3 py-2 text-sm">
                  <input type="checkbox" checked={value.includes(s.id)} onChange={() => toggle(s.id)} className="h-4 w-4" />
                  <span>{label(s)} <span className="text-stone-400">· {group(s)}</span></span>
                </label>
              </li>
            ))}
          </ul>
          <p className="border-t border-stone-200 px-3 py-2 text-xs text-stone-500">
            Tick several slots for a shared gift. To move it, tick the new slot and untick the old one.
          </p>
        </div>
      )}
    </div>
  )
}
