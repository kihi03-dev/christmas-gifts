import { NO_FILTERS, type Filters, type GroupBy } from './gifts'
import type { Deadline } from './seasonEdit'
import { slotStatus } from './status'
import type { Item, Reference, Season, Slot } from './types'

// ------------------------------------------------------------------ dates (local, date-only)

export const todayStr = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const toDate = (s: string) => new Date(`${s}T12:00`)
export const daysUntil = (s: string) => Math.round((toDate(s).getTime() - toDate(todayStr()).getTime()) / 86400000)
export const addDays = (s: string, n: number) => {
  const d = toDate(s); d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const fmtDay = (s: string) => toDate(s).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
export const inDays = (n: number) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n < 0 ? `${-n} days ago` : `in ${n} days`)

// ------------------------------------------------------------------ briefing

export type Tone = 'urgent' | 'soon' | 'info' | 'good'
export interface Line {
  id: string; tone: Tone; icon: string; text: string; detail?: string
  /** Where tapping the line goes: a Gifts view, or another page. */
  view?: { groupBy: GroupBy; filters: Filters }
  to?: string
}
export interface Milestone { label: string; date: string; days: number }

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const listNames = (names: string[], max = 3) =>
  names.length <= max ? names.join(', ') : `${names.slice(0, max).join(', ')} +${names.length - max} more`

export function milestones(season: Season, deadlines: Deadline[], ref: Reference): Milestone[] {
  const out: Milestone[] = [{ label: 'Christmas', date: `${season.year}-12-25`, days: 0 }]
  if (season.shop_by) out.push({ label: 'Done shopping', date: season.shop_by, days: 0 })
  if (season.wrap_by) out.push({ label: 'Everything wrapped', date: season.wrap_by, days: 0 })
  for (const d of deadlines) out.push({ label: d.label || ref.groups.get(d.group_id)?.name || 'Deadline', date: d.due_date, days: 0 })
  return out.map((m) => ({ ...m, days: daysUntil(m.date) })).sort((a, b) => a.days - b.days)
}

