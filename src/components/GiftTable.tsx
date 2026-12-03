import { Fragment, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Group } from '../lib/gifts'
import { addHidingSpot, setItemStatus, setItemStores, updateItem } from '../lib/mutations'
import { useSeason } from '../lib/season'
import { ITEM_STATUS, SLOT_STATUS } from '../lib/status'
import type { Item, ItemStatus, Slot } from '../lib/types'
import ItemSheet from './ItemSheet'

/**
 * Computer view: one row per gift item (and per empty slot).
 * Gift name, status, stores, price, quantity and hiding place are edited right in the row.
 */
export default function GiftTable({ groups }: { groups: Group[] }) {
  const { ref, slots, reload } = useSeason()
  const [open, setOpen] = useState<{ item: Item; slot: Slot } | null>(null)
  const [err, setErr] = useState<string | null>(null)
  if (!ref) return null
  const name = (id: string) => ref.people.get(id)?.name ?? '?'
  const slotLabel = (id: string) => { const s = slots.find((x) => x.id === id); return s ? `${name(s.recipient_id)} · ${s.slot_name}` : '' }

  const save = (fn: () => Promise<unknown>) => { setErr(null); fn().then(reload, (e: Error) => setErr(e.message)) }
  const changeStatus = (item: Item, status: ItemStatus) => save(() => setItemStatus(item.id, status,
    status === 'ordered' ? { purchase_route: 'online' } : status === 'bought' ? { purchase_route: 'store' } : {}))

  const th = 'px-2 py-2 text-left text-xs font-semibold uppercase tracking-wide text-stone-500'
  const td = 'px-2 py-1.5 align-top'

  return (
    <div className="rounded-xl border border-stone-200 bg-white">
      {err && <p className="border-b border-stone-200 px-3 py-2 text-sm text-berry-600">{err}</p>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1000px] text-sm">
          <thead className="border-b border-stone-200 bg-stone-50">
            <tr>
              <th className={th}>Gift</th><th className={th}>For</th><th className={th}>From</th><th className={th}>Status</th>
              <th className={th}>Stores</th><th className={`${th} w-24`}>Price</th><th className={`${th} w-16`}>Qty</th>
              <th className={th}>Hidden</th><th className={th}></th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => {
              const seen = new Set<string>()
              const lines: { item: Item | null; slot: Slot }[] = []
              for (const r of g.rows) {
                if (!r.items.length) lines.push({ item: null, slot: r.slot })
                for (const it of r.items) if (!seen.has(it.id)) { seen.add(it.id); lines.push({ item: it, slot: r.slot }) }
              }
              return (
                <Fragment key={g.key}>
                  <tr className="bg-pine-50"><td colSpan={9} className="px-3 py-1.5 font-semibold text-pine-800">{g.label} <span className="font-normal text-stone-400">· {lines.length}</span></td></tr>
                  {lines.map(({ item, slot }) => (
                    <tr key={(item?.id ?? '') + slot.id} className="border-t border-stone-100 hover:bg-stone-50/60">
                      <td className={td}>
                        {item
                          ? <TextCell value={item.title} required onSave={(v) => save(() => updateItem(item.id, { title: v }))} />
                          : <Link to={`/slot/${slot.id}`} className="block px-1.5 py-1 text-stone-400 hover:underline">{slot.done ? SLOT_STATUS.done.icon : '⬜'} nothing yet: add ideas</Link>}
                      </td>
                      <td className={td}>
                        {(item ? item.slot_ids : [slot.id]).map((sid) => (
                          <Link key={sid} to={`/slot/${sid}`} className="block whitespace-nowrap py-1 hover:underline">{slotLabel(sid)}</Link>
                        ))}
                      </td>
                      <td className={`${td} whitespace-nowrap py-2.5`}>{slot.giver_ids.map(name).join(' & ')}</td>
                      <td className={td}>
                        {item && (
                          <select value={item.status} onChange={(e) => changeStatus(item, e.target.value as ItemStatus)}
                            className={`mt-0.5 rounded-full border px-2 py-0.5 text-xs ${ITEM_STATUS[item.status].cls}`}>
                            {(Object.keys(ITEM_STATUS) as ItemStatus[]).map((s) => <option key={s} value={s}>{ITEM_STATUS[s].icon} {ITEM_STATUS[s].label}</option>)}
                          </select>
                        )}
                      </td>
                      <td className={td}>{item && <StoresCell item={item} onSave={(ids) => save(() => setItemStores(item.id, ids))} />}</td>
                      <td className={td}>{item && <TextCell type="number" prefix="$" value={item.price?.toString() ?? ''}
                        onSave={(v) => save(() => updateItem(item.id, { price: v ? Number(v) : null }))} />}</td>
                      <td className={td}>{item && <TextCell type="number" value={item.quantity.toString()}
                        onSave={(v) => save(() => updateItem(item.id, { quantity: Math.max(1, Number(v) || 1) }))} />}</td>
                      <td className={td}>{item && <HiddenCell value={item.hidden_location ?? ''}
                        onSave={(v) => save(async () => { await updateItem(item.id, { hidden_location: v || null }) })} />}</td>
                      <td className={`${td} text-right`}>
                        {item && <button title="Open all details" className="rounded px-2 py-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                          onClick={() => setOpen({ item, slot })}>⋯</button>}
                      </td>
                    </tr>
                  ))}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
      {open && <ItemSheet item={open.item} slot={open.slot} onClose={() => setOpen(null)} />}
    </div>
  )
}

const cellInput = 'w-full rounded-md border border-transparent bg-transparent px-1.5 py-1 hover:border-stone-200 focus:border-pine-600 focus:bg-white focus:outline-none'

/** Looks like text; click to edit; saves on Enter or when you click away. Esc cancels. */
function TextCell({ value, onSave, type = 'text', prefix, required }: {
  value: string; onSave: (v: string) => void; type?: 'text' | 'number'; prefix?: string; required?: boolean
}) {
  const [v, setV] = useState(value)
  useEffect(() => setV(value), [value])
  const commit = () => {
    const next = v.trim()
    if (next === value || (required && !next)) { setV(value); return }
    onSave(next)
  }
  return (
    <div className="flex items-center">
      {prefix && v && <span className="pl-1 text-stone-400">{prefix}</span>}
      <input type={type} value={v} min={type === 'number' ? 0 : undefined} step={type === 'number' ? 'any' : undefined}
        onChange={(e) => setV(e.target.value)} onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
          if (e.key === 'Escape') { setV(value); setTimeout(() => (e.target as HTMLInputElement).blur()) }
        }}
        className={`${cellInput} ${type === 'number' ? 'tabular-nums' : 'font-medium'}`} />
    </div>
  )
}

function StoresCell({ item, onSave }: { item: Item; onSave: (ids: string[]) => void }) {
  const { ref } = useSeason()
  const stores = [...(ref?.stores.values() ?? [])]
  const label = item.store_ids.map((id) => ref?.stores.get(id)?.name).join(', ')
  const box = useRef<HTMLDetailsElement>(null)
  // Close the store list when clicking anywhere else.
  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) box.current.open = false }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])
  return (
    <details ref={box} className="group relative">
      <summary className={`${cellInput} cursor-pointer list-none`}>{label || <span className="text-stone-300">+ store</span>}</summary>
      <div className="absolute z-20 mt-1 w-52 rounded-lg border border-stone-200 bg-white p-2 shadow-lg">
        {stores.map((s) => {
          const on = item.store_ids.includes(s.id)
          return (
            <label key={s.id} className="flex items-center gap-2 rounded px-2 py-1 hover:bg-stone-50">
              <input type="checkbox" checked={on}
                onChange={() => onSave(on ? item.store_ids.filter((x) => x !== s.id) : [...item.store_ids, s.id])} />
              {s.name}
            </label>
          )
        })}
        <p className="px-2 pt-1 text-xs text-stone-400">New stores can be added from the gift's details (⋯).</p>
      </div>
    </details>
  )
}

const OTHER = '__other__'

function HiddenCell({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const { ref, reload } = useSeason()
  const names = (ref?.hidingSpots ?? []).map((s) => s.name)
  if (value && !names.includes(value)) names.push(value)
  async function pick(v: string) {
    if (v !== OTHER) return onSave(v)
    const typed = prompt('Where did you hide it?')?.trim()
    if (!typed) return
    await addHidingSpot(typed).catch(() => {})
    await reload()
    onSave(typed)
  }
  return (
    <select value={value} onChange={(e) => pick(e.target.value)} className={`${cellInput} cursor-pointer ${value ? '' : 'text-stone-300'}`}>
      <option value="">—</option>
      {names.map((n) => <option key={n} value={n}>{n}</option>)}
      <option value={OTHER}>+ Somewhere else…</option>
    </select>
  )
}
