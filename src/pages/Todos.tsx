import { Link } from 'react-router-dom'
import Page from '../components/Page'
import TodoList from '../components/TodoList'
import { useSeason } from '../lib/season'

/** Every to-do this season: gift to-dos (linked to their slot) and general ones, soonest due first. */
export default function Todos() {
  const { ref, active, todos, loading } = useSeason()
  if (loading) return <Page title="To do"><p className="text-stone-400">Loading…</p></Page>
  if (!active || !ref) return <Page title="To do"><Link to="/setup" className="underline">Start a season first</Link></Page>

  const open = todos.filter((t) => !t.done).length

  return (
    <Page title="To do">
      <p className="-mt-3 mb-4 text-sm text-stone-500">
        {open} open. Tap 🎁 to link a to-do to someone’s gift.
      </p>
      <div className="md:max-w-2xl">
        <TodoList todos={todos} slotId={null} emptyText="Nothing to do. Nice!" sortable />
      </div>
    </Page>
  )
}
