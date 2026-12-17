import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ItemSheet, { fmtDate, STAGES } from '../components/ItemSheet'
import Page from '../components/Page'
import TodoList from '../components/TodoList'
import { setItemStatus, setSlotDone, setSlotReady } from '../lib/mutations'
import { photoUrl } from '../lib/photos'
import { itemsFor, useSeason } from '../lib/season'
import { allInHand, ITEM_STATUS, SLOT_STATUS, slotStatus } from '../lib/status'
import type { Item, ItemStatus } from '../lib/types'

type Editing = { item: Item | null; stage?: ItemStatus; askHidden?: boolean }

export default function SlotDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { ref, slots, items, todos, reload, loading, active } = useSeason()
  const [editing, setEditing] = useState<Editing | null>(null)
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

  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    try { await fn(); await reload() } catch (e) { alert((e as Error).message) } finally { setBusy(false) }
  }

  /** One-tap step; steps that end with the gift in hand then ask where it's hidden. */
  const quick = (item: Item, next: ItemStatus, route?: 'store' | 'online' | null) => act(async () => {
    await setItemStatus(item.id, next, route === undefined ? {} : { purchase_route: route })
    if ((next === 'bought' || next === 'arrived') && !item.hidden_location)
      setEditing({ item: { ...item, status: next }, askHidden: true })
  })

  const toggleReady = () => act(() => setSlotReady(slot.id, !slot.ready))
  function toggleDone() {
    if (!slot!.done && !allWrapped &&
      !confirm(chosen.length ? 'Not everything is wrapped yet. Mark this slot done anyway?' : 'Nothing is chosen yet. Mark this slot done anyway?')) return
    act(() => setSlotDone(slot!.id, !slot!.done))
  }

  return (
    <Page title={`${recipient} · ${slot.slot_name}`}
      actions={<button onClick={() => navigate(-1)} className="text-sm text-stone-500 underline">Back</button>}>
      <p className="-mt-3 mb-4 text-sm text-stone-500">
        {group}{givers && ` · from ${givers}`} · {active?.year} ·{' '}
        <span className={SLOT_STATUS[status].cls}>{SLOT_STATUS[status].icon} {SLOT_STATUS[status].label}</span>
      </p>

      {/* Add a gift straight at any stage */}
      <div className="mb-6">
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-stone-500">Add</p>
        <div className="grid grid-cols-6 gap-1 md:max-w-xl">
          {STAGES.map((s) => (
            <button key={s} onClick={() => setEditing({ item: null, stage: s })}
              className="flex flex-col items-center rounded-lg border border-dashed border-pine-600 bg-white px-0.5 py-1.5 text-[11px] leading-tight text-pine-800 active:bg-pine-50">
              <span className="text-lg leading-none">{ITEM_STATUS[s].icon}</span>{ITEM_STATUS[s].label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-6">
          <section>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Chosen ({chosen.length})</h2>
            {chosen.length === 0
              ? <p className="rounded-xl border border-dashed border-stone-300 p-4 text-sm text-stone-500">Nothing chosen yet.</p>
              : <ul className="space-y-2">{chosen.map((i) => <ItemTile key={i.id} item={i} busy={busy} onOpen={() => setEditing({ item: i })} quick={quick} onStage={(s) => setEditing({ item: i, stage: s })} />)}</ul>}
          </section>
          <section>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Ideas ({ideas.length})</h2>
            {ideas.length === 0
              ? <p className="text-sm text-stone-400">Tap 💡 Idea above to add one.</p>
              : <ul className="space-y-2">{ideas.map((i) => <ItemTile key={i.id} item={i} busy={busy} onOpen={() => setEditing({ item: i })} quick={quick} onStage={(s) => setEditing({ item: i, stage: s })} />)}</ul>}
          </section>
        </div>

        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">To do</h2>
          <TodoList todos={todos.filter((t) => t.slot_id === slot.id)} slotId={slot.id} />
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
        <ItemSheet item={editing.item} slot={slot} initialStage={editing.stage} askHiddenFirst={editing.askHidden}
          onClose={() => setEditing(null)} />
      )}
    </Page>
  )
}

function ItemTile({ item, busy, onOpen, quick, onStage }: {
  item: Item; busy: boolean; onOpen: () => void
  quick: (i: Item, next: ItemStatus, route?: 'store' | 'online' | null) => void
  onStage: (s: ItemStatus) => void
}) {
  const { ref } = useSeason()
  const s = ITEM_STATUS[item.status]
  const [thumb, setThumb] = useState<string | null>(null)
  const [menu, setMenu] = useState(false)
  useEffect(() => { if (item.photo_path) photoUrl(item.photo_path).then(setThumb) }, [item.photo_path])
  const stores = item.store_ids.map((id) => ref?.stores.get(id)?.name).join(', ')
  const others = item.slot_ids.length - 1
  const step = 'shrink-0 rounded-lg border border-pine-600 bg-white px-2.5 py-1.5 text-xs font-medium text-pine-800 active:bg-pine-50 disabled:opacity-50'

  return (
    <li className="rounded-xl border border-stone-200 bg-white">
      <div className="flex items-center gap-3 p-3">
        <button onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          {thumb
            ? <img src={thumb} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" />
            : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-xl">{s.icon}</span>}
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{item.title}{item.quantity > 1 && <span className="text-stone-400"> ×{item.quantity}</span>}</span>
            <span className="block truncate text-xs text-stone-500">
              {[
                item.status !== 'idea' && `${s.icon} ${s.label}`,
                item.status === 'ordered' && item.expected_arrival && `due ${fmtDate(item.expected_arrival)}`,
                stores, item.price != null && `$${item.price}`,
                item.hidden_location && `🤫 ${item.hidden_location}`,
                others > 0 && `👨‍👩‍👧‍👦 +${others}`,
                item.carried_from_year && `↩ ${item.carried_from_year}`,
                item.link && '🔗', item.notes && '📝',
              ].filter(Boolean).join(' · ')}
            </span>
          </span>
        </button>
        {/* Next step, one tap */}
        {item.status === 'idea' && <button disabled={busy} className={step} onClick={() => onStage('chosen')}>🎯 Choose</button>}
        {item.status === 'chosen' && <button disabled={busy} className={step} onClick={() => setMenu(!menu)}>🛍️ Bought ▾</button>}
        {item.status === 'ordered' && <button disabled={busy} className={step} onClick={() => quick(item, 'arrived')}>📬 Arrived</button>}
        {(item.status === 'bought' || item.status === 'arrived') && <button disabled={busy} className={step} onClick={() => quick(item, 'wrapped')}>🎁 Wrapped</button>}
      </div>
      {menu && (
        <div className="grid grid-cols-3 gap-1 border-t border-stone-100 p-2">
          <button className={step} onClick={() => { setMenu(false); quick(item, 'bought', 'store') }}>🛍️ In store</button>
          <button className={step} onClick={() => { setMenu(false); onStage('ordered') }}>📦 Ordered online</button>
          <button className={step} onClick={() => { setMenu(false); quick(item, 'bought', null) }}>🛠️ Made it</button>
        </div>
      )}
    </li>
  )
}
