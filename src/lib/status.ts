import type { Item, ItemStatus, Slot } from './types'

export const ITEM_STATUS: Record<ItemStatus, { label: string; icon: string; cls: string }> = {
  idea:    { label: 'Idea',    icon: '💡', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  chosen:  { label: 'Chosen',  icon: '🎯', cls: 'bg-sky-50 text-sky-800 border-sky-200' },
  bought:  { label: 'Bought',  icon: '🛍️', cls: 'bg-violet-50 text-violet-800 border-violet-200' },
  ordered: { label: 'Ordered', icon: '📦', cls: 'bg-orange-50 text-orange-800 border-orange-200' },
  arrived: { label: 'Arrived', icon: '📬', cls: 'bg-violet-50 text-violet-800 border-violet-200' },
  wrapped: { label: 'Wrapped', icon: '🎁', cls: 'bg-pine-50 text-pine-800 border-pine-100' },
}

/** Slot stages: Empty → Brainstorming → In progress → Ready (you mark it) → Wrapped → Done (you mark it). */
export type SlotStatus = 'empty' | 'brainstorming' | 'in_progress' | 'ready' | 'wrapped' | 'done'

export const SLOT_STATUS: Record<SlotStatus, { label: string; icon: string; cls: string }> = {
  empty:         { label: 'Empty',         icon: '⬜', cls: 'text-stone-500' },
  brainstorming: { label: 'Brainstorming', icon: '💡', cls: 'text-amber-700' },
  in_progress:   { label: 'In progress',   icon: '🛒', cls: 'text-violet-700' },
  ready:         { label: 'Ready to wrap', icon: '🎀', cls: 'text-sky-700' },
  wrapped:       { label: 'Wrapped',       icon: '🎁', cls: 'text-pine-700' },
  done:          { label: 'Done',          icon: '✅', cls: 'text-pine-800' },
}

/** Has everything chosen for this slot been bought / arrived / made (or wrapped)? */
export const allInHand = (items: Item[]) => {
  const chosen = items.filter((i) => i.status !== 'idea')
  return chosen.length > 0 && chosen.every((i) => ['bought', 'arrived', 'wrapped'].includes(i.status))
}

/** Derive a slot's stage. Ready and Done are your own marks; the rest follow from its gifts. */
export function slotStatus(slot: Slot, items: Item[]): SlotStatus {
  if (slot.done) return 'done'
  const chosen = items.filter((i) => i.status !== 'idea')
  if (chosen.length && chosen.every((i) => i.status === 'wrapped')) return 'wrapped'
  if (slot.ready) return 'ready'
  if (chosen.length) return 'in_progress'
  return items.length ? 'brainstorming' : 'empty'
}
