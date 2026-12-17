import { NavLink, Outlet } from 'react-router-dom'

const tabs = [
  { to: '/', label: 'Today', icon: '☀️' },
  { to: '/gifts', label: 'Gifts', icon: '🎁' },
  { to: '/ideas', label: 'Ideas', icon: '💡' },
  { to: '/todos', label: 'To do', icon: '☑️' },
  { to: '/shopping', label: 'Shopping', icon: '🛒' },
  { to: '/setup', label: 'Setup', icon: '⚙️', desktopOnly: true },
]

/** Phone: content + bottom tab bar. Computer (md+): left sidebar + wide content. */
export default function Layout() {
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

      <main className="h-full overflow-y-auto pb-20 md:flex-1 md:pb-0">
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
