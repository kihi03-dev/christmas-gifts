import { loadReference, loadSeasonData, loadSeasons } from './data'
import { ITEM_STATUS } from './status'

const cell = (v: unknown) => {
  const s = v == null ? '' : String(v)
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/**
 * Backup of every season as one CSV: one row per gift (shared gifts list all their slots),
 * plus one row for each slot that has nothing in it. Opens in Excel / Google Sheets.
 */
export async function exportCsv() {
  const [ref, seasons] = await Promise.all([loadReference(), loadSeasons()])
  const header = ['Year', 'Gift', 'Status', 'For', 'Maybe for', 'From', 'Group', 'Category', 'Stores', 'Price', 'Quantity',
    'Link', 'Notes', 'Where hidden', 'Bought', 'Expected arrival', 'Slot done']
  const rows: unknown[][] = [header]
  const person = (id: string) => ref.people.get(id)?.name ?? ''

  for (const season of [...seasons].sort((a, b) => a.year - b.year)) {
    const { slots, items } = await loadSeasonData(season.id)
    const slotById = new Map(slots.map((s) => [s.id, s]))
    const describe = (ids: string[]) => {
      const ss = ids.map((id) => slotById.get(id)).filter((s) => s != null)
      const first = ss[0]
      const g = first ? ref.groups.get(first.group_id) : undefined
      return {
        for: ss.map((s) => `${person(s.recipient_id)} · ${s.slot_name}`).join('; '),
        from: [...new Set(ss.flatMap((s) => s.giver_ids.map(person)))].join(' & '),
        group: g?.name ?? '', category: g?.category ?? '',
        done: ss.length && ss.every((s) => s.done) ? 'yes' : '',
      }
    }
    for (const i of items) {
      const d = describe(i.slot_ids)
      rows.push([season.year, i.title, ITEM_STATUS[i.status].label, d.for || (i.status === 'idea' ? '(Ideas inbox)' : ''),
        (i.maybe_for ?? []).map(person).join(', '), d.from, d.group, d.category,
        i.store_ids.map((s) => ref.stores.get(s)?.name).join(', '), i.price, i.quantity, i.link, i.notes,
        i.hidden_location, i.purchase_route === 'online' ? 'online' : i.purchase_route === 'store' ? 'in store' : '',
        i.expected_arrival, d.done])
    }
    for (const s of slots.filter((s) => !items.some((i) => i.slot_ids.includes(s.id)))) {
      const d = describe([s.id])
      rows.push([season.year, '', 'Empty', d.for, '', d.from, d.group, d.category, '', '', '', '', '', '', '', '', d.done])
    }
  }

  // BOM so Excel reads names with accents / curly quotes correctly.
  const csv = '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `christmas-gifts-backup-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