export function briefing(season: Season, slots: Slot[], items: Item[], deadlines: Deadline[], ref: Reference,
  todos: { done: boolean; due_date: string | null }[] = []): Line[] {
  const lines: Line[] = []
  const itemsOf = (s: Slot) => items.filter((i) => i.slot_ids.includes(s.id))
  const label = (s: Slot) => `${ref.people.get(s.recipient_id)?.name} · ${s.slot_name}`
  const open = slots.filter((s) => !s.done)
  const view = (patch: Partial<Filters>, groupBy: GroupBy = 'person') => ({ groupBy, filters: { ...NO_FILTERS, ...patch } })
  const xmas = daysUntil(`${season.year}-12-25`)

  // 1. Group deadlines coming up (or missed) with unfinished slots.
  for (const d of [...deadlines].sort((a, b) => a.due_date.localeCompare(b.due_date))) {
    const days = daysUntil(d.due_date)
    if (days > 14 || days < -3) continue
    const unfinished = open.filter((s) => s.group_id === d.group_id && slotStatus(s, itemsOf(s)) !== 'wrapped')
    if (!unfinished.length) continue
    const name = d.label || ref.groups.get(d.group_id)?.name
    lines.push({
      id: `deadline-${d.group_id}`, tone: days <= 3 ? 'urgent' : 'soon', icon: '⏰',
      text: days < 0 ? `${name} was ${inDays(days)} (${fmtDay(d.due_date)})` : `${name} is ${inDays(days)} (${fmtDay(d.due_date)})`,
      detail: `Not ready yet: ${listNames(unfinished.map(label))}`,
      view: view({ group: [d.group_id], quick: ['notdone'] }),
    })
  }

  // 2. Slots that still need a decision.
  const undecided = open.filter((s) => { const st = slotStatus(s, itemsOf(s)); return st === 'empty' || st === 'brainstorming' })
  if (undecided.length) {
    const shopDays = season.shop_by ? daysUntil(season.shop_by) : xmas
    const empty = undecided.filter((s) => itemsOf(s).length === 0).length
    lines.push({
      id: 'decide', tone: shopDays <= 7 ? 'urgent' : shopDays <= 21 ? 'soon' : 'info', icon: '💡',
      text: `${plural(undecided.length, 'gift')} still need a decision`,
      detail: [empty && `${empty} with no ideas yet`, season.shop_by && `shopping deadline ${inDays(shopDays)}`].filter(Boolean).join(' · ') || undefined,
      view: view({ quick: ['decide'] }),
    })
  }

  // 3. Chosen but not bought, by store.
  const toBuy = items.filter((i) => i.status === 'chosen')
  if (toBuy.length) {
    const byStore = new Map<string, number>()
    for (const i of toBuy) {
      const names = i.store_ids.map((s) => ref.stores.get(s)?.name ?? '?')
      for (const n of names.length ? names : ['no store yet']) byStore.set(n, (byStore.get(n) ?? 0) + 1)
    }
    const parts = [...byStore.entries()].sort((a, b) => b[1] - a[1]).map(([n, c]) => `${c} at ${n}`)
    const shopDays = season.shop_by ? daysUntil(season.shop_by) : null
    lines.push({
      id: 'buy', tone: shopDays != null && shopDays <= 3 ? 'urgent' : shopDays != null && shopDays <= 10 ? 'soon' : 'info', icon: '🛒',
      text: `${plural(toBuy.length, 'thing')} to buy`, detail: listNames(parts, 4), to: '/shopping',
    })
  }

  // 4. Online orders: late ones stand out.
  const ordered = items.filter((i) => i.status === 'ordered')
  if (ordered.length) {
    const late = ordered.filter((i) => i.expected_arrival && daysUntil(i.expected_arrival) < 0)
    lines.push({
      id: 'orders', tone: late.length ? 'soon' : 'info', icon: '📦',
      text: `${plural(ordered.length, 'online order')} on the way`,
      detail: late.length ? `Late: ${listNames(late.map((i) => i.title))}` : undefined,
      view: view({ quick: ['arrive'] }),
    })
  }

  // 5. Ready to wrap.
  const toWrap = items.filter((i) => i.status === 'bought' || i.status === 'arrived')
  if (toWrap.length) {
    const wrapDays = season.wrap_by ? daysUntil(season.wrap_by) : xmas
    lines.push({
      id: 'wrap', tone: wrapDays <= 2 ? 'urgent' : wrapDays <= 7 ? 'soon' : 'info', icon: '🎁',
      text: `${plural(toWrap.length, 'gift')} ready to wrap`,
      detail: season.wrap_by ? `Wrap-by date ${inDays(wrapDays)}` : undefined,
      view: view({ quick: ['wrap'] }),
    })
  }

  // 6. Bought but nobody wrote down where it's hidden.
  const unhidden = items.filter((i) => (i.status === 'bought' || i.status === 'arrived') && !i.hidden_location)
  if (unhidden.length) {
    lines.push({
      id: 'hidden', tone: 'info', icon: '🤫', text: `${plural(unhidden.length, 'gift')} with no hiding spot noted`,
      detail: listNames(unhidden.map((i) => i.title)), view: view({ quick: ['wrap'] }),
    })
  }

  // 7. Inbox ideas, once the shopping deadline is getting close.
  const inbox = items.filter((i) => i.status === 'idea' && i.slot_ids.length === 0)
  const shopDaysLeft = season.shop_by ? daysUntil(season.shop_by) : xmas
  if (inbox.length && shopDaysLeft <= 21) {
    lines.push({ id: 'inbox', tone: 'info', icon: '💡', text: `${plural(inbox.length, 'unassigned idea')} in your inbox`,
      detail: 'Assign them to someone or let them go', to: '/ideas' })
  }

  // 8. Overdue to-dos (due today or earlier).
  const today = todayStr()
  const openDue = todos.filter((t) => !t.done && t.due_date)
  const overdue = openDue.filter((t) => t.due_date! < today).length
  const dueToday = openDue.filter((t) => t.due_date === today).length
  if (overdue || dueToday) lines.push({
    id: 'todos', tone: overdue ? 'urgent' : 'soon', icon: '☑️', to: '/todos',
    text: overdue ? `${plural(overdue, 'to-do')} overdue` : `${plural(dueToday, 'to-do')} due today`,
    detail: overdue && dueToday ? `plus ${dueToday} due today` : undefined,
  })

  // 9. Everything finished.
  if (slots.length && !open.length) lines.push({ id: 'done', tone: 'good', icon: '🎉', text: 'Every gift is done. Merry Christmas!' })
  else if (!lines.length) lines.push({ id: 'calm', tone: 'good', icon: '✨', text: 'Nothing needs you right now.' })

  const rank: Record<Tone, number> = { urgent: 0, soon: 1, info: 2, good: 3 }
  return lines.sort((a, b) => rank[a.tone] - rank[b.tone])
}

// ------------------------------------------------------------------ budget

export interface Spend { personId: string; total: number }

/** Spending per recipient: a shared item's price is split evenly across the people it's for. */
export function spending(slots: Slot[], items: Item[]): { total: number; perPerson: Spend[] } {
  const per = new Map<string, number>()
  let total = 0
  for (const i of items) {
    if (i.status === 'idea' || i.price == null) continue
    total += i.price
    const recips = [...new Set(i.slot_ids.map((sid) => slots.find((s) => s.id === sid)?.recipient_id).filter(Boolean) as string[])]
    for (const r of recips) per.set(r, (per.get(r) ?? 0) + i.price / recips.length)
  }
  return { total, perPerson: [...per.entries()].map(([personId, t]) => ({ personId, total: t })).sort((a, b) => b.total - a.total) }
}
