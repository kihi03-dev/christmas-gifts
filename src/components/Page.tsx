import type { ReactNode } from 'react'

export default function Page({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-5 md:px-8 md:py-8">
      <header className="mb-5 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-pine-800">{title}</h1>
        {actions}
      </header>
      {children}
    </div>
  )
}
