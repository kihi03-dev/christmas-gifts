import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Page from '../components/Page'
import SlotCard from '../components/SlotCard'
import { loadReference, loadSeasonData, loadSeasons, useAsync } from '../lib/data'

/** Read-only view of past seasons, grouped by gift group. */
export default function History() {
  const seasons = useAsync(loadSeasons, [])
  const ref = useAsync(loadReference, [])
  const past = (seasons.data ?? []).filter((s) => !s.is_active)
  const [picked, setPicked] = useState<string | null>(null)
  const seasonId = picked ?? past[0]?.id ?? null
  const data = useAsync(async () => (seasonId ? loadSeasonData(seasonId) : null), [seasonId])

  const sections = useMemo(() => {
    if (!ref.data || !data.data) return []
    const { slots, items } = data.data
    return [...ref.data.groups.values()].map((g) => ({
      group: g,
      slots: slots.filter((s) => s.group_id === g.id).map((s) => ({
        slot: s, items: items.filter((i) => i.slot_ids.includes(s.id)),
      })),
    })).filter((sec) => sec.slots.length)
  }, [ref.data, data.data])

  const error = seasons.error || ref.error || data.error
  return (
    <Page title="Past years" actions={<Link to="/setup" className="text-sm text-stone-500 underline">Back</Link>}>
      {error && <p className="text-berry-600">{error}</p>}
      {!seasons.loading && past.length === 0 && (
        <p className="rounded-xl border border-dashed border-stone-300 bg-white p-6 text-stone-500">No past seasons yet.</p>
      )}
      {past.length > 1 && (
        <div className="mb-4 flex gap-2">
          {past.map((s) => (
            <button key={s.id} onClick={() => setPicked(s.id)}
              className={`rounded-full px-3 py-1 text-sm ${s.id === seasonId ? 'bg-pine-800 text-white' : 'bg-white border border-stone-300'}`}>
              {s.year}
            </button>
          ))}
        </div>
      )}
      {past.length === 1 && <p className="mb-4 text-stone-500">Christmas {past[0].year}</p>}

      {(data.loading || ref.loading) && seasonId && <p className="text-stone-400">Loading…</p>}
      <div className="space-y-8">
        {ref.data && sections.map(({ group, slots }) => (
          <section key={group.id}>
            <h2 className="mb-3 text-lg font-semibold text-pine-800">
              {group.name} <span className="text-sm font-normal text-stone-400">· {slots.length}</span>
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {slots.map(({ slot, items }) => <SlotCard key={slot.id} slot={slot} items={items} ref_={ref.data!} />)}
            </div>
          </section>
        ))}
      </div>
    </Page>
  )
}
