import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ItemSheet from '../components/ItemSheet'
import Page from '../components/Page'
import { useAsync } from '../lib/data'
import { useStored } from '../lib/hooks'
import {
  addDays, briefing, daysUntil, fmtDay, inDays, milestones, spending, todayStr, type Line, type Tone,
} from '../lib/manager'
import { loadSnoozes, recordCheckin, setItemStatus, setSlotDone, setSlotReady, updateItem } from '../lib/mutations'
import { itemsFor, useSeason } from '../lib/season'
import { loadDeadlines } from '../lib/seasonEdit'
import { allInHand, slotStatus } from '../lib/status'
import type { Item, Slot } from '../lib/types'

const TONE: Record<Tone, string> = {
  urgent: 'border-berry-600/40 bg-berry-50',
  soon: 'border-amber-300 bg-amber-50',
  info: 'border-stone-200 bg-white',
  good: 'border-pine-100 bg-pine-50',
}

export default function Today() {
  const { ref, active, slots, items, todos, loading, error, reload } = useSeason()
  const navigate = useNavigate()
  const deadlines = useAsync(async () => (active ? loadDeadlines(active.id) : []), [active?.id])
  const orderedIds = items.filter((i) => i.status === 'ordered').map((i) => i.id).join(',')
  const snoozes = useAsync(() => loadSnoozes(orderedIds ? orderedIds.split(',') : []), [orderedIds])
  // "Not yet" on a finished-slot prompt hides it for the rest of the day (this device).
  const [slotSnooze, setSlotSnooze] = useStored<Record<string, string>>('today.slotSnooze', {})
  const [hiding, setHiding] = useState<{ item: Item; slot: Slot } | null>(null)
  const [busy, setBusy] = useState(false)

  if (loading) return <Page title="Today"><p className="text-stone-400">Loading…</p></Page>
  if (error) return <Page title="Today"><p className="text-berry-600">{error}</p></Page>
  if (!active || !ref) {
    return (
      <Page title="Today">
        <p className="rounded-xl border border-dashed border-stone-300 bg-white p-6 text-stone-500">
          No Christmas season yet. <Link to="/new-season" className="text-pine-700 underline">Start one</Link>.
        </p>
      </Page>
    )
  }

  const today = todayStr()
  const xmas = daysUntil(`${active.year}-12-25`)
  const dl = deadlines.data ?? []
  const upcoming = milestones(active, dl, ref).filter((m) => m.days >= 0 && m.label !== 'Christmas').slice(0, 3)
  const lines = briefing(active, slots, items, dl, ref, todos)
  const done = slots.filter((s) => s.done).length

  // Check-in: online orders that are due (or have no date) and weren't snoozed past today.
  const arrivals = items.filter((i) => i.status === 'ordered'
    && (!i.expected_arrival || i.expected_arrival <= today)
    && !((snoozes.data?.get(i.id) ?? '') > today))
  // Check-in: slots where everything is wrapped but you haven't confirmed done.
  const finished = slots.filter((s) => !s.done && slotStatus(s, itemsFor(s.id, items)) === 'wrapped' && slotSnooze[s.id] !== today)
  // Check-in: everything chosen is in hand, but the slot isn't marked Ready to wrap yet.
  const inHand = slots.filter((s) => !s.done && !s.ready && slotStatus(s, itemsFor(s.id, items)) === 'in_progress'
    && allInHand(itemsFor(s.id, items)) && slotSnooze[`r${s.id}`] !== today)
  const readyCount = slots.filter((s) => s.ready || s.done).length

  const run = async (fn: () => Promise<unknown>) => { setBusy(true); try { await fn(); await reload(); snoozes.reload() } finally { setBusy(false) } }
  const slotOf = (i: Item) => slots.find((s) => s.id === i.slot_ids[0])!
  const recipients = (i: Item) => [...new Set(i.slot_ids.map((sid) => ref.people.get(slots.find((s) => s.id === sid)?.recipient_id ?? '')?.name))].join(', ')

  function openLine(l: Line) {
    if (l.to) navigate(l.to)
    else if (l.view) navigate('/gifts', { state: { view: l.view } })
  }

  return (
    <Page title="Today">
      {/* Countdown */}
      <section className="-mt-2 mb-5 rounded-2xl bg-pine-800 p-5 text-white">
        <div className="text-4xl font-bold tabular-nums">{xmas > 0 ? xmas : xmas === 0 ? '🎄' : '—'}</div>
        <div className="text-pine-100">{xmas > 1 ? 'days until Christmas' : xmas === 1 ? 'day until Christmas' : xmas === 0 ? 'Merry Christmas!' : `Christmas ${active.year} has passed`}</div>
        <Bar label="Ready to wrap" n={readyCount} total={slots.length} />
        <Bar label="Done" n={done} total={slots.length} />
        {upcoming.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2 text-xs">
            {upcoming.map((m) => (
              <li key={m.label + m.date} className="rounded-full bg-white/15 px-2.5 py-1">{m.label}: {fmtDay(m.date)} ({inDays(m.days)})</li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-6">
          {/* Check-ins */}
          {(arrivals.length > 0 || finished.length > 0 || inHand.length > 0) && (
            <section>
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Quick questions</h2>
              <ul className="space-y-2">
                {arrivals.map((i) => (
                  <li key={i.id} className="rounded-xl border border-orange-200 bg-orange-50 p-4">
                    <p className="font-medium">📦 Did the <b>{i.title}</b> arrive?</p>
                    <p className="text-sm text-stone-500">For {recipients(i)}{i.expected_arrival && ` · expected ${fmtDay(i.expected_arrival)}`}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button disabled={busy} className="rounded-lg bg-pine-800 px-4 py-2 font-medium text-white"
                        onClick={() => run(async () => {
                          await setItemStatus(i.id, 'arrived'); await recordCheckin(i.id, 'arrived')
                          setHiding({ item: { ...i, status: 'arrived' }, slot: slotOf(i) })
                        })}>Yes, it’s here</button>
                      <button disabled={busy} className="rounded-lg border border-stone-300 bg-white px-4 py-2"
                        onClick={() => run(() => recordCheckin(i.id, 'not_yet', addDays(today, 1)))}>Not yet</button>
                      <label className="flex items-center gap-1 text-sm text-stone-500">
                        new date
                        <input type="date" min={addDays(today, 1)} className="rounded-md border border-stone-300 bg-white px-2 py-1"
                          onChange={(e) => e.target.value && run(async () => {
                            await updateItem(i.id, { expected_arrival: e.target.value })
                            await recordCheckin(i.id, 'not_yet', e.target.value)
                          })} />
                      </label>
                    </div>
                  </li>
                ))}
                {inHand.map((s) => (
                  <li key={`r${s.id}`} className="rounded-xl border border-sky-200 bg-sky-50 p-4">
                    <p className="font-medium">🎀 Everything for <b>{ref.people.get(s.recipient_id)?.name} · {s.slot_name}</b> is bought. Ready to wrap?</p>
                    <div className="mt-3 flex gap-2">
                      <button disabled={busy} className="rounded-lg bg-pine-800 px-4 py-2 font-medium text-white" onClick={() => run(() => setSlotReady(s.id, true))}>✓ Ready to wrap</button>
                      <button className="rounded-lg border border-stone-300 bg-white px-4 py-2" onClick={() => setSlotSnooze({ ...slotSnooze, [`r${s.id}`]: today })}>Not yet</button>
                    </div>
                  </li>
                ))}
                {finished.map((s) => (
                  <li key={s.id} className="rounded-xl border border-pine-100 bg-pine-50 p-4">
                    <p className="font-medium">🎁 Everything for <b>{ref.people.get(s.recipient_id)?.name} · {s.slot_name}</b> is wrapped. Is it done?</p>
                    <div className="mt-3 flex gap-2">
                      <button disabled={busy} className="rounded-lg bg-pine-800 px-4 py-2 font-medium text-white" onClick={() => run(() => setSlotDone(s.id, true))}>✅ Mark done</button>
                      <button className="rounded-lg border border-stone-300 bg-white px-4 py-2" onClick={() => setSlotSnooze({ ...slotSnooze, [s.id]: today })}>Not yet</button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Briefing */}
          <section>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Your briefing</h2>
            <ul className="space-y-2">
              {lines.map((l) => {
                const clickable = !!(l.to || l.view)
                const body = (
                  <>
                    <span className="text-xl" aria-hidden>{l.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{l.text}</span>
                      {l.detail && <span className="block text-sm text-stone-600">{l.detail}</span>}
                    </span>
                    {clickable && <span className="text-stone-400">›</span>}
                  </>
                )
                return (
                  <li key={l.id}>
                    {clickable
                      ? <button onClick={() => openLine(l)} className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left ${TONE[l.tone]}`}>{body}</button>
                      : <div className={`flex items-start gap-3 rounded-xl border p-4 ${TONE[l.tone]}`}>{body}</div>}
                  </li>
                )
              })}
            </ul>
          </section>
        </div>

        <Budget />
      </div>

      {hiding && <ItemSheet item={hiding.item} slot={hiding.slot} askHiddenFirst onClose={() => setHiding(null)} />}
    </Page>
  )
}

function Bar({ label, n, total }: { label: string; n: number; total: number }) {
  return (
    <div className="mt-3">
      <div className="flex justify-between text-sm text-pine-100"><span>{label}</span><span className="tabular-nums">{n} of {total}</span></div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/20">
        <div className="h-full rounded-full bg-white" style={{ width: `${total ? (n / total) * 100 : 0}%` }} />
      </div>
    </div>
  )
}

function Budget() {
  const { ref, active, slots, items } = useSeason()
  const [all, setAll] = useState(false)
  if (!ref || !active) return null
  const { total, perPerson } = spending(slots, items)
  if (!active.budget && total === 0) return (
    <section className="self-start rounded-xl border border-dashed border-stone-300 p-4 text-sm text-stone-500">
      💰 Add prices to chosen gifts (and a budget in Setup → season settings) to see spending here.
    </section>
  )
  const money = (n: number) => `$${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`
  const pct = active.budget ? Math.min(100, (total / active.budget) * 100) : 0
  const over = !!active.budget && total > active.budget
  const shown = all ? perPerson : perPerson.slice(0, 8)
  const max = perPerson[0]?.total ?? 1

  return (
    <section className="self-start rounded-xl border border-stone-200 bg-white p-5">
      <h2 className="font-semibold">💰 Spending</h2>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{money(total)}
        {active.budget != null && <span className="text-base font-normal text-stone-500"> of {money(active.budget)}</span>}
      </p>
      {active.budget != null && (
        <>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100">
            <div className={`h-full rounded-full ${over ? 'bg-berry-600' : 'bg-pine-600'}`} style={{ width: `${pct}%` }} />
          </div>
          <p className={`mt-1 text-sm ${over ? 'text-berry-600' : 'text-stone-500'}`}>
            {over ? `${money(total - active.budget)} over budget` : `${money(active.budget - total)} left`}
          </p>
        </>
      )}
      <ul className="mt-4 space-y-1.5 text-sm">
        {shown.map((p) => (
          <li key={p.personId} className="grid grid-cols-[7rem_1fr_3.5rem] items-center gap-2">
            <span className="truncate">{ref.people.get(p.personId)?.name}</span>
            <span className="h-1.5 rounded-full bg-stone-100"><span className="block h-full rounded-full bg-pine-600" style={{ width: `${(p.total / max) * 100}%` }} /></span>
            <span className="text-right tabular-nums">{money(p.total)}</span>
          </li>
        ))}
      </ul>
      {perPerson.length > 8 && <button className="mt-2 text-sm text-stone-500 underline" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${perPerson.length}`}</button>}
      <p className="mt-3 text-xs text-stone-400">Counts chosen gifts with a price. Shared gifts are split evenly.</p>
    </section>
  )
}
