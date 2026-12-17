import { ITEM_STATUS, SLOT_STATUS, slotStatus } from '../lib/status'
import type { Item, Reference, Slot } from '../lib/types'

/** Compact card for one gift slot: who it's for, the slot name, givers and items. */
export default function SlotCard({ slot, items, ref_, todos = 0 }: { slot: Slot; items: Item[]; ref_: Reference; todos?: number }) {
  const recipient = ref_.people.get(slot.recipient_id)?.name ?? '?'
  const givers = slot.giver_ids.map((id) => ref_.people.get(id)?.name).filter(Boolean).join(' & ')
  const status = SLOT_STATUS[slotStatus(slot, items)]
  const chosen = items.filter((i) => i.status !== 'idea')
  const ideas = items.filter((i) => i.status === 'idea')

  return (
    <article className="rounded-xl border border-stone-200 bg-white p-4">
      <header className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold leading-tight">{recipient} · {slot.slot_name}</h3>
          {givers && <p className="text-xs text-stone-500">from {givers}</p>}
        </div>
        <span className="shrink-0 text-right text-xs">
          <span className={`font-medium ${status.cls}`}>{status.icon} {status.label}</span>
          {todos > 0 && <span className="block text-stone-500">☐ {todos} to-do{todos === 1 ? '' : 's'}</span>}
        </span>
      </header>

      {chosen.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {chosen.map((i) => <ItemRow key={i.id} item={i} ref_={ref_} />)}
        </ul>
      )}
      {ideas.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {ideas.map((i) => <ItemRow key={i.id} item={i} ref_={ref_} />)}
        </ul>
      )}
    </article>
  )
}

function ItemRow({ item, ref_ }: { item: Item; ref_: Reference }) {
  const s = ITEM_STATUS[item.status]
  const stores = item.store_ids.map((id) => ref_.stores.get(id)?.name).filter(Boolean).join(', ')
  return (
    <li className="flex items-start justify-between gap-2 text-sm">
      <span className="min-w-0">
        <span className="break-words">{item.title}</span>
        {item.slot_ids.length > 1 && <span className="ml-1 text-xs text-stone-400" title="Shared gift">👨‍👩‍👧‍👦</span>}
        {stores && <span className="block text-xs text-stone-400">{stores}</span>}
      </span>
      <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs ${s.cls}`}>{s.icon} {s.label}</span>
    </li>
  )
}
