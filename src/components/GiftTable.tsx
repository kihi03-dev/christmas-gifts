import { Fragment, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Group } from '../lib/gifts'
import { setItemStatus } from '../lib/mutations'
import { useSeason } from '../lib/season'
import { ITEM_STATUS, SLOT_STATUS } from '../lib/status'
import type { Item, ItemStatus, Slot } from '../lib/types'
import ItemSheet from './ItemSheet'

/** Computer view: one row per gift item (and per slot with nothing in it yet), with inline status changes. */
export default function GiftTable({ groups }: { groups: Group[] }) {
  const { ref, slots, reload } = useSeason()
  const [open, setOpen] = useState<{ item: Item; slot: Slot } | null>(null)
  if (!ref) return null
  const name = (id: string) => ref.people.get(id)?.name ?? '?'
  const slotLabel = (id: string) => { const s = slots.find((x) => x.id === id); return s ? `${name(s.recipient_id)} · ${s.slot_name}` : '' }

  async function changeStatus(item: Item, status: ItemStatus) {
    await setItemStatus(item.id, status, status === 'ordered' ? { purchase_route: 'online' } : status === 'bought' ? { purchase_route: 'store' } : {})
    await reload()
  }

  const th = 'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-stone-500'
  const td = 'px-3 py-2 align-top'

  return (
    <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
      <table className="w-full min-w-[900px] text-sm">
        <thead className="border-b border-stone-200 bg-stone-50">
          <tr><th className={th}>Gift</th><th className={th}>For</th><th className={th}>From</th><th className={th}>Status</th>
            <th className={th}>Stores</th><th className={th}>Price</th><th className={th}>Hidden</th></tr>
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
                <tr className="bg-pine-50"><td colSpan={7} className="px-3 py-1.5 font-semibold text-pine-800">{g.label} <span className="font-normal text-stone-400">· {lines.length}</span></td></tr>
                {lines.map(({ item, slot }) => (
                  <tr key={(item?.id ?? '') + slot.id} className="border-t border-stone-100 hover:bg-stone-50">
                    <td className={td}>
                      {item
                        ? <button className="text-left font-medium hover:underline" onClick={() => setOpen({ item, slot })}>{item.title}{item.quantity > 1 && ` ×${item.quantity}`}</button>
                        : <Link to={`/slot/${slot.id}`} className="text-stone-400 hover:underline">{slot.done ? SLOT_STATUS.done.icon : '⬜'} nothing yet: add ideas</Link>}
                    </td>
                    <td className={td}>
                      {(item ? item.slot_ids : [slot.id]).map((sid) => (
                        <Link key={sid} to={`/slot/${sid}`} className="block whitespace-nowrap hover:underline">{slotLabel(sid)}</Link>
                      ))}
                    </td>
                    <td className={`${td} whitespace-nowrap`}>{slot.giver_ids.map(name).join(' & ')}</td>
                    <td className={td}>
                      {item && (
                        <select value={item.status} onChange={(e) => changeStatus(item, e.target.value as ItemStatus)}
                          className={`rounded-full border px-2 py-0.5 text-xs ${ITEM_STATUS[item.status].cls}`}>
                          {(Object.keys(ITEM_STATUS) as ItemStatus[]).map((s) => <option key={s} value={s}>{ITEM_STATUS[s].icon} {ITEM_STATUS[s].label}</option>)}
                        </select>
                      )}
                    </td>
                    <td className={td}>{item?.store_ids.map((s) => ref.stores.get(s)?.name).join(', ')}</td>
                    <td className={td}>{item?.price != null && `$${item.price}`}</td>
                    <td className={td}>{item?.hidden_location}</td>
                  </tr>
                ))}
              </Fragment>
            )
          })}
        </tbody>
      </table>
      {open && <ItemSheet item={open.item} slot={open.slot} onClose={() => setOpen(null)} />}
    </div>
  )
}
