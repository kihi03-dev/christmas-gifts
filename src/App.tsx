import { HashRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthProvider'
import Login from './auth/Login'
import Layout from './components/Layout'
import { isConfigured } from './lib/supabase'
import { SeasonProvider } from './lib/season'
import Gifts from './pages/Gifts'
import SlotDetail from './pages/SlotDetail'
import History from './pages/History'
import Ideas from './pages/Ideas'
import NewSeason from './pages/NewSeason'
import SeasonSettings from './pages/SeasonSettings'
import Setup from './pages/Setup'
import Shopping from './pages/Shopping'
import Today from './pages/Today'
import Todos from './pages/Todos'
import SetupLists from './pages/SetupLists'
import SetupPeople from './pages/SetupPeople'
import SetupRecurring from './pages/SetupRecurring'

function NotConfigured() {
  return (
    <div className="min-h-full flex items-center justify-center p-6">
      <div className="max-w-md rounded-2xl border border-stone-200 bg-white p-6 text-sm">
        <h1 className="text-lg font-semibold text-pine-800">Almost there</h1>
        <p className="mt-2">
          The app isn't connected to Supabase yet. Copy <code>.env.example</code> to <code>.env.local</code>,
          fill in your project URL and anon key, then restart the app.
        </p>
      </div>
    </div>
  )
}

function Routed() {
  const { session, loading } = useAuth()
  if (loading) return <div className="p-8 text-stone-400">Loading…</div>
  if (!session) return <Login />
  return (
    // HashRouter keeps deep links working on GitHub Pages (no server-side routing).
    <SeasonProvider>
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Today />} />
          <Route path="gifts" element={<Gifts />} />
          <Route path="ideas" element={<Ideas />} />
          <Route path="slot/:id" element={<SlotDetail />} />
          <Route path="todos" element={<Todos />} />
          <Route path="shopping" element={<Shopping />} />
          <Route path="setup" element={<Setup />} />
          <Route path="history" element={<History />} />
          <Route path="season" element={<SeasonSettings />} />
          <Route path="new-season" element={<NewSeason />} />
          <Route path="setup/people" element={<SetupPeople />} />
          <Route path="setup/recurring" element={<SetupRecurring />} />
          <Route path="setup/lists" element={<SetupLists />} />
        </Route>
      </Routes>
    </HashRouter>
    </SeasonProvider>
  )
}

export default function App() {
  if (!isConfigured) return <NotConfigured />
  return (
    <AuthProvider>
      <Routed />
    </AuthProvider>
  )
}
