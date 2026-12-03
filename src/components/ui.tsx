import type { ReactNode } from 'react'
import type { Person } from '../lib/types'

export const inputCls = 'w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-pine-600'
export const primaryBtn = 'rounded-lg bg-pine-800 px-4 py-2.5 font-medium text-white disabled:opacity-50'
export const secondaryBtn = 'rounded-lg border border-stone-300 bg-white px-4 py-2.5 font-medium disabled:opacity-50'
export const linkBtn = 'text-sm text-stone-500 underline'
export const dangerLink = 'text-sm text-berry-600 underline'

export function Card({ title, desc, children, actions }: { title: string; desc?: ReactNode; children?: ReactNode; actions?: ReactNode }) {
  return (
    <section className="mb-4 rounded-xl border border-stone-200 bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {desc && <p className="mt-1 text-sm text-stone-500">{desc}</p>}
        </div>
        {actions}
      </div>
      {children && <div className="mt-3">{children}</div>}
    </section>
  )
}

export const chipCls = (on: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm ${on ? 'border-pine-800 bg-pine-800 text-white' : 'border-stone-300 bg-white'}`

/** Tap-to-toggle list of people. */
export function PersonChips({ people, value, onChange }: { people: Person[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {people.map((p) => {
        const on = value.includes(p.id)
        return (
          <button type="button" key={p.id} className={chipCls(on)}
            onClick={() => onChange(on ? value.filter((x) => x !== p.id) : [...value, p.id])}>{p.name}</button>
        )
      })}
    </div>
  )
}

export function ErrorText({ children }: { children: ReactNode }) {
  return children ? <p className="mt-2 text-sm text-berry-600">{children}</p> : null
}
