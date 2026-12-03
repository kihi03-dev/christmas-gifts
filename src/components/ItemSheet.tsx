import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  addHidingSpot, addStore, createIdea, deleteItem, setItemSlots, setItemStatus, setItemStores, updateItem, type ItemFields,
} from '../lib/mutations'
import { photoUrl, removePhoto, uploadPhoto } from '../lib/photos'
import { useSeason } from '../lib/season'
import { ITEM_STATUS } from '../lib/status'
import type { Item, ItemStatus, Slot } from '../lib/types'
import Sheet from './Sheet'
import { PersonChips } from './ui'

const input = 'w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-pine-600'
const btn = 'rounded-lg px-4 py-2.5 font-medium disabled:opacity-50'
const primary = `${btn} bg-pine-800 text-white`
const secondary = `${btn} border border-stone-300 bg-white`

/** slot = the slot it was opened from; null for the Ideas inbox (unassigned ideas). */
type Props = { item: Item | null; slot: Slot | null; onClose: () => void; readOnly?: boolean; askHiddenFirst?: boolean }

/** Add / edit one gift item and move it through Idea → Chosen → Bought|Ordered → Arrived → Wrapped. */
export default function ItemSheet({ item, slot, onClose, readOnly, askHiddenFirst }: Props) {
  const { ref, slots, active, reload } = useSeason()
  const isNew = !item
  const [f, setF] = useState({
    title: item?.title ?? '', link: item?.link ?? '', notes: item?.notes ?? '',
    price: item?.price?.toString() ?? '', quantity: item?.quantity?.toString() ?? '1',
    expected_arrival: item?.expected_arrival ?? '', hidden_location: item?.hidden_location ?? '',
  })
  const [storeIds, setStoreIds] = useState<string[]>(item?.store_ids ?? [])
  const [slotIds, setSlotIds] = useState<string[]>(item?.slot_ids ?? (slot ? [slot.id] : []))
  const [maybe, setMaybe] = useState<string[]>(item?.maybe_for ?? [])
  const [photo, setPhoto] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [panel, setPanel] = useState<'choose' | 'order' | null>(null)
  const [askHidden, setAskHidden] = useState(!!askHiddenFirst)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (photo) { const u = URL.createObjectURL(photo); setPhotoPreview(u); return () => URL.revokeObjectURL(u) }
    if (item?.photo_path) photoUrl(item.photo_path).then(setPhotoPreview)
  }, [photo, item?.photo_path])

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const status: ItemStatus = item?.status ?? 'idea'

  function fields(): ItemFields {
    return {
      title: f.title.trim(), link: f.link.trim() || null, notes: f.notes.trim() || null,
      price: f.price ? Number(f.price) : null, quantity: Math.max(1, Number(f.quantity) || 1),
      expected_arrival: f.expected_arrival || null, hidden_location: f.hidden_location.trim() || null,
      // Only sent when changed, so saving still works before the maybe_for column exists.
      ...(sameIds(maybe, item?.maybe_for ?? []) ? {} : { maybe_for: maybe }),
    }
  }

  async function run(fn: () => Promise<void>, close = false) {
    if (!f.title.trim()) { setErr('Give it a title first'); return }
    setBusy(true); setErr(null)
    try { await fn(); await reload(); if (close) onClose() }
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
    const sameSlots = item && slotIds.length === item.slot_ids.length && slotIds.every((s) => item.slot_ids.includes(s))
    if (!sameSlots) await setItemSlots(id, slotIds)
  }

  const save = () => run(async () => {
    const id = item?.id ?? await createIdea(active!.id, slotIds, { title: f.title.trim() })
    await saveCommon(id)
  }, true)

  const advance = (next: ItemStatus, extra: ItemFields = {}, thenAskHidden = false) => run(async () => {
    await saveCommon(item!.id)
    await setItemStatus(item!.id, next, extra)
    setPanel(null)
    if (thenAskHidden && !f.hidden_location.trim()) setAskHidden(true)
    else onClose()
  })

  const remove = () => {
    if (!item || !confirm(`Delete "${item.title}"?`)) return
    setBusy(true)
    deleteItem(item).then(reload).then(onClose, (e) => { setErr(e.message); setBusy(false) })
  }

  const title = isNew
    ? (slot ? `New idea · ${ref?.people.get(slot.recipient_id)?.name} · ${slot.slot_name}` : 'New idea')
    : item.title

  return (
    <Sheet title={title} onClose={onClose}>
      <fieldset disabled={busy || readOnly} className="space-y-4">
        {!isNew && (
          <div className="flex items-center justify-between gap-2">
            <span className={`rounded-full border px-2.5 py-1 text-sm ${ITEM_STATUS[status].cls}`}>
              {ITEM_STATUS[status].icon} {ITEM_STATUS[status].label}
              {status === 'ordered' && item.expected_arrival && ` · due ${fmtDate(item.expected_arrival)}`}
            </span>
            {!readOnly && <StatusOverride status={status} onPick={(s) => advance(s)} />}
          </div>
        )}

        {/* Next-step actions */}
        {!isNew && !readOnly && !askHidden && (
          <div className="grid gap-2">
            {status === 'idea' && panel !== 'choose' && (slotIds.length
              ? <button className={primary} onClick={() => setPanel('choose')}>🎯 Choose this gift</button>
              : <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">💡 In your Ideas inbox. Assign it to a slot below to choose it.</p>)}
            {status === 'chosen' && panel !== 'order' && (
              <div className="grid grid-cols-2 gap-2">
                <button className={primary} onClick={() => advance('bought', { purchase_route: 'store' }, true)}>🛍️ Bought in store</button>
                <button className={primary} onClick={() => setPanel('order')}>📦 Ordered online</button>
              </div>
            )}
            {status === 'ordered' && <button className={primary} onClick={() => advance('arrived', {}, true)}>📬 It arrived</button>}
            {(status === 'bought' || status === 'arrived') && <button className={primary} onClick={() => advance('wrapped')}>🎁 Wrapped</button>}
          </div>
        )}

        {panel === 'choose' && (
          <Panel title="Where will you get it?">
            <StorePicker value={storeIds} onChange={setStoreIds} />
            <PriceQty f={f} set={set} />
            <div className="flex gap-2">
              <button className={primary} onClick={() => advance('chosen')}>Choose</button>
              <button className={secondary} onClick={() => setPanel(null)}>Cancel</button>
            </div>
          </Panel>
        )}
        {panel === 'order' && (
          <Panel title="When should it arrive?">
            <input type="date" className={input} value={f.expected_arrival} onChange={set('expected_arrival')} />
            <p className="text-xs text-stone-500">Optional. The app won't ask "did it arrive?" until this date.</p>
            <div className="flex gap-2">
              <button className={primary} onClick={() => advance('ordered', { purchase_route: 'online' })}>Ordered</button>
              <button className={secondary} onClick={() => setPanel(null)}>Cancel</button>
            </div>
          </Panel>
        )}
        {askHidden && (
          <Panel title="🤫 Where did you hide it?">
            <HidingPicker value={f.hidden_location}
              onPick={(name) => run(async () => { await updateItem(item!.id, { hidden_location: name || null }) }, true)} />
            <button className="text-sm text-stone-500 underline" onClick={onClose}>Skip for now</button>
          </Panel>
        )}

        {/* Details */}
        <Field label="Gift"><input className={input} value={f.title} onChange={set('title')} placeholder="What is it?" autoFocus={isNew} /></Field>
        <Field label="Link" group>
          <div className="flex gap-2">
            <input className={input} type="url" inputMode="url" value={f.link} onChange={set('link')} placeholder="https://…" />
            {f.link && <a href={f.link} target="_blank" rel="noreferrer" className={`${secondary} shrink-0`}>Open</a>}
          </div>
        </Field>
        <Field label="Photo" group>
          {photoPreview && <img src={photoPreview} alt="" className="mb-2 max-h-56 rounded-lg object-contain" />}
          {!readOnly && (
            <div className="flex flex-wrap gap-2">
              {/* capture="environment" opens the back camera directly on phones; computers fall back to a file picker. */}
              <label className={`${secondary} inline-block cursor-pointer`}>
                📷 Take photo
                <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
              </label>
              <label className={`${secondary} inline-block cursor-pointer`}>
                🖼️ {photoPreview ? 'Replace from gallery' : 'Choose from gallery'}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
              </label>
            </div>
          )}
          {photo && <p className="mt-1 text-xs text-amber-700">New photo picked. Tap {isNew ? 'Add idea' : 'Save changes'} below to keep it.</p>}
        </Field>
        <Field label="Notes"><textarea className={input} rows={2} value={f.notes} onChange={set('notes')} /></Field>

        {status !== 'idea' && (
          <>
            <Field label="Stores" group><StorePicker value={storeIds} onChange={setStoreIds} /></Field>
            <PriceQty f={f} set={set} />
          </>
        )}
        {status === 'ordered' && <Field label="Expected arrival"><input type="date" className={input} value={f.expected_arrival} onChange={set('expected_arrival')} /></Field>}
        {['bought', 'arrived', 'wrapped'].includes(status) && !askHidden && (
          <Field label="Where it's hidden" group><HidingPicker value={f.hidden_location} onPick={(name) => setF({ ...f, hidden_location: name })} /></Field>
        )}

        {status === 'idea' && (
          <Field group label="Maybe for">
            <MaybeFor value={maybe} onChange={setMaybe} />
          </Field>
        )}

        <Field group label={slotIds.length > 1 ? `For ${slotIds.length} slots (shared)` : 'For'}>
          <SlotPicker slots={slots} value={slotIds} onChange={setSlotIds} allowEmpty={status === 'idea'} />
          {!isNew && status === 'idea' && item.slot_ids.length > 0 && !readOnly && (
            <button type="button" className="mt-2 text-sm text-stone-500 underline"
              onClick={() => run(async () => { await updateItem(item.id, fields()); await setItemSlots(item.id, []) }, true)}>
              Not sure yet: send back to the Ideas inbox
            </button>
          )}
        </Field>

        {err && <p className="text-sm text-berry-600">{err}</p>}
        {!readOnly && (
          <div className="flex items-center justify-between gap-2 pt-2">
            <button className={primary} onClick={save}>{isNew ? 'Add idea' : 'Save changes'}</button>
            {!isNew && <button className="text-sm text-berry-600 underline" onClick={remove}>Delete</button>}
          </div>
        )}
      </fieldset>
    </Sheet>
  )
}

// ------------------------------------------------------------------ helpers

const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))

