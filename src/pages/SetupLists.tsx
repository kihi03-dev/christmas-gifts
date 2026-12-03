import { useState } from 'react'
import { Link } from 'react-router-dom'
import Page from '../components/Page'
import { Card, dangerLink, ErrorText, inputCls, linkBtn, primaryBtn } from '../components/ui'
import { deleteRow, insertRow, updateRow } from '../lib/mutations'
import { useSeason } from '../lib/season'

/** Stores and gift groups (your categories / subcategories). */
export default function SetupLists() {
  const { ref, reload } = useSeason()
  const [store, setStore] = useState('')
  const [group, setGroup] = useState({ name: '', category: 'Our Family' })
  const [err, setErr] = useState<string | null>(null)
  if (!ref) return null
  const stores = [...ref.stores.values()]
  const groups = [...ref.groups.values()]
  const categories = [...new Set(groups.map((g) => g.category))]

  const act = (fn: () => Promise<unknown>) => { setErr(null); fn().then(reload, (e: Error) => setErr(e.message)) }
  const rename = (table: 'stores' | 'gift_groups', id: string, old: string) => {
    const next = prompt('Rename', old)?.trim()
    if (next && next !== old) act(() => updateRow(table, id, { name: next }))
  }
  const swap = (i: number, j: number) => {
    if (j < 0 || j >= groups.length) return
    act(async () => {
      await updateRow('gift_groups', groups[i].id, { sort: j })
      await updateRow('gift_groups', groups[j].id, { sort: i })
    })
  }

  return (
    <Page title="Stores & groups" actions={<Link to="/setup" className={linkBtn}>Back</Link>}>
      <ErrorText>{err}</ErrorText>

      <Card title="🏬 Stores">
        <ul className="divide-y divide-stone-100">
          {stores.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-2 py-2">
              <span>{s.name}</span>
              <span className="flex gap-3">
                <button className={linkBtn} onClick={() => rename('stores', s.id, s.name)}>Rename</button>
                <button className={dangerLink} onClick={() => {
                  if (confirm(`Delete "${s.name}"? Gifts tagged with it lose that tag.`)) act(() => deleteRow('stores', s.id))
                }}>Delete</button>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex gap-2">
          <input className={inputCls} placeholder="Add a store…" value={store} onChange={(e) => setStore(e.target.value)} />
          <button className={primaryBtn} onClick={() => store.trim() && act(async () => { await insertRow('stores', { name: store.trim() }); setStore('') })}>Add</button>
        </div>
      </Card>

      <Card title="🗂️ Gift groups" desc="Your categories (e.g. Our Family) and the groups inside them (e.g. Wise Men). The order here is the order everywhere else.">
        <ul className="divide-y divide-stone-100">
          {groups.map((g, i) => (
            <li key={g.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
              <span className="flex flex-col">
                <button aria-label="Move up" className="px-1 text-xs text-stone-400 disabled:opacity-20" disabled={i === 0} onClick={() => swap(i, i - 1)}>▲</button>
                <button aria-label="Move down" className="px-1 text-xs text-stone-400 disabled:opacity-20" disabled={i === groups.length - 1} onClick={() => swap(i, i + 1)}>▼</button>
              </span>
              <span className="min-w-0 flex-1 font-medium">{g.name}</span>
              <select aria-label="Category" value={g.category} onChange={(e) => {
                const v = e.target.value === '__new' ? prompt('New category name')?.trim() : e.target.value
                if (v) act(() => updateRow('gift_groups', g.id, { category: v }))
              }} className="rounded-md border border-stone-200 bg-white px-2 py-1 text-sm">
                {categories.map((c) => <option key={c}>{c}</option>)}
                <option value="__new">+ New category…</option>
              </select>
              <button className={linkBtn} onClick={() => rename('gift_groups', g.id, g.name)}>Rename</button>
              <button className={dangerLink} onClick={() => {
                if (confirm(`Delete "${g.name}" and its recurring slots?`))
                  act(() => deleteRow('gift_groups', g.id, 'This group has gifts in a season, so it can’t be deleted. You can rename it instead.'))
              }}>Delete</button>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input className={inputCls} placeholder="New group name" value={group.name} onChange={(e) => setGroup({ ...group, name: e.target.value })} />
          <select className={`${inputCls} sm:w-48`} value={group.category} onChange={(e) => setGroup({ ...group, category: e.target.value })}>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <button className={primaryBtn} onClick={() => group.name.trim() && act(async () => {
            await insertRow('gift_groups', { name: group.name.trim(), category: group.category, sort: groups.length })
            setGroup({ ...group, name: '' })
          })}>Add</button>
        </div>
      </Card>
    </Page>
  )
}
