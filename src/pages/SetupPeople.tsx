import { useState } from 'react'
import { Link } from 'react-router-dom'
import Page from '../components/Page'
import { Card, ErrorText, inputCls, linkBtn, primaryBtn } from '../components/ui'
import { insertRow, updateRow } from '../lib/mutations'
import { useSeason } from '../lib/season'
import type { Person, PersonRole } from '../lib/types'

export const ROLES: PersonRole[] = ['Kid', 'Parent', 'Grandparent', 'Hill Cousin', 'Thatcher Cousin', 'Ministering', 'One-off']
const ROLE_TITLE: Record<PersonRole, string> = {
  Kid: 'Kids', Parent: 'Parents', Grandparent: 'Grandparents', 'Hill Cousin': 'Hill cousins',
  'Thatcher Cousin': 'Thatcher cousins', Ministering: 'Ministering', 'One-off': 'One-offs',
}

/** Everyone you give to: add, rename, change role, retire. Cousins live here too. */
export default function SetupPeople() {
  const { ref, reload } = useSeason()
  const [name, setName] = useState('')
  const [role, setRole] = useState<PersonRole>('One-off')
  const [showRetired, setShowRetired] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  if (!ref) return null
  const people = [...ref.people.values()]

  const act = (fn: () => Promise<unknown>) => { setErr(null); fn().then(reload, (e: Error) => setErr(e.message.includes('duplicate') ? 'Someone with that name already exists.' : e.message)) }
  const add = () => {
    if (!name.trim()) return
    const existing = people.find((p) => p.name.toLowerCase() === name.trim().toLowerCase())
    if (existing) {
      setErr(`${existing.name} is already listed under ${existing.role}${existing.retired ? ' (retired: use "Show retired people" below to restore them)' : ''}.`)
      return
    }
    act(async () => { await insertRow('people', { name: name.trim(), role, sort: people.length }); setName('') })
  }

  return (
    <Page title="People" actions={<Link to="/setup" className={linkBtn}>Back</Link>}>
      <Card title="Add someone" desc="Cousins go under Hill Cousin or Thatcher Cousin so they show up in the draw.">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input className={inputCls} placeholder="Name" value={name} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()} />
          <select className={`${inputCls} sm:w-48`} value={role} onChange={(e) => setRole(e.target.value as PersonRole)}>
            {ROLES.map((r) => <option key={r}>{r}</option>)}
          </select>
          <button className={primaryBtn} onClick={add}>Add</button>
        </div>
        <ErrorText>{err}</ErrorText>
      </Card>

      {ROLES.map((r) => {
        const list = people.filter((p) => p.role === r && (showRetired || !p.retired))
        if (!list.length) return null
        return (
          <Card key={r} title={ROLE_TITLE[r]}>
            <ul className="divide-y divide-stone-100">
              {list.map((p) => <PersonRow key={p.id} p={p} act={act} />)}
            </ul>
          </Card>
        )
      })}
      <button className={linkBtn} onClick={() => setShowRetired(!showRetired)}>
        {showRetired ? 'Hide retired people' : `Show retired people (${people.filter((p) => p.retired).length})`}
      </button>
    </Page>
  )
}

function PersonRow({ p, act }: { p: Person; act: (fn: () => Promise<unknown>) => void }) {
  return (
    <li className={`flex flex-wrap items-center gap-x-3 gap-y-1 py-2 ${p.retired ? 'opacity-50' : ''}`}>
      <span className="min-w-0 flex-1 font-medium">{p.name}{p.retired && ' (retired)'}</span>
      <select aria-label="Role" value={p.role} onChange={(e) => act(() => updateRow('people', p.id, { role: e.target.value }))}
        className="rounded-md border border-stone-200 bg-white px-2 py-1 text-sm">
        {ROLES.map((r) => <option key={r}>{r}</option>)}
      </select>
      <button className={linkBtn} onClick={() => {
        const next = prompt('Rename', p.name)?.trim()
        if (next && next !== p.name) act(() => updateRow('people', p.id, { name: next }))
      }}>Rename</button>
      <button className={linkBtn} title="Retired people stay in history but stop appearing in pickers and new seasons"
        onClick={() => act(() => updateRow('people', p.id, { retired: !p.retired }))}>{p.retired ? 'Restore' : 'Retire'}</button>
    </li>
  )
}
