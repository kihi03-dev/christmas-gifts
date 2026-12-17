import { supabase } from './supabase'
import type { Item, ItemStatus, PurchaseRoute } from './types'

function ok<T extends { error: { message: string } | null }>(res: T): T {
  if (res.error) throw new Error(res.error.message)
  return res
}

/** Timestamp column to stamp when an item enters a status. */
const STAMP: Partial<Record<ItemStatus, string>> = {
  chosen: 'chosen_at', bought: 'bought_at', ordered: 'bought_at', arrived: 'arrived_at', wrapped: 'wrapped_at',
}

export type ItemFields = Partial<Pick<Item,
  'title' | 'link' | 'notes' | 'price' | 'quantity' | 'purchase_route' | 'expected_arrival' |
  'hidden_location' | 'photo_path' | 'status' | 'maybe_for'>>

export async function createIdea(seasonId: string, slotIds: string[], fields: ItemFields & { title: string }) {
  const id = crypto.randomUUID()
  ok(await supabase.from('items').insert({ id, season_id: seasonId, status: 'idea', ...fields }))
  if (slotIds.length) ok(await supabase.from('item_slots').insert(slotIds.map((slot_id) => ({ item_id: id, slot_id }))))
  return id
}

export async function updateItem(id: string, fields: ItemFields) {
  const patch: Record<string, unknown> = { ...fields }
  if (fields.status && STAMP[fields.status]) patch[STAMP[fields.status]!] = new Date().toISOString()
  ok(await supabase.from('items').update(patch).eq('id', id))
}

export async function setItemStatus(id: string, status: ItemStatus, extra: ItemFields = {}) {
  await updateItem(id, { ...extra, status })
  if (status === 'chosen') await unreadySlotsOf(id)
}

/** Choosing something new means there's more to buy: its slots drop from Ready back to In progress. */
async function unreadySlotsOf(itemId: string) {
  const { data } = await supabase.from('item_slots').select('slot_id').eq('item_id', itemId)
  const ids = (data ?? []).map((r: { slot_id: string }) => r.slot_id)
  // Ignore errors (e.g. before the "ready" column exists).
  if (ids.length) await supabase.from('slots').update({ ready: false, ready_at: null }).in('id', ids).eq('done', false)
}

export async function setItemStores(itemId: string, storeIds: string[]) {
  ok(await supabase.from('item_stores').delete().eq('item_id', itemId))
  if (storeIds.length)
    ok(await supabase.from('item_stores').insert(storeIds.map((store_id) => ({ item_id: itemId, store_id }))))
}

/** Replace an item's slots. An empty list sends an idea back to the Ideas inbox. */
export async function setItemSlots(itemId: string, slotIds: string[]) {
  ok(await supabase.from('item_slots').delete().eq('item_id', itemId))
  if (slotIds.length) ok(await supabase.from('item_slots').insert(slotIds.map((slot_id) => ({ item_id: itemId, slot_id }))))
}

export async function deleteItem(item: Item) {
  ok(await supabase.from('items').delete().eq('id', item.id))
  // Carried-over ideas can share a photo with last year's copy: only delete unused files.
  if (item.photo_path) {
    const { count } = await supabase.from('items').select('id', { count: 'exact', head: true }).eq('photo_path', item.photo_path)
    if (!count) await supabase.storage.from('photos').remove([item.photo_path])
  }
}

/** Marking Done also marks Ready (so the Ready bar is never behind the Done bar). */
export async function setSlotDone(slotId: string, done: boolean) {
  const now = new Date().toISOString()
  const res = await supabase.from('slots').update(done ? { done, done_at: now, ready: true } : { done, done_at: null }).eq('id', slotId)
  // Before the "ready" column exists, still let Done work.
  if (res.error && /ready/.test(res.error.message)) ok(await supabase.from('slots').update({ done, done_at: done ? now : null }).eq('id', slotId))
  else ok(res)
}

export async function setSlotReady(slotId: string, ready: boolean) {
  ok(await supabase.from('slots').update({ ready, ready_at: ready ? new Date().toISOString() : null }).eq('id', slotId))
}

export async function addStore(name: string) {
  const id = crypto.randomUUID()
  ok(await supabase.from('stores').insert({ id, name: name.trim() }))
  return id
}

export async function addHidingSpot(name: string) {
  ok(await supabase.from('hiding_spots').upsert({ name: name.trim() }, { onConflict: 'owner_id,name', ignoreDuplicates: true }))
}

export async function renameHidingSpot(id: string, name: string) {
  ok(await supabase.from('hiding_spots').update({ name: name.trim() }).eq('id', id))
}

export async function deleteHidingSpot(id: string) {
  ok(await supabase.from('hiding_spots').delete().eq('id', id))
}

export type { PurchaseRoute }

// ------------------------------------------------------------------ generic setup editing

type Table = 'people' | 'stores' | 'gift_groups' | 'slot_templates' | 'slots' | 'seasons' | 'group_deadlines' | 'cousin_draws'

export async function insertRow(table: Table, values: Record<string, unknown>) {
  const id = (values.id as string | undefined) ?? crypto.randomUUID()
  ok(await supabase.from(table).insert({ id, ...values }))
  return id
}

export async function updateRow(table: Table, id: string, values: Record<string, unknown>) {
  ok(await supabase.from(table).update(values).eq('id', id))
}

/** Friendlier message when the database refuses a delete because the row is still in use. */
export async function deleteRow(table: Table, id: string, inUseMessage = 'This is still in use, so it can’t be deleted.') {
  const res = await supabase.from(table).delete().eq('id', id)
  if (res.error) throw new Error(res.error.code === '23503' ? inUseMessage : res.error.message)
}

export async function setTemplateGivers(templateId: string, personIds: string[]) {
  ok(await supabase.from('slot_template_givers').delete().eq('template_id', templateId))
  if (personIds.length)
    ok(await supabase.from('slot_template_givers').insert(personIds.map((person_id) => ({ template_id: templateId, person_id }))))
}

export async function setSlotGivers(slotId: string, personIds: string[]) {
  ok(await supabase.from('slot_givers').delete().eq('slot_id', slotId))
  if (personIds.length)
    ok(await supabase.from('slot_givers').insert(personIds.map((person_id) => ({ slot_id: slotId, person_id }))))
}

// ------------------------------------------------------------------ check-ins

/** Latest "ask again after" date per item (from "Not yet" answers). */
export async function loadSnoozes(itemIds: string[]): Promise<Map<string, string>> {
  if (!itemIds.length) return new Map()
  const res = ok(await supabase.from('checkins').select('item_id,snooze_until,asked_at')
    .in('item_id', itemIds).not('snooze_until', 'is', null).order('asked_at'))
  const rows = res.data as { item_id: string; snooze_until: string }[]
  return new Map(rows.map((r) => [r.item_id, r.snooze_until]))
}

export async function recordCheckin(itemId: string, answer: 'arrived' | 'not_yet', snoozeUntil: string | null = null) {
  ok(await supabase.from('checkins').insert({ item_id: itemId, answer, snooze_until: snoozeUntil }))
}
