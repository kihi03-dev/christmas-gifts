import type { ReactNode } from 'react'
import { NO_FILTERS, type Filters } from '../lib/gifts'
import { useSeason } from '../lib/season'
import { SLOT_STATUS, type SlotStatus } from '../lib/status'
import Sheet from './Sheet'

type Opt = { value: string; label: string }

export default function FilterSheet({ value, onChange, onClose }: {
  value: Filters; onChange: (f: Filters) => void; onClose: () => void
}) {
  const { ref, slots } = useSeason()
  if (!ref) return null
  const inSeason = (ids: Iterable<string>) => [...new Set(ids)]
    .map((id) => ref.people.get(id)).filter((p) => p != null).sort((a, b) => a.sort - b.sort)
    .map((p) => ({ value: p.id, label: p.name }))
  const groups = [...ref.groups.values()]

  const section = (key: keyof Omit<Filters, 'quick'>, title: string, opts: Opt[]) => (
    <Section title={title} key={key}>
      {opts.map((o) => {
        const on = (value[key] as string[]).includes(o.value)
        return (
          <button key={o.value} type="button"
            onClick={() => onChange({ ...value, [key]: on ? value[key].filter((x) => x !== o.value) : [...value[key], o.value] })}
            className={`rounded-full border px-3 py-1.5 text-sm ${on ? 'border-pine-800 bg-pine-800 text-white' : 'border-stone-300 bg-white'}`}>
            {o.label}
          </button>
        )
      })}
    </Section>
  )

  return (
    <Sheet title="Filters" onClose={onClose}>
      <div className="space-y-5">
        {section('status', 'Slot status', (Object.keys(SLOT_STATUS) as SlotStatus[]).map((s) => ({ value: s, label: `${SLOT_STATUS[s].icon} ${SLOT_STATUS[s].label}` })))}
        {section('recipient', 'Recipient', inSeason(slots.map((s) => s.recipient_id)))}
        {section('giver', 'Giver', inSeason(slots.flatMap((s) => s.giver_ids)))}
        {section('store', 'Store', [...ref.stores.values()].map((s) => ({ value: s.id, label: s.name })))}
        {section('category', 'Category', [...new Set(groups.map((g) => g.category))].map((c) => ({ value: c, label: c })))}
        {section('group', 'Gift group', groups.map((g) => ({ value: g.id, label: g.name })))}
        <div className="flex justify-between border-t border-stone-200 pt-4">
          <button className="text-sm text-stone-500 underline" onClick={() => onChange(NO_FILTERS)}>Clear all</button>
          <button className="rounded-lg bg-pine-800 px-5 py-2.5 font-medium text-white" onClick={onClose}>Show results</button>
        </div>
      </div>
    </Sheet>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-stone-600">{title}</h3>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}
