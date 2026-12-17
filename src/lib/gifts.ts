import { slotStatus, SLOT_STATUS, type SlotStatus } from './status'
import type { Item, Reference, Slot } from './types'

export type GroupBy = 'person' | 'slot' | 'giver' | 'group' | 'category' | 'store' | 'status'
export const GROUP_BY: Record<GroupBy, string> = {
  person: 'Person', slot: 'Slot (Gold, Myrrh…)', giver: 'Giver', group: 'Gift group', category: 'Category', store: 'Store', status: 'Status',
}

export type Quick = 'decide' | 'buy' | 'arrive' | 'wrap' | 'notdone' | 'todos'
export const QUICK: Record<Quick, { label: string; test: (s: Slot, items: Item[], st: SlotStatus, openTodos: number) => boolean }> = {
  decide:  { label: '💡 Needs a decision', test: (_s, _i, st) => st === 'empty' || st === 'brainstorming' },
  buy:     { label: '🛒 To buy',           test: (_s, i) => i.some((x) => x.status === 'chosen') },
  arrive:  { label: '📦 Waiting delivery', test: (_s, i) => i.some((x) => x.status === 'ordered') },
  wrap:    { label: '🎀 Ready to wrap',    test: (_s, _i, st) => st === 'ready' },
  notdone: { label: '⏳ Not done',          test: (s) => !s.done },
  todos:   { label: '📝 Has to-dos',       test: (_s, _i, _st, n) => n > 0 },
}

export interface Filters {
  quick: Quick[]
  status: SlotStatus[]
  recipient: string[]
  giver: string[]
  store: string[]
  category: string[]
  group: string[]
}
export const NO_FILTERS: Filters = { quick: [], status: [], recipient: [], giver: [], store: [], category: [], group: [] }
export const filterCount = (f: Filters) => Object.values(f).reduce((n, v) => n + v.length, 0)

export interface Row { slot: Slot; items: Item[]; status: SlotStatus; todos: number }
export interface Group { key: string; label: string; rows: Row[] }

const any = <T,>(sel: T[], test: (v: T) => boolean) => sel.length === 0 || sel.some(test)

export function buildRows(slots: Slot[], items: Item[], todos: { slot_id: string | null; done: boolean }[] = []): Row[] {
  return slots.map((slot) => {
    const mine = items.filter((i) => i.slot_ids.includes(slot.id))
    const open = todos.filter((t) => t.slot_id === slot.id && !t.done).length
    return { slot, items: mine, status: slotStatus(slot, mine), todos: open }
  })
}

export function applyFilters(rows: Row[], f: Filters, ref: Reference): Row[] {
  return rows.filter(({ slot, items, status, todos }) =>
    f.quick.every((q) => QUICK[q].test(slot, items, status, todos)) &&
    any(f.status, (s) => s === status) &&
    any(f.recipient, (p) => p === slot.recipient_id) &&
    any(f.giver, (p) => slot.giver_ids.includes(p)) &&
    any(f.store, (st) => items.some((i) => i.status !== 'idea' && i.store_ids.includes(st))) &&
    any(f.category, (c) => ref.groups.get(slot.group_id)?.category === c) &&
    any(f.group, (g) => g === slot.group_id))
}

/** Split rows into ordered groups. A slot can appear in several store groups. */
export function groupRows(rows: Row[], by: GroupBy, ref: Reference): Group[] {
  const map = new Map<string, Group & { order: number }>()
  const put = (key: string, label: string, order: number, row: Row) => {
    if (!map.has(key)) map.set(key, { key, label, order, rows: [] })
    map.get(key)!.rows.push(row)
  }
  const personOrder = (id: string) => ref.people.get(id)?.sort ?? 9999
  const statusKeys = Object.keys(SLOT_STATUS) as SlotStatus[]

  for (const row of rows) {
    const { slot, items, status } = row
    const g = ref.groups.get(slot.group_id)
    switch (by) {
      case 'person':
        put(slot.recipient_id, ref.people.get(slot.recipient_id)?.name ?? '?', personOrder(slot.recipient_id), row); break
      case 'giver': {
        const ids = [...slot.giver_ids].sort((a, b) => personOrder(a) - personOrder(b))
        put(ids.join('+') || 'none', ids.map((i) => ref.people.get(i)?.name).join(' & ') || 'No giver',
          Math.min(...ids.map(personOrder), 9999) + ids.length / 10, row); break
      }
      case 'slot': {
        // Order by the group, then the slot's position in the recurring setup (Gold, Frankincense, Myrrh…).
        const prev = map.get(slot.slot_name)?.order ?? Infinity
        put(slot.slot_name, slot.slot_name, Math.min(prev, (g?.sort ?? 99) * 10000 + slot.sort), row)
        map.get(slot.slot_name)!.order = Math.min(prev, (g?.sort ?? 99) * 10000 + slot.sort)
        break
      }
      case 'group': put(slot.group_id, g?.name ?? '?', g?.sort ?? 99, row); break
      case 'category': put(g?.category ?? '?', g?.category ?? '?', g?.sort ?? 99, row); break
      case 'status':
        put(status, `${SLOT_STATUS[status].icon} ${SLOT_STATUS[status].label}`, statusKeys.indexOf(status), row); break
      case 'store': {
        const ids = new Set(items.filter((i) => i.status !== 'idea').flatMap((i) => i.store_ids))
        if (ids.size === 0) put('none', 'No store yet', 9999, row)
        ids.forEach((id) => put(id, ref.stores.get(id)?.name ?? '?', 0, row))
        break
      }
    }
  }
  const groups = [...map.values()]
  return by === 'store'
    ? groups.sort((a, b) => a.order - b.order || a.label.localeCompare(b.label))
    : groups.sort((a, b) => a.order - b.order)
}
