import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'

export default function Page({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  const inSetup = useLocation().pathname.startsWith('/setup')
  return (
    <div className="mx-auto max-w-6xl px-4 py-5 md:px-8 md:py-8">
      <header className="mb-5 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-pine-800">{title}</h1>
        <div className="flex items-center gap-2">
          {actions}
          {/* Phone: Setup lives behind this gear (the bottom bar has To do instead). */}
          {!inSetup && <Link to="/setup" aria-label="Setup" className="rounded-full p-1.5 text-xl leading-none text-stone-500 active:bg-stone-100 md:hidden">⚙️</Link>}
        </div>
      </header>
      {children}
    </div>
  )
}