export const fmtDate = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

/** Label + control. Use group for multi-control fields (chips, pickers) so a stray tap doesn't toggle the first chip. */
function Field({ label, children, group }: { label: string; children: ReactNode; group?: boolean }) {
  const Tag = group ? 'div' : 'label'
  return <Tag className="block"><span className="mb-1 block text-sm font-medium text-stone-600">{label}</span>{children}</Tag>
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <div className="space-y-3 rounded-xl border-2 border-pine-600 bg-white p-4"><h3 className="font-semibold">{title}</h3>{children}</div>
}

function PriceQty({ f, set }: { f: { price: string; quantity: string }; set: (k: 'price' | 'quantity') => (e: { target: { value: string } }) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Field label="Price, total (optional)">
        <input className={input} type="number" inputMode="decimal" min="0" step="0.01" value={f.price} onChange={set('price')} placeholder="$" />
      </Field>
      <Field label="Quantity"><input className={input} type="number" inputMode="numeric" min="1" value={f.quantity} onChange={set('quantity')} /></Field>
    </div>
  )
}

function StatusOverride({ status, onPick }: { status: ItemStatus; onPick: (s: ItemStatus) => void }) {
  return (
    <select aria-label="Change status" value={status} onChange={(e) => onPick(e.target.value as ItemStatus)}
      className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-sm text-stone-600">
      {(Object.keys(ITEM_STATUS) as ItemStatus[]).map((s) => <option key={s} value={s}>Set to {ITEM_STATUS[s].label}</option>)}
    </select>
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
