import { useState } from 'react'
import { Link } from 'react-router-dom'
import ItemSheet, { fmtDate } from '../components/ItemSheet'
import Page from '../components/Page'
import { daysUntil, todayStr } from '../lib/manager'
import { setItemStatus } from '../lib/mutations'
import { useSeason } from '../lib/season'
import type { Item, Slot } from '../lib/types'

/** Everything chosen but not yet bought, by store, with one-tap check-off. Plus online orders on the way. */
export default function Shopping() {
  const { ref, active, slots, items, loading, reload } = useSeason()
  const [open, setOpen] = useState<{ item: Item; slot: Slot; askHidden?: boolean } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  if (loading) return <Page title="Shopping"><p className="text-stone-400">Loading…</p></Page>
  if (!active || !ref) return <Page title="Shopping"><Link to="/setup" className="underline">Start a season first</Link></Page>

  const slotOf = (i: Item) => slots.find((s) => s.id === i.slot_ids[0])!
  const forWhom = (i: Item) => [...new Set(i.slot_ids.map((sid) => {
    const s = slots.find((x) => x.id === sid)
    return s ? ref.people.get(s.recipient_id)?.name : null
  }).filter(Boolean))].join(', ')
  const set = async (i: Item, status: Item['status'], extra = {}) => {
    setBusy(i.id)
    try { await setItemStatus(i.id, status, extra); await reload() } finally { setBusy(null) }
  }

  const toBuy = items.filter((i) => i.status === 'chosen')
  const stores = new Map<string, Item[]>()
  for (const i of toBuy) {
    const keys = i.store_ids.length ? i.store_ids : ['none']
    for (const k of keys) stores.set(k, [...(stores.get(k) ?? []), i])
  }
  const storeList = [...stores.entries()]
    .map(([id, list]) => ({ id, name: id === 'none' ? 'No store picked yet' : ref.stores.get(id)?.name ?? '?', list }))
    .sort((a, b) => (a.id === 'none' ? 1 : b.id === 'none' ? -1 : b.list.length - a.list.length || a.name.localeCompare(b.name)))
  const ordered = items.filter((i) => i.status === 'ordered')
    .sort((a, b) => (a.expected_arrival ?? '9999').localeCompare(b.expected_arrival ?? '9999'))
  const today = todayStr()
  const boughtToday = items.filter((i) => (i.status === 'bought' || i.status === 'ordered') && i.bought_at?.slice(0, 10) === today)

  const row = (i: Item) => (
    <li key={i.id} className="flex items-center gap-3 rounded-xl border border-stone-200 bg-white p-3">
      <button aria-label={`Bought ${i.title}`} disabled={busy === i.id} onClick={() => set(i, 'bought', { purchase_route: 'store' })}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-pine-600 text-pine-700 active:bg-pine-50">
        {busy === i.id ? '…' : ''}
      </button>
      <button className="min-w-0 flex-1 text-left" onClick={() => setOpen({ item: i, slot: slotOf(i) })}>
        <span className="block font-medium">{i.title}{i.quantity > 1 && <span className="text-stone-400"> ×{i.quantity}</span>}</span>
        <span className="block truncate text-xs text-stone-500">
          for {forWhom(i)}{i.price != null && ` · $${i.price}`}{i.store_ids.length > 1 && ` · also at ${i.store_ids.length - 1} other store${i.store_ids.length > 2 ? 's' : ''}`}
        </span>
      </button>
      <button className="shrink-0 text-xs text-stone-500 underline" onClick={() => set(i, 'ordered', { purchase_route: 'online' })}>ordered online</button>
    </li>
  )

  return (
    <Page title="Shopping">
      <p className="-mt-3 mb-5 text-sm text-stone-500">
        Tick the box when you’ve bought it in a store. {toBuy.length} to buy
        {active.shop_by && ` · shopping deadline ${fmtDate(active.shop_by)}`}
      </p>

      {toBuy.length === 0 && (
        <p className="mb-6 rounded-xl border border-dashed border-stone-300 bg-white p-6 text-stone-500">
          Nothing on the list. Gifts appear here once you choose them.
        </p>
      )}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {storeList.map((s) => (
          <section key={s.id}>
            <h2 className="sticky top-0 z-10 -mx-1 bg-cream/95 px-1 py-1 text-lg font-semibold text-pine-800 backdrop-blur">
              {s.name} <span className="text-sm font-normal text-stone-400">· {s.list.length}</span>
            </h2>
            <ul className="mt-1 space-y-2">{s.list.map(row)}</ul>
          </section>
        ))}
      </div>

      {ordered.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-lg font-semibold text-pine-800">📦 On the way <span className="text-sm font-normal text-stone-400">· {ordered.length}</span></h2>
          <ul className="grid gap-2 md:grid-cols-2">
            {ordered.map((i) => {
              const late = i.expected_arrival && daysUntil(i.expected_arrival) < 0
              return (
                <li key={i.id} className="flex items-center gap-3 rounded-xl border border-stone-200 bg-white p-3">
                  <button className="min-w-0 flex-1 text-left" onClick={() => setOpen({ item: i, slot: slotOf(i) })}>
                    <span className="block font-medium">{i.title}</span>
                    <span className={`block text-xs ${late ? 'text-berry-600' : 'text-stone-500'}`}>
                      for {forWhom(i)} · {i.expected_arrival ? `${late ? 'was due' : 'due'} ${fmtDate(i.expected_arrival)}` : 'no date set'}
                    </span>
                  </button>
                  <button disabled={busy === i.id} className="shrink-0 rounded-lg bg-pine-800 px-3 py-1.5 text-sm font-medium text-white"
                    onClick={async () => { await set(i, 'arrived'); setOpen({ item: { ...i, status: 'arrived' }, slot: slotOf(i), askHidden: true }) }}>
                    📬 Arrived
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {boughtToday.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Bought today</h2>
          <ul className="space-y-1 text-sm">
            {boughtToday.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-2">
                <span className="text-stone-500 line-through">{i.title}</span>
                <button className="text-stone-500 underline" onClick={() => set(i, 'chosen', { purchase_route: null })}>Undo</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {open && <ItemSheet item={open.item} slot={open.slot} askHiddenFirst={open.askHidden} onClose={() => setOpen(null)} />}
    </Page>
  )
}
