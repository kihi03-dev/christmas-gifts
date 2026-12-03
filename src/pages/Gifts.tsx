import { Link } from 'react-router-dom'
import Page from '../components/Page'
import SlotCard from '../components/SlotCard'
import { itemsFor, useSeason } from '../lib/season'

/** Interim list of this season's slots by gift group (Phase 4 adds group-by, filters and swiping). */
export default function Gifts() {
  const { ref, active, slots, items, loading, error } = useSeason()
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
  const groups = [...ref.groups.values()]
  return (
    <Page title={`Gifts ${active.year}`}>
      <div className="space-y-8">
        {groups.map((g) => {
          const gs = slots.filter((s) => s.group_id === g.id)
          if (!gs.length) return null
          return (
            <section key={g.id}>
              <h2 className="mb-3 text-lg font-semibold text-pine-800">{g.name} <span className="text-sm font-normal text-stone-400">· {gs.length}</span></h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {gs.map((s) => (
                  <Link key={s.id} to={`/slot/${s.id}`} className="block transition active:scale-[.99]">
                    <SlotCard slot={s} items={itemsFor(s.id, items)} ref_={ref} />
                  </Link>
                ))}
              </div>
            </section>
          )
        })}
      </div>
    </Page>
  )
}
