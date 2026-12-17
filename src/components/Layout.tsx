import { useEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'

const tabs = [
  { to: '/', label: 'Today', icon: '☀️' },
  { to: '/gifts', label: 'Gifts', icon: '🎁' },
  { to: '/ideas', label: 'Ideas', icon: '💡' },
  { to: '/todos', label: 'To do', icon: '☑️' },
  { to: '/shopping', label: 'Shopping', icon: '🛒' },
  { to: '/setup', label: 'Setup', icon: '⚙️', desktopOnly: true },
]

/** Phone: content + bottom tab bar. Computer (md+): left sidebar + wide content. */
/** Tab pages remember how far down you'd scrolled; everything else (a slot, Setup pages) opens at the top. */
const REMEMBER = ['/', '/gifts', '/ideas', '/todos', '/shopping']

export default function Layout() {
  const main = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  const remember = REMEMBER.includes(pathname)
  const key = `scroll.${pathname}`

  // Restore on arrival. Content can take a moment to reach full height, so retry for up to ~1s.
  useEffect(() => {
    const el = main.current
    if (!el) return
    const want = remember ? Number(localStorage.getItem(key)) || 0 : 0
    let tries = 0, frame = 0
    const step = () => {
      el.scrollTop = want
      if (Math.abs(el.scrollTop - want) > 2 && ++tries < 60) frame = requestAnimationFrame(step)
    }
    step()
    const stop = () => cancelAnimationFrame(frame) // the user started scrolling: stop fighting them
    el.addEventListener('touchstart', stop, { passive: true }); el.addEventListener('wheel', stop, { passive: true })
    return () => { stop(); el.removeEventListener('touchstart', stop); el.removeEventListener('wheel', stop) }
  }, [pathname])

  const onScroll = () => { if (remember && main.current) localStorage.setItem(key, String(Math.round(main.current.scrollTop))) }

  return (
    <div className="h-full md:flex">
      <aside className="hidden md:flex md:w-56 md:flex-col md:border-r md:border-stone-200 md:bg-white">
        <div className="flex items-center gap-2 px-5 py-5">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="w-8 h-8" />
          <span className="font-semibold text-pine-800">Christmas Gifts</span>
        </div>
        <nav className="flex flex-col gap-1 px-3">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive ? 'bg-pine-50 text-pine-800' : 'text-stone-600 hover:bg-stone-50'}`}>
              <span aria-hidden>{t.icon}</span>{t.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <main ref={main} onScroll={onScroll} className="h-full overflow-y-auto pb-20 md:flex-1 md:pb-0">
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        {tabs.filter((t) => !t.desktopOnly).map((t) => (
          <NavLink key={t.to} to={t.to} end={t.to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center py-2 text-xs font-medium ${isActive ? 'text-pine-800' : 'text-stone-500'}`}>
            <span className="text-xl" aria-hidden>{t.icon}</span>{t.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
