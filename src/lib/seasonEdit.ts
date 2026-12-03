import { drawSide, type Template } from './data'
import { setSlotGivers } from './mutations'
import { supabase } from './supabase'
import type { Item, Reference, Slot } from './types'

function ok<T extends { error: { message: string } | null }>(res: T): T {
  if (res.error) throw new Error(res.error.message)
  return res
}

export interface Deadline { group_id: string; due_date: string; label: string | null }
export interface Draw { kid_id: string; side: 'Hill' | 'Thatcher'; cousin_id: string | null }

export async function loadDeadlines(seasonId: string): Promise<Deadline[]> {
  return ok(await supabase.from('group_deadlines').select('group_id,due_date,label').eq('season_id', seasonId)).data as Deadline[]
}

export async function setDeadline(seasonId: string, groupId: string, due: string | null, label: string | null) {
  if (!due) {
    ok(await supabase.from('group_deadlines').delete().eq('season_id', seasonId).eq('group_id', groupId))
    return
  }
  ok(await supabase.from('group_deadlines').upsert(
    { season_id: seasonId, group_id: groupId, due_date: due, label: label || null }, { onConflict: 'season_id,group_id' }))
}

export async function loadDraws(seasonId: string): Promise<Draw[]> {
  return ok(await supabase.from('cousin_draws').select('kid_id,side,cousin_id').eq('season_id', seasonId)).data as Draw[]
}

const hasItems = (slotId: string, items: Item[]) => items.some((i) => i.slot_ids.includes(slotId))

/** Find the season's slot that a draw template produced (same group + slot name + giving kid). */
export function drawSlot(t: Template, slots: Slot[]) {
  const kid = t.giver_ids[0]
  return slots.find((s) => s.group_id === t.group_id && s.slot_name === t.slot_name && s.giver_ids.includes(kid))
}

/** Record who a kid drew and create / update / remove the matching exchange slot. */
export async function setDraw(seasonId: string, t: Template, cousinId: string | null, ref: Reference, slots: Slot[], items: Item[]) {
  const kid = t.giver_ids[0]
  const side = drawSide(ref.groups.get(t.group_id)?.name ?? '')
  if (!kid || !side) throw new Error('This recurring slot needs a giving kid and a Hill/Thatcher group.')
  const slot = drawSlot(t, slots)

  if (!cousinId) {
    if (slot && hasItems(slot.id, items)) throw new Error('That exchange gift already has ideas or items. Remove them first.')
    if (slot) ok(await supabase.from('slots').delete().eq('id', slot.id))
  } else if (slot) {
    ok(await supabase.from('slots').update({ recipient_id: cousinId }).eq('id', slot.id))
  } else {
    const id = crypto.randomUUID()
    ok(await supabase.from('slots').insert({ id, season_id: seasonId, group_id: t.group_id, recipient_id: cousinId, slot_name: t.slot_name, sort: t.sort }))
    await setSlotGivers(id, t.giver_ids)
  }
  ok(await supabase.from('cousin_draws').upsert(
    { season_id: seasonId, kid_id: kid, side, cousin_id: cousinId }, { onConflict: 'season_id,kid_id,side' }))
}

/** One-offs live in the "Other" group as a single "Gift" slot. */
export async function setOneOff(seasonId: string, otherGroupId: string, personId: string, on: boolean,
  giverIds: string[], slots: Slot[], items: Item[]) {
  const slot = slots.find((s) => s.group_id === otherGroupId && s.recipient_id === personId)
  if (on && !slot) {
    const id = crypto.randomUUID()
    ok(await supabase.from('slots').insert({ id, season_id: seasonId, group_id: otherGroupId, recipient_id: personId, slot_name: 'Gift', sort: 5000 }))
    await setSlotGivers(id, giverIds)
  } else if (!on && slot) {
    if (hasItems(slot.id, items)) throw new Error('That gift already has ideas or items. Remove them first.')
    ok(await supabase.from('slots').delete().eq('id', slot.id))
  }
}

/** Who gave each one-off their gift most recently, to pre-fill the giver. */
export async function lastGivers(otherGroupId: string): Promise<Map<string, string[]>> {
  const rows = ok(await supabase.from('slots').select('recipient_id,created_at,slot_givers(person_id)')
    .eq('group_id', otherGroupId).order('created_at')).data as { recipient_id: string; slot_givers: { person_id: string }[] }[]
  return new Map(rows.map((r) => [r.recipient_id, r.slot_givers.map((g) => g.person_id)]))
}

export async function saveSeasonBasics(seasonId: string, v: { shop_by: string | null; wrap_by: string | null; budget: number | null }) {
  ok(await supabase.from('seasons').update(v).eq('id', seasonId))
}
