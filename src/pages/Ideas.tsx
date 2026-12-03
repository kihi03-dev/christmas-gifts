import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ItemSheet from '../components/ItemSheet'
import Page from '../components/Page'
import { chipCls } from '../components/ui'
import { useStored } from '../lib/hooks'
import { photoUrl } from '../lib/photos'
import { useSeason } from '../lib/season'
import type { Item } from '../lib/types'

const ANYONE = '__anyone'
const UNTAGGED = '__untagged'

/** Inbox for ideas not yet assigned to a slot, with optional "maybe for" tags. */
export default function Ideas() {
  const { ref, active, items, loading } = useSeason()
  const [open, setOpen] = useState<Item | 'new' | null>(null)
  const [who, setWho] = useStored<string>('ideas.who', ANYONE)
  if (loading) return <Page title="Ideas"><p className="text-stone-400">Loading…</p></Page>
  if (!active || !ref) return <Page title="Ideas"><Link to="/setup" className="underline">Start a season first</Link></Page>

  const inbox = items.filter((i) => i.status === 'idea' && i.slot_ids.length === 0)
  const tagged = [...new Set(inbox.flatMap((i) => i.maybe_for ?? []))]
  // Kids always offered as filters; anyone else only once an idea is tagged for them.
  const filterPeople = [...ref.people.values()]
    .filter((p) => !p.retired && (p.role === 'Kid' || tagged.includes(p.id)))
  const shown = inbox.filter((i) =>
    who === ANYONE ? true : who === UNTAGGED ? !(i.maybe_for ?? []).length : (i.maybe_for ?? []).includes(who))

  return (
    <Page title="Ideas"
      actions={<button onClick={() => setOpen('new')} className="rounded-lg bg-pine-800 px-4 py-2 font-medium text-white">+ New idea</button>}>
      <p className="-mt-3 mb-4 text-sm text-stone-500">
        Jot ideas down now, assign them to someone’s gift slot later. {inbox.length} in the inbox.
      </p>

      {inbox.length > 0 && (
        <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
          <button className={`shrink-0 ${chipCls(who === ANYONE)}`} onClick={() => setWho(ANYONE)}>Everyone</button>
          {filterPeople.map((p) => (
            <button key={p.id} className={`shrink-0 ${chipCls(who === p.id)}`} onClick={() => setWho(p.id)}>
              Maybe {p.name} · {inbox.filter((i) => (i.maybe_for ?? []).includes(p.id)).length}
            </button>
          ))}
          <button className={`shrink-0 ${chipCls(who === UNTAGGED)}`} onClick={() => setWho(UNTAGGED)}>No one yet</button>
        </div>
      )}

      {inbox.length === 0 && (
        <button onClick={() => setOpen('new')}
          className="w-full rounded-xl border-2 border-dashed border-pine-600 bg-white p-8 text-center text-pine-700">
          <span className="block text-3xl">💡</span>
          <span className="mt-2 block font-medium">Got an idea but not sure who it’s for?</span>
          <span className="block text-sm text-stone-500">Tap to save it here.</span>
        </button>
      )}
      {inbox.length > 0 && shown.length === 0 && <p className="text-stone-500">No ideas tagged that way yet.</p>}

      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((i) => <IdeaTile key={i.id} item={i} onOpen={() => setOpen(i)} />)}
      </ul>

      {open && <ItemSheet item={open === 'new' ? null : open} slot={null} onClose={() => setOpen(null)} />}
    </Page>
  )
}

function IdeaTile({ item, onOpen }: { item: Item; onOpen: () => void }) {
  const { ref } = useSeason()
  const [thumb, setThumb] = useState<string | null>(null)
  useEffect(() => { if (item.photo_path) photoUrl(item.photo_path).then(setThumb) }, [item.photo_path])
  const maybe = (item.maybe_for ?? []).map((id) => ref?.people.get(id)?.name).filter(Boolean)
  return (
    <li>
      <button onClick={onOpen} className="flex w-full items-center gap-3 rounded-xl border border-stone-200 bg-white p-3 text-left active:bg-stone-50">
        {thumb
          ? <img src={thumb} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
          : <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-2xl">💡</span>}
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{item.title}</span>
          <span className="block truncate text-xs text-stone-500">
            {[maybe.length ? `maybe ${maybe.join(' or ')}` : null, item.link && '🔗', item.notes && '📝',
              item.carried_from_year && `↩ from ${item.carried_from_year}`].filter(Boolean).join(' · ')}
          </span>
        </span>
        <span className="text-stone-300">›</span>
      </button>
    </li>
  )
}
