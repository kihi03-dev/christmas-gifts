import { useState, type SyntheticEvent } from 'react'
import { setItemStatus, setSlotDone, setSlotReady } from '../lib/mutations'
import { useSeason } from '../lib/season'
import { ITEM_STATUS, SLOT_STATUS, slotStatus, type SlotStatus } from '../lib/status'
import type { Item, Reference, Slot } from '../lib/types'

/** Compact card for one gift slot: who it's for, the slot name, givers and items. */
export default function SlotCard({ slot, items, ref_, todos = 0, editable = false }: {
  slot: Slot; items: Item[]; ref_: Reference; todos?: number
  /** Show the stage as a ▾ button to change Ready / Done right from the overview. */
  editable?: boolean
}) {
  const [menu, setMenu] = useState(false)
  const recipient = ref_.people.get(slot.recipient_id)?.name ?? '?'
  const givers = slot.giver_ids.map((id) => ref_.people.get(id)?.name).filter(Boolean).join(' & ')
  const current = slotStatus(slot, items)
  const status = SLOT_STATUS[current]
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
          {editable
            ? <button onClick={(e) => { stop(e); setMenu(!menu) }} aria-expanded={menu}
                className={`rounded-lg border px-2 py-1 font-medium ${menu ? 'border-pine-800 bg-pine-50' : 'border-stone-200 bg-stone-50'} ${status.cls}`}>
                {status.icon} {status.label} <span className="text-stone-400">▾</span>
              </button>
            : <span className={`font-medium ${status.cls}`}>{status.icon} {status.label}</span>}
          {todos > 0 && <span className="block text-stone-500">☐ {todos} to-do{todos === 1 ? '' : 's'}</span>}
        </span>
      </header>
      {menu && <StageMenu slot={slot} items={items} current={current} onDone={() => setMenu(false)} />}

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

/** The card sits inside a link to the slot: keep taps on the stage controls from opening it. */
const stop = (e: SyntheticEvent) => { e.preventDefault(); e.stopPropagation() }

const ORDER: SlotStatus[] = ['empty', 'brainstorming', 'in_progress', 'ready', 'wrapped', 'done']

/**
 * Slot stage picker. Ready and Done are yours to set; the others follow the gifts inside,
 * so the only automatic one you can pick is the stage it falls back to (clearing Ready / Done).
 */
function StageMenu({ slot, items, current, onDone }: { slot: Slot; items: Item[]; current: SlotStatus; onDone: () => void }) {
  const { reload } = useSeason()
  const [busy, setBusy] = useState(false)
  const auto = slotStatus({ ...slot, ready: false, done: false }, items)
  const chosen = items.filter((i) => i.status !== 'idea')
  const allWrapped = chosen.length > 0 && chosen.every((i) => i.status === 'wrapped')

  const can = (st: SlotStatus) =>
    st === 'done' || st === auto || (st === 'ready' && auto !== 'wrapped') || (st === 'wrapped' && chosen.length > 0)

  async function pick(st: SlotStatus) {
    if (st === current) return onDone()
    if (st === 'done' && !chosen.length && !confirm('Nothing is chosen yet. Mark this slot done anyway?')) return
    const notInHand = chosen.filter((i) => !['bought', 'arrived', 'wrapped'].includes(i.status))
    const gifts = chosen.length === 1 ? 'this gift' : `all ${chosen.length} chosen gifts`
    if ((st === 'wrapped' || st === 'done') && chosen.length && !allWrapped && !confirm(
      (st === 'done' ? `Mark done and wrap ${gifts}?` : `Mark ${gifts} wrapped?`) +
      (notInHand.length ? `

Not bought yet: ${notInHand.map((i) => i.title).join(', ')}` : ''))) return
    setBusy(true)
    try {
      // Wrapped and Done both wrap every chosen gift (ideas stay ideas).
      if (st === 'wrapped' || st === 'done')
        await Promise.all(chosen.filter((i) => i.status !== 'wrapped').map((i) => setItemStatus(i.id, 'wrapped')))
      if (st === 'wrapped') { if (slot.done) await setSlotDone(slot.id, false) }  // was Done: take that off
      else if (st === 'done') await setSlotDone(slot.id, true)                     // also marks it Ready
      else if (st === 'ready') { if (slot.done) await setSlotDone(slot.id, false); else await setSlotReady(slot.id, true) }
      else { if (slot.done) await setSlotDone(slot.id, false); if (slot.ready) await setSlotReady(slot.id, false) }
      await reload(); onDone()
    } catch (e) { alert((e as Error).message) } finally { setBusy(false) }
  }

  return (
    <div className="mt-3 border-t border-stone-100 pt-2" onClick={stop}>
      <div className="grid grid-cols-3 gap-1 sm:grid-cols-6">
        {ORDER.map((st) => (
          <button key={st} disabled={busy || !can(st)} onClick={(e) => { stop(e); pick(st) }}
            className={`flex min-w-0 flex-col items-center rounded-lg border px-0.5 py-1.5 text-[11px] leading-tight ${
              st === current ? 'border-pine-800 bg-pine-800 text-white' : can(st) ? 'border-stone-300 bg-white text-stone-700 active:bg-pine-50' : 'border-stone-100 bg-stone-50 text-stone-300'}`}>
            <span className={`text-lg leading-none ${can(st) || st === current ? '' : 'opacity-40'}`}>{SLOT_STATUS[st].icon}</span>{SLOT_STATUS[st].label}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-[11px] text-stone-400">Wrapped and Done wrap every chosen gift. Empty, Brainstorming and In progress follow the gifts inside.</p>
    </div>
  )
}
