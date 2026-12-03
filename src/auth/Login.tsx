import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    const { error } =
      mode === 'signin'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password })
    setBusy(false)
    if (error) setMessage(error.message)
    else if (mode === 'signup')
      setMessage('Account created. If Supabase asks you to confirm your email, click the link it sent, then sign in.')
  }

  return (
    <div className="min-h-full flex items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm bg-white rounded-2xl shadow-sm border border-stone-200 p-6 space-y-4">
        <div className="text-center">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="w-14 h-14 mx-auto" />
          <h1 className="mt-3 text-xl font-semibold text-pine-800">Christmas Gifts</h1>
          <p className="text-sm text-stone-500">{mode === 'signin' ? 'Sign in to continue' : 'Create your account (one time only)'}</p>
        </div>
        <label className="block">
          <span className="text-sm font-medium">Email</span>
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-pine-600" />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Password</span>
          <input type="password" required minLength={8} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            value={password} onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-pine-600" />
        </label>
        {message && <p className="text-sm text-berry-600">{message}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-pine-800 text-white font-medium py-2.5 disabled:opacity-60">
          {busy ? 'Working…' : mode === 'signin' ? 'Sign in' : 'Create account'}
        </button>
        <button type="button" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setMessage(null) }}
          className="w-full text-sm text-stone-500 underline">
          {mode === 'signin' ? 'First time? Create your account' : 'Already have an account? Sign in'}
        </button>
      </form>
    </div>
  )
}
