import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { GiftGroup, HidingSpot, Item, Person, Reference, Season, Slot, Store } from './types'

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}

const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]))

export async function loadReference(): Promise<Reference> {
  const [people, groups, stores, spots] = await Promise.all([
    supabase.from('people').select('id,name,role,retired,sort').order('sort'),
    supabase.from('gift_groups').select('id,name,category,sort').order('sort'),
    supabase.from('stores').select('id,name').order('name'),
    supabase.from('hiding_spots').select('id,name,sort').order('sort').order('name'),
  ])
  return {
    people: byId(check<Person[]>(people)),
    groups: byId(check<GiftGroup[]>(groups)),
    stores: byId(check<Store[]>(stores)),
    // Tolerate the table not existing yet (migration 0003 not run): just no suggestions.
    hidingSpots: spots.error ? [] : (spots.data as HidingSpot[]),
  }
}

export async function loadSeasons(): Promise<Season[]> {
  return check<Season[]>(await supabase.from('seasons').select('*').order('year', { ascending: false }))
}

type SlotRow = Omit<Slot, 'giver_ids'> & { slot_givers: { person_id: string }[] }
type ItemRow = Omit<Item, 'slot_ids' | 'store_ids'> & {
  item_slots: { slot_id: string }[]; item_stores: { store_id: string }[]
}

export async function loadSeasonData(seasonId: string): Promise<{ slots: Slot[]; items: Item[] }> {
  const [slots, items] = await Promise.all([
    supabase.from('slots').select('*, slot_givers(person_id)').eq('season_id', seasonId).order('sort'),
    supabase.from('items').select('*, item_slots(slot_id), item_stores(store_id)').eq('season_id', seasonId),
  ])
  return {
    slots: check<SlotRow[]>(slots).map(({ slot_givers, ...s }) => ({ ...s, giver_ids: slot_givers.map((g) => g.person_id) })),
    items: check<ItemRow[]>(items).map(({ item_slots, item_stores, ...i }) => ({
      ...i,
      slot_ids: item_slots.map((x) => x.slot_id),
      store_ids: item_stores.map((x) => x.store_id),
    })),
  }
}

/** Minimal async-loading hook: { data, error, loading, reload }. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true })
  const run = useCallback(fn, deps)
  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true }))
    run().then(
      (data) => setState({ data, loading: false }),
      (e: Error) => setState({ error: e.message, loading: false }),
    )
  }, [run])
  useEffect(reload, [reload])
  return { ...state, reload }
}

export interface Template {
  id: string; group_id: string; recipient_id: string | null; slot_name: string; sort: number; active: boolean
  giver_ids: string[]
}

export async function loadTemplates(): Promise<Template[]> {
  type Row = Omit<Template, 'giver_ids'> & { slot_template_givers: { person_id: string }[] }
  const rows = check<Row[]>(await supabase.from('slot_templates')
    .select('id,group_id,recipient_id,slot_name,sort,active,slot_template_givers(person_id)').order('sort'))
  return rows.map(({ slot_template_givers, ...t }) => ({ ...t, giver_ids: slot_template_givers.map((g) => g.person_id) }))
}

/** Cousin side for a draw group: "Hill Exchange" → "Hill" (matches the "Hill Cousin" role). */
export const drawSide = (groupName: string): 'Hill' | 'Thatcher' | null =>
  groupName.startsWith('Hill') ? 'Hill' : groupName.startsWith('Thatcher') ? 'Thatcher' : null
