import { useState } from 'react'
import { Link } from 'react-router-dom'
import Page from '../components/Page'
import Sheet from '../components/Sheet'
import { Card, dangerLink, ErrorText, inputCls, linkBtn, PersonChips, primaryBtn, secondaryBtn } from '../components/ui'
import { drawSide, loadTemplates, useAsync, type Template } from '../lib/data'
import { deleteRow, insertRow, setTemplateGivers, updateRow } from '../lib/mutations'
import { useSeason } from '../lib/season'

/** The recurring slots every new season starts with. */
export default function SetupRecurring() {
  const { ref } = useSeason()
  const templates = useAsync(loadTemplates, [])
  const [editing, setEditing] = useState<Template | { new: true; group_id: string } | null>(null)
  if (!ref || !templates.data) return <Page title="Recurring slots"><p className="text-stone-400">Loading…</p></Page>
  const name = (id: string | null) => (id ? ref.people.get(id)?.name ?? '?' : '🎲 Drawn cousin')

  return (
    <Page title="Recurring slots" actions={<Link to="/setup" className={linkBtn}>Back</Link>}>
      <p className="-mt-2 mb-4 text-sm text-stone-500">
        Each new Christmas starts with these slots. Changes here apply to future seasons, not the current one.
      </p>
      {[...ref.groups.values()].map((g) => {
        const list = templates.data!.filter((t) => t.group_id === g.id)
        return (
          <Card key={g.id} title={`${g.name} · ${list.length}`}
            actions={<button className={linkBtn} onClick={() => setEditing({ new: true, group_id: g.id })}>+ Add</button>}>
            {list.length > 0 && (
              <ul className="divide-y divide-stone-100">
                {list.map((t) => (
                  <li key={t.id}>
                    <button onClick={() => setEditing(t)} className={`flex w-full items-center justify-between gap-2 py-2 text-left ${t.active ? '' : 'opacity-50'}`}>
                      <span>
                        <span className="font-medium">{name(t.recipient_id)} · {t.slot_name}</span>
                        <span className="block text-xs text-stone-500">
                          from {t.giver_ids.map(name).join(' & ') || '—'}{!t.active && ' · paused'}
                        </span>
                      </span>
                      <span className="text-stone-300">›</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )
      })}
      {editing && (
        <TemplateSheet template={'new' in editing ? null : editing} groupId={editing.group_id}
          slotNames={[...new Set(templates.data.map((t) => t.slot_name))]}
          onClose={() => setEditing(null)} onSaved={() => { templates.reload(); setEditing(null) }} />
      )}
    </Page>
  )
}

function TemplateSheet({ template, groupId, slotNames, onClose, onSaved }: {
  template: Template | null; groupId: string; slotNames: string[]; onClose: () => void; onSaved: () => void
}) {
  const { ref } = useSeason()
  const [f, setF] = useState({
    group_id: template?.group_id ?? groupId, recipient_id: template?.recipient_id ?? '',
    slot_name: template?.slot_name ?? 'Gift', active: template?.active ?? true,
  })
  const [givers, setGivers] = useState<string[]>(template?.giver_ids ?? [])
  const [allGivers, setAllGivers] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (!ref) return null
  const people = [...ref.people.values()].filter((p) => !p.retired)
  const groupName = ref.groups.get(f.group_id)?.name ?? ''
  const isDraw = !!drawSide(groupName)
  const giverPool = people.filter((p) => allGivers || p.role === 'Kid' || p.role === 'Parent' || givers.includes(p.id))

  async function save() {
    if (!f.slot_name.trim()) return setErr('Give the slot a name (e.g. Gold, Gift, Stocking).')
    if (!f.recipient_id && !isDraw) return setErr('Pick who it’s for.')
    setBusy(true); setErr(null)
    try {
      const values = { group_id: f.group_id, recipient_id: f.recipient_id || null, slot_name: f.slot_name.trim(), active: f.active }
      const id = template?.id ?? await insertRow('slot_templates', { ...values, sort: 9999 })
      if (template) await updateRow('slot_templates', id, values)
      await setTemplateGivers(id, givers)
      onSaved()
    } catch (e) { setErr((e as Error).message); setBusy(false) }
  }

  async function remove() {
    if (!template || !confirm('Delete this recurring slot? Past seasons are not affected.')) return
    setBusy(true)
    try { await deleteRow('slot_templates', template.id); onSaved() } catch (e) { setErr((e as Error).message); setBusy(false) }
  }

  return (
    <Sheet title={template ? 'Edit recurring slot' : 'New recurring slot'} onClose={onClose}>
      <div className="space-y-4">
        <label className="block"><span className="mb-1 block text-sm font-medium text-stone-600">Group</span>
          <select className={inputCls} value={f.group_id} onChange={(e) => setF({ ...f, group_id: e.target.value })}>
            {[...ref.groups.values()].map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
        <label className="block"><span className="mb-1 block text-sm font-medium text-stone-600">For</span>
          <select className={inputCls} value={f.recipient_id} onChange={(e) => setF({ ...f, recipient_id: e.target.value })}>
            <option value="">{isDraw ? '🎲 Drawn cousin (picked each year)' : 'Choose…'}</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.role})</option>)}
          </select>
        </label>
        <label className="block"><span className="mb-1 block text-sm font-medium text-stone-600">Slot name</span>
          <input className={inputCls} list="slot-names" value={f.slot_name} onChange={(e) => setF({ ...f, slot_name: e.target.value })} />
          <datalist id="slot-names">{slotNames.map((n) => <option key={n} value={n} />)}</datalist>
        </label>
        <div><span className="mb-1 block text-sm font-medium text-stone-600">From</span>
          <PersonChips people={giverPool} value={givers} onChange={setGivers} />
          {!allGivers && <button className={`${linkBtn} mt-2`} onClick={() => setAllGivers(true)}>Show everyone</button>}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} className="h-4 w-4" />
          Include in new seasons (untick to pause without deleting)
        </label>
        <ErrorText>{err}</ErrorText>
        <div className="flex items-center justify-between pt-2">
          <div className="flex gap-2">
            <button disabled={busy} className={primaryBtn} onClick={save}>Save</button>
            <button className={secondaryBtn} onClick={onClose}>Cancel</button>
          </div>
          {template && <button className={dangerLink} onClick={remove}>Delete</button>}
        </div>
      </div>
    </Sheet>
  )
}
