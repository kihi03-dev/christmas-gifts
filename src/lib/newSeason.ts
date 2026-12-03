import { loadSeasonData } from './data'
import { supabase } from './supabase'
import type { Season } from './types'

function ok<T extends { error: { message: string } | null }>(res: T): T {
  if (res.error) throw new Error(res.error.message)
  return res
}

type TemplateRow = {
  id: string; group_id: string; recipient_id: string | null; slot_name: string; sort: number
  slot_template_givers: { person_id: string }[]
}

/**
 * Create a season and its slots from the recurring templates, then carry over
 * last season's unchosen ideas into the matching slots (same group + recipient + slot name).
 * Templates without a recipient (cousin draws) are skipped here; the wizard fills those.
 */
export async function startSeason(year: number, seasons: Season[]): Promise<string> {
  const seasonId = crypto.randomUUID()
  const wasActive = seasons.find((s) => s.is_active)
  ok(await supabase.from('seasons').insert({ id: seasonId, year, is_active: false }))
  try {
    await fill(seasonId, year, seasons)
  } catch (e) {
    // Undo a half-built season (slots and items cascade) so it can simply be retried.
    await supabase.from('seasons').delete().eq('id', seasonId)
    throw e
  }
  if (wasActive) ok(await supabase.from('seasons').update({ is_active: false }).eq('id', wasActive.id))
  ok(await supabase.from('seasons').update({ is_active: true }).eq('id', seasonId))
  return seasonId
}

async function fill(seasonId: string, year: number, seasons: Season[]) {

  const templates = ok(await supabase.from('slot_templates')
    .select('id,group_id,recipient_id,slot_name,sort,slot_template_givers(person_id)')
    .eq('active', true).order('sort')).data as TemplateRow[]

  const slots = templates.filter((t) => t.recipient_id).map((t) => ({
    id: crypto.randomUUID() as string, season_id: seasonId, group_id: t.group_id,
    recipient_id: t.recipient_id!, slot_name: t.slot_name, sort: t.sort,
    givers: t.slot_template_givers.map((g) => g.person_id),
  }))
  if (slots.length) {
    ok(await supabase.from('slots').insert(slots.map(({ givers: _g, ...s }) => s)))
    const givers = slots.flatMap((s) => s.givers.map((person_id) => ({ slot_id: s.id, person_id })))
    if (givers.length) ok(await supabase.from('slot_givers').insert(givers))
  }

  // Carry forward leftover ideas from the most recent earlier season.
  const prev = seasons.filter((s) => s.year < year).sort((a, b) => b.year - a.year)[0]
  if (prev) {
    const old = await loadSeasonData(prev.id)
    const key = (g: string, r: string, n: string) => `${g}|${r}|${n}`
    const newByKey = new Map(slots.map((s) => [key(s.group_id, s.recipient_id, s.slot_name), s.id]))
    const oldById = new Map(old.slots.map((s) => [s.id, s]))
    const items: Record<string, unknown>[] = []
    const links: { item_id: string; slot_id: string }[] = []
    for (const it of old.items.filter((i) => i.status === 'idea')) {
      const targets = it.slot_ids
        .map((id) => oldById.get(id))
        .map((s) => s && newByKey.get(key(s.group_id, s.recipient_id, s.slot_name)))
        .filter((x): x is string => Boolean(x))
      if (!targets.length && it.slot_ids.length) continue // its slot doesn't recur: drop it
      const id: string = crypto.randomUUID()
      items.push({
        id, season_id: seasonId, title: it.title, status: 'idea', link: it.link, notes: it.notes,
        photo_path: it.photo_path, quantity: it.quantity, carried_from_year: it.carried_from_year ?? prev.year,
        maybe_for: it.maybe_for ?? [], // every row needs the same columns in a bulk insert
      })
      targets.forEach((slot_id) => links.push({ item_id: id, slot_id }))
    }
    if (items.length) {
      ok(await supabase.from('items').insert(items))
      ok(await supabase.from('item_slots').insert(links))
    }
  }
}
