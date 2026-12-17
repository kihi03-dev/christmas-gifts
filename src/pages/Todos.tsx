import { Link } from 'react-router-dom'
import Page from '../components/Page'
import TodoList from '../components/TodoList'
import { useSeason } from '../lib/season'

/** Every to-do this season: gift to-dos (linked to their slot) and general ones, soonest due first. */
export default function Todos() {
  const { ref, active, slots, todos, loading } = useSeason()
  if (loading) return <Page title="To do"><p className="text-stone-400">Loading…</p></Page>
  if (!active || !ref) return <Page title="To do"><Link to="/setup" className="underline">Start a season first</Link></Page>

  const open = todos.filter((t) => !t.done).length
  const slotLabel = (id: string) => {
    const s = slots.find((x) => x.id === id)
    return s ? `${ref.people.get(s.recipient_id)?.name} · ${s.slot_name}` : 'Gift'
  }

  return (
    <Page title="To do">
      <p className="-mt-3 mb-4 text-sm text-stone-500">
        {open} open. Add general jobs here (wrapping paper, tape…). Gift to-dos are added from the gift’s slot.
      </p>
      <div className="md:max-w-2xl">
        <TodoList todos={todos} slotId={null} emptyText="Nothing to do. Nice!"
          describe={(t) => t.slot_id
            ? <Link to={`/slot/${t.slot_id}`} className="text-pine-700 underline">🎁 {slotLabel(t.slot_id)}</Link>
            : <span>General</span>} />
      </div>
    </Page>
  )
}
