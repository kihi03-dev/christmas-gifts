import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import FilterSheet from '../components/FilterSheet'
import GiftTable from '../components/GiftTable'
import Page from '../components/Page'
import SlotCard from '../components/SlotCard'
import SwipePager from '../components/SwipePager'
import {
  applyFilters, buildRows, filterCount, GROUP_BY, groupRows, NO_FILTERS, QUICK,
  type Filters, type Group, type GroupBy, type Quick,
} from '../lib/gifts'
import { useMinWidth, useStored } from '../lib/hooks'
import { useSeason } from '../lib/season'

type PhoneView = 'swipe' | 'list'
type WideView = 'board' | 'table'

export default function Gifts() {
  const { ref, active, slots, items, loading, error } = useSeason()
  const wide = useMinWidth(768)
  const [groupBy, setGroupBy] = useStored<GroupBy>('gifts.groupBy', 'person')
  const [filters, setFilters] = useStored<Filters>('gifts.filters', NO_FILTERS)
  const [phoneView, setPhoneView] = useStored<PhoneView>('gifts.phoneView', 'swipe')
  const [wideView, setWideView] = useStored<WideView>('gifts.wideView', 'board')
  const [showFilters, setShowFilters] = useState(false)

  const groups = useMemo(() => {
    if (!ref) return []
    return groupRows(applyFilters(buildRows(slots, items), filters, ref), groupBy, ref)
  }, [ref, slots, items, filters, groupBy])

  if (loading) return <Page title="Gifts"><p className="text-stone-400">Loading…</p></Page>
  if (error) return <Page title="Gifts"><p className="text-berry-600">{error}</p></Page>
  if (!active || !ref) {
    return (
      <Page title="Gifts">
        <p className="rounded-xl border border-dashed border-stone-300 bg-white p-6 text-stone-500">
          No active season yet. <Link to="/setup" className="text-pine-700 underline">Start one in Setup</Link>.
        </p>
      </Page>
    )
  }

  const stockings = [...ref.groups.values()].find((g) => g.name === 'Stockings')
  const stockingsOn = !!stockings && groupBy === 'person' && filters.group.length === 1 && filters.group[0] === stockings.id
  const wiseMen = [...ref.groups.values()].find((g) => g.name === 'Wise Men')
  const wiseOn = !!wiseMen && groupBy === 'slot' && filters.group.length === 1 && filters.group[0] === wiseMen.id
  const toggleQuick = (q: Quick) =>
    setFilters({ ...filters, quick: filters.quick.includes(q) ? filters.quick.filter((x) => x !== q) : [...filters.quick, q] })
  const shown = new Set(groups.flatMap((g) => g.rows.map((r) => r.slot.id))).size
  const nFilters = filterCount(filters)
  const resetKey = `${groupBy}|${JSON.stringify(filters)}`
  const chip = (on: boolean) => `shrink-0 rounded-full border px-3 py-1.5 text-sm ${on ? 'border-pine-800 bg-pine-800 text-white' : 'border-stone-300 bg-white'}`

  const cards = (g: Group) => (
    <div className="grid gap-3">
      {g.rows.map((r) => (
        <Link key={r.slot.id} to={`/slot/${r.slot.id}`} className="block transition active:scale-[.99]">
          <SlotCard slot={r.slot} items={r.items} ref_={ref} />
        </Link>
      ))}
    </div>
  )

  return (
    <Page title={`Gifts ${active.year}`}>
      {/* Controls */}
      <div className="-mt-2 mb-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm">
            <span className="text-stone-500">Group by</span>
            <select value={groupBy} onChange={(e) => setGroupBy(e.target.value as GroupBy)}
              className="rounded-lg border border-stone-300 bg-white px-2 py-1.5 font-medium">
              {(Object.keys(GROUP_BY) as GroupBy[]).map((g) => <option key={g} value={g}>{GROUP_BY[g]}</option>)}
            </select>
          </label>
          <button onClick={() => setShowFilters(true)} className={chip(nFilters - filters.quick.length > 0)}>
            ⚙️ Filters{nFilters - filters.quick.length > 0 && ` (${nFilters - filters.quick.length})`}
          </button>
          <div className="ml-auto flex overflow-hidden rounded-lg border border-stone-300 text-sm">
            {wide
              ? (['board', 'table'] as WideView[]).map((v) => (
                <button key={v} onClick={() => setWideView(v)} className={`px-3 py-1.5 ${wideView === v ? 'bg-pine-800 text-white' : 'bg-white'}`}>
                  {v === 'board' ? '▦ Board' : '☰ Table'}
                </button>))
              : (['swipe', 'list'] as PhoneView[]).map((v) => (
                <button key={v} onClick={() => setPhoneView(v)} className={`px-3 py-1.5 ${phoneView === v ? 'bg-pine-800 text-white' : 'bg-white'}`}>
                  {v === 'swipe' ? '⇆ Swipe' : '☰ List'}
                </button>))}
          </div>
        </div>

        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
          {wiseMen && (
            <button className={chip(wiseOn)} onClick={() => {
              if (wiseOn) { setGroupBy('person'); setFilters({ ...filters, group: [] }) }
              else { setGroupBy('slot'); setFilters({ ...filters, group: [wiseMen.id] }) }
            }}>👑 Wise Men</button>
          )}
          {stockings && (
            <button className={chip(stockingsOn)} onClick={() => {
              if (stockingsOn) setFilters({ ...filters, group: [] })
              else { setGroupBy('person'); setFilters({ ...filters, group: [stockings.id] }) }
            }}>🧦 Stockings</button>
          )}
          {(Object.keys(QUICK) as Quick[]).map((q) => (
            <button key={q} className={chip(filters.quick.includes(q))} onClick={() => toggleQuick(q)}>{QUICK[q].label}</button>
          ))}
        </div>

        {nFilters > 0 && (
          <p className="text-sm text-stone-500">
            Showing {shown} of {slots.length} slots ·{' '}
            <button className="underline" onClick={() => setFilters(NO_FILTERS)}>Clear filters</button>
          </p>
        )}
      </div>

      {groups.length === 0 && (
        <p className="rounded-xl border border-dashed border-stone-300 bg-white p-6 text-stone-500">Nothing matches these filters.</p>
      )}

      {/* Views */}
      {!wide && phoneView === 'swipe' && <SwipePager groups={groups} resetKey={resetKey} render={cards} />}
      {!wide && phoneView === 'list' && <Stacked groups={groups} render={cards} />}
      {wide && wideView === 'board' && <Board groups={groups} render={cards} />}
      {wide && wideView === 'table' && <GiftTable groups={groups} />}

      {showFilters && <FilterSheet value={filters} onChange={setFilters} onClose={() => setShowFilters(false)} />}
    </Page>
  )
}

function Stacked({ groups, render }: { groups: Group[]; render: (g: Group) => ReactNode }) {
  return (
    <div className="space-y-8">
      {groups.map((g) => (
        <section key={g.key}>
          <h2 className="mb-3 text-lg font-semibold text-pine-800">{g.label} <span className="text-sm font-normal text-stone-400">· {g.rows.length}</span></h2>
          {render(g)}
        </section>
      ))}
    </div>
  )
}

/** Computer: groups side by side as columns. */
function Board({ groups, render }: { groups: Group[]; render: (g: Group) => ReactNode }) {
  return (
    <div className="-mx-8 flex gap-4 overflow-x-auto px-8 pb-4">
      {groups.map((g) => (
        <section key={g.key} className="w-80 shrink-0 rounded-2xl bg-stone-100/70 p-3">
          <h2 className="mb-3 px-1 font-semibold text-pine-800">{g.label} <span className="text-sm font-normal text-stone-400">· {g.rows.length}</span></h2>
          {render(g)}
        </section>
      ))}
    </div>
  )
}

