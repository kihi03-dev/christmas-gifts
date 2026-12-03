import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import HidingSpotsEditor from '../components/HidingSpotsEditor'
import Page from '../components/Page'
import { exportCsv } from '../lib/exportCsv'
import { useSeason } from '../lib/season'
import { supabase } from '../lib/supabase'

const TABLES = ['people', 'stores', 'gift_groups', 'slot_templates', 'seasons', 'slots', 'items', 'hiding_spots', 'saved_views'] as const

function NavRow({ to, icon, title, desc }: { to: string; icon: string; title: string; desc: string }) {
  return (
    <Link to={to} className="flex items-center justify-between gap-3 px-5 py-4 hover:bg-stone-50">
      <span><span className="font-semibold">{icon} {title}</span><span className="block text-sm text-stone-500">{desc}</span></span>
      <span className="text-stone-400">›</span>
    </Link>
  )
}

export default function Setup() {
  const { session } = useAuth()
  const { active, seasons } = useSeason()
  const nextYear = Math.max(new Date().getFullYear(), ...seasons.map((s) => s.year + 1))
  // Offer a new season when there's none, or the current one is from an earlier year.
  const canStart = !active || active.year < new Date().getFullYear()

  return (
    <Page title="Setup"
      actions={<button onClick={() => supabase.auth.signOut()} className="text-sm text-stone-500 underline">Sign out</button>}>
      <div className="mb-4 divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200 bg-white">
        {active && <NavRow to="/season" icon="🎄" title={`Christmas ${active.year} settings`} desc="Key dates, budget, cousin draws, one-offs, deadlines" />}
        {canStart && <NavRow to="/new-season" icon="✨" title={`Start Christmas ${nextYear}`} desc="Creates this year's slots and carries over leftover ideas" />}
      </div>
      <div className="mb-4 divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200 bg-white">
        <NavRow to="/setup/people" icon="👥" title="People & cousins" desc="Add, rename, retire; Hill and Thatcher cousin lists" />
        <NavRow to="/setup/recurring" icon="🔁" title="Recurring slots" desc="What every new Christmas starts with" />
        <NavRow to="/setup/lists" icon="🏬" title="Stores & gift groups" desc="Store list, categories and groups" />
        <NavRow to="/history" icon="📜" title="Past years" desc="What everyone got in previous Christmases" />
      </div>
      <HidingSpotsEditor />
      <ExportCard />
      <ConnectionCheck email={session?.user.email} />
    </Page>
  )
}

function ExportCard() {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | string>('idle')
  const run = () => { setState('busy'); exportCsv().then(() => setState('done'), (e: Error) => setState(e.message)) }
  return (
    <section className="mb-4 rounded-xl border border-stone-200 bg-white p-5">
      <h2 className="font-semibold">⬇️ Backup</h2>
      <p className="mt-1 text-sm text-stone-500">Download every season as a spreadsheet (CSV) that opens in Excel or Google Sheets.</p>
      <button disabled={state === 'busy'} onClick={run}
        className="mt-3 rounded-lg border border-stone-300 bg-white px-4 py-2.5 font-medium disabled:opacity-50">
        {state === 'busy' ? 'Preparing…' : 'Export to CSV'}
      </button>
      {state === 'done' && <span className="ml-3 text-sm text-pine-700">Downloaded ✓</span>}
      {!['idle', 'busy', 'done'].includes(state) && <p className="mt-2 text-sm text-berry-600">{state}</p>}
    </section>
  )
}

function ConnectionCheck({ email }: { email?: string }) {
  const [open, setOpen] = useState(false)
  const [counts, setCounts] = useState<Record<string, number | string>>({})
  useEffect(() => {
    if (!open) return
    TABLES.forEach(async (t) => {
      // A normal (non-HEAD) request so any error comes back with its message.
      const { count, error } = await supabase.from(t).select('*', { count: 'exact' }).limit(1)
      setCounts((c) => ({ ...c, [t]: error ? `error: ${error.message || error.code || 'unknown'}` : count ?? 0 }))
    })
  }, [open])

  return (
    <section className="rounded-xl border border-stone-200 bg-white p-5 text-sm">
      <p className="text-stone-500">Signed in as {email}</p>
      <p className="text-xs text-stone-400">App version: {new Date(__BUILD_TIME__).toLocaleString()}</p>
      <button className="mt-2 text-xs text-stone-500 underline" onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Show'} connection check</button>
      {open && (
        <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {TABLES.map((t) => (
            <li key={t} className="rounded-lg bg-stone-50 px-3 py-2">
              <span className="text-stone-500">{t}</span>{' '}
              <span className={`font-medium ${String(counts[t]).startsWith('error') ? 'text-berry-600' : ''}`}>{counts[t] ?? '…'}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
