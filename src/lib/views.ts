import { NO_FILTERS, QUICK, type Filters, type GroupBy, type Quick } from './gifts'
import { supabase } from './supabase'
import type { Reference } from './types'

export interface ViewConfig { groupBy: GroupBy; filters: Filters }

/** One chip on the Gifts screen: a built-in one, or one you saved. */
export interface Chip {
  id?: string               // database row id, once stored
  builtin_key: string | null
  name: string
  config: ViewConfig | null // custom chips only
  hidden: boolean
  sort: number
}

type Builtin = { key: string; name: string }
const PRESETS: Builtin[] = [{ key: 'wisemen', name: '👑 Wise Men' }, { key: 'stockings', name: '🧦 Stockings' }]
export const BUILTINS: Builtin[] = [
  ...PRESETS,
  ...(Object.keys(QUICK) as Quick[]).map((q) => ({ key: q, name: QUICK[q].label })),
]
export const isQuick = (key: string): key is Quick => key in QUICK

/** Built-in preset chips → the group-by + gift-group filter they apply. */
export function presetConfig(key: string, ref: Reference): { groupBy: GroupBy; groupId: string } | null {
  const find = (n: string) => [...ref.groups.values()].find((g) => g.name === n)?.id
  if (key === 'wisemen') { const id = find('Wise Men'); return id ? { groupBy: 'slot', groupId: id } : null }
  if (key === 'stockings') { const id = find('Stockings'); return id ? { groupBy: 'person', groupId: id } : null }
  return null
}

export async function loadChips(): Promise<Chip[]> {
  const { data, error } = await supabase.from('saved_views').select('id,builtin_key,name,config,hidden,sort')
  const rows = (error ? [] : data) as (Chip & { id: string })[] // table missing → defaults only
  const builtins: Chip[] = BUILTINS.map((b, i) => {
    const row = rows.find((r) => r.builtin_key === b.key)
    return row ?? { builtin_key: b.key, name: b.name, config: null, hidden: false, sort: i }
  })
  const custom = rows.filter((r) => !r.builtin_key)
  return [...builtins, ...custom].sort((a, b) => a.sort - b.sort)
}

/** Save the whole chip list (order, names, hidden flags). */
export async function saveChips(chips: Chip[]) {
  const rows = chips.map((c, i) => ({ ...(c.id ? { id: c.id } : {}), builtin_key: c.builtin_key, name: c.name, config: c.config, hidden: c.hidden, sort: i }))
  const withId = rows.filter((r) => 'id' in r)
  const without = rows.filter((r) => !('id' in r))
  if (withId.length) { const { error } = await supabase.from('saved_views').upsert(withId); if (error) throw new Error(error.message) }
  if (without.length) { const { error } = await supabase.from('saved_views').insert(without); if (error) throw new Error(error.message) }
}

export async function addChip(name: string, config: ViewConfig, sort: number) {
  const { error } = await supabase.from('saved_views').insert({ name, config, sort })
  if (error) throw new Error(error.message)
}

export async function deleteChip(id: string) {
  const { error } = await supabase.from('saved_views').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

/** Compare two setups, ignoring the order filters were ticked in. */
const norm = (f: Filters) => JSON.stringify(Object.fromEntries(
  Object.entries({ ...NO_FILTERS, ...f }).map(([k, v]) => [k, [...(v as string[])].sort()])))
export const sameConfig = (a: ViewConfig, b: ViewConfig) => a.groupBy === b.groupBy && norm(a.filters) === norm(b.filters)
