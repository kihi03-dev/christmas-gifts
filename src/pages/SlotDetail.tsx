import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ItemSheet, { fmtDate } from '../components/ItemSheet'
import Page from '../components/Page'
import { setSlotDone, setSlotReady } from '../lib/mutations'
import { photoUrl } from '../lib/photos'
import { itemsFor, useSeason } from '../lib/season'
import { allInHand, ITEM_STATUS, SLOT_STATUS, slotStatus } from '../lib/status'
import type { Item } from '../lib/types'

export default function SlotDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { ref, slots, items, reload, loading, active } = useSeason()
  const [editing, setEditing] = useState<Item | 'new' | null>(null)
  const [busy, setBusy] = useState(false)

  const slot = slots.find((s) => s.id === id)
  if (loading) return <Page title="…"><p className="text-stone-400">Loading…</p></Page>
  if (!slot || !ref) return <Page title="Not found"><Link to="/gifts" className="underline">Back to gifts</Link></Page>

  const mine = itemsFor(slot.id, items)
  const chosen = mine.filter((i) => i.status !== 'idea')
  const ideas = mine.filter((i) => i.status === 'idea')
  const status = slotStatus(slot, mine)
  const recipient = ref.people.get(slot.recipient_id)?.name
  const givers = slot.giver_ids.map((g) => ref.people.get(g)?.name).join(' & ')
  const group = ref.groups.get(slot.group_id)?.name
  const allWrapped = chosen.length > 0 && chosen.every((i) => i.status === 'wrapped')

  const inHand = allInHand(mine)

  async function toggleReady() {
    setBusy(true)
    try { await setSlotReady(slot!.id, !slot!.ready); await reload() }
    catch (e) { alert((e as Error).message.includes('ready') ? 'Run the latest SQL script (0006) in Supabase first.' : (e as Error).message) }
    finally { setBusy(false) }
  }

  async function toggleDone() {
    if (!slot!.done && !allWrapped &&
      !confirm(chosen.length ? 'Not everything is wrapped yet. Mark this slot done anyway?' : 'Nothing is chosen yet. Mark this slot done anyway?')) return
    setBusy(true)
    await setSlotDone(slot!.id, !slot!.done)
    await reload()
    setBusy(false)
  }

  return (
    <Page title={`${recipient} · ${slot.slot_name}`}
      actions={<button onClick={() => navigate(-1)} className="text-sm text-stone-500 underline">Back</button>}>
      <p className="-mt-3 mb-5 text-sm text-stone-500">
        {group}{givers && ` · from ${givers}`} · {active?.year} ·{' '}
        <span className={SLOT_STATUS[status].cls}>{SLOT_STATUS[status].icon} {SLOT_STATUS[status].label}</span>
      </p>

      <div className="grid gap-6 md:grid-cols-2">
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Chosen ({chosen.length})</h2>
          {chosen.length === 0
            ? <p className="rounded-xl border border-dashed border-stone-300 p-4 text-sm text-stone-500">Nothing chosen yet. Tap an idea and choose it.</p>
            : <ul className="space-y-2">{chosen.map((i) => <ItemTile key={i.id} item={i} onOpen={() => setEditing(i)} />)}</ul>}
        </section>

        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Ideas ({ideas.length})</h2>
          <ul className="space-y-2">
            {ideas.map((i) => <ItemTile key={i.id} item={i} onOpen={() => setEditing(i)} />)}
          </ul>
          <button onClick={() => setEditing('new')}
            className="mt-2 w-full rounded-xl border-2 border-dashed border-pine-600 py-3 font-medium text-pine-700">
            + Add idea
          </button>
        </section>
      </div>

      <div className="mt-8 flex flex-col gap-2 border-t border-stone-200 pt-5 md:flex-row">
        {!slot.done && (
          <button disabled={busy} onClick={toggleReady}
            className={`w-full rounded-xl py-3 font-medium md:w-auto md:px-6 ${slot.ready ? 'border border-stone-300 bg-white' : inHand ? 'bg-pine-800 text-white' : 'border border-pine-800 text-pine-800'}`}>
            {slot.ready ? 'Undo: not ready to wrap' : '🎀 Ready to wrap'}
          </button>
        )}
        <button disabled={busy} onClick={toggleDone}
          className={`w-full rounded-xl py-3 font-medium md:w-auto md:px-6 ${slot.done ? 'border border-stone-300 bg-white' : allWrapped ? 'bg-pine-800 text-white' : 'border border-pine-800 text-pine-800'}`}>
          {slot.done ? 'Undo: mark not done' : '✅ Mark slot done'}
        </button>
      </div>
      {!slot.ready && !slot.done && inHand && !allWrapped && <p className="mt-2 text-sm text-pine-700">Everything chosen is bought. Ready to wrap?</p>}
      {allWrapped && !slot.done && <p className="mt-2 text-sm text-pine-700">Everything here is wrapped. Ready to mark done?</p>}

      {editing && (
        <ItemSheet item={editing === 'new' ? null : editing} slot={slot} onClose={() => setEditing(null)} />
      )}
    </Page>
  )
}

function ItemTile({ item, onOpen }: { item: Item; onOpen: () => void }) {
  const { ref } = useSeason()
  const s = ITEM_STATUS[item.status]
  const [thumb, setThumb] = useState<string | null>(null)
  useEffect(() => { if (item.photo_path) photoUrl(item.photo_path).then(setThumb) }, [item.photo_path])
  const stores = item.store_ids.map((id) => ref?.stores.get(id)?.name).join(', ')
  const others = item.slot_ids.length - 1

  return (
    <li>
      <button onClick={onOpen} className="flex w-full items-center gap-3 rounded-xl border border-stone-200 bg-white p-3 text-left active:bg-stone-50">
        {thumb
          ? <img src={thumb} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
          : <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-xl">{s.icon}</span>}
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{item.title}{item.quantity > 1 && <span className="text-stone-400"> ×{item.quantity}</span>}</span>
          <span className="block truncate text-xs text-stone-500">
            {[
              item.status !== 'idea' && `${s.icon} ${s.label}`,
              item.status === 'ordered' && item.expected_arrival && `due ${fmtDate(item.expected_arrival)}`,
              stores,
              item.price != null && `$${item.price}`,
              item.hidden_location && `🤫 ${item.hidden_location}`,
              others > 0 && `👨‍👩‍👧‍👦 shared with ${others} more`,
              item.carried_from_year && `↩ from ${item.carried_from_year}`,
              item.link && '🔗', item.notes && '📝',
            ].filter(Boolean).join(' · ')}
          </span>
        </span>
        <span className="text-stone-300">›</span>
      </button>
    </li>
  )
}
