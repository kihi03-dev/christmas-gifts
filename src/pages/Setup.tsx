import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import Page from '../components/Page'
import { supabase } from '../lib/supabase'

const TABLES = ['people', 'stores', 'gift_groups', 'slot_templates', 'seasons', 'slots', 'items'] as const

export default function Setup() {
  const { session } = useAuth()
  const [counts, setCounts] = useState<Record<string, number | string>>({})

  useEffect(() => {
    TABLES.forEach(async (t) => {
      // A normal (non-HEAD) request so any error comes back with its message.
      const { count, error } = await supabase.from(t).select('*', { count: 'exact' }).limit(1)
      setCounts((c) => ({ ...c, [t]: error ? `error: ${error.message || error.code || 'unknown'}` : count ?? 0 }))
    })
  }, [])

  return (
    <Page title="Setup"
      actions={<button onClick={() => supabase.auth.signOut()} className="text-sm text-stone-500 underline">Sign out</button>}>
      <Link to="/history" className="mb-4 flex items-center justify-between rounded-xl border border-stone-200 bg-white p-5 hover:bg-stone-50">
        <span><span className="font-semibold">📜 Past years</span><span className="block text-sm text-stone-500">What everyone got in previous Christmases</span></span>
        <span className="text-stone-400">›</span>
      </Link>
      <section className="rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="font-semibold">Connection check</h2>
        <p className="mt-1 text-sm text-stone-500">Signed in as {session?.user.email}</p>
        <ul className="mt-4 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
          {TABLES.map((t) => (
            <li key={t} className="rounded-lg bg-stone-50 px-3 py-2">
              <span className="text-stone-500">{t}</span>{' '}
              <span className={`font-medium ${String(counts[t]).startsWith('error') ? 'text-berry-600' : ''}`}>
                {counts[t] ?? '…'}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-stone-400">
          Every table showing a number (even 0) means the database and security rules are working.
        </p>
        <p className="mt-1 text-xs text-stone-400">
          App version: {new Date(__BUILD_TIME__).toLocaleString()}
        </p>
      </section>
    </Page>
  )
}
