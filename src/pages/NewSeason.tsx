import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Page from '../components/Page'
import { DeadlinesCard, DrawsCard, OneOffsCard } from '../components/SeasonCards'
import { Card, ErrorText, inputCls, linkBtn, primaryBtn, secondaryBtn } from '../components/ui'
import { startSeason } from '../lib/newSeason'
import { useSeason } from '../lib/season'
import { saveSeasonBasics } from '../lib/seasonEdit'

const STEPS = ['Dates', 'Deadlines', 'One-offs', 'Cousin draws', 'Done']

/** Guided start of a new Christmas. Step 1 creates the season; later steps edit it live. */
export default function NewSeason() {
  const { seasons, active, slots, reload } = useSeason()
  const navigate = useNavigate()
  const nextYear = Math.max(new Date().getFullYear(), ...seasons.map((s) => s.year + 1))
  const [step, setStep] = useState(0)
  const [f, setF] = useState({ year: nextYear, shop_by: '', wrap_by: `${nextYear}-12-23`, budget: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function create() {
    if (seasons.some((s) => s.year === f.year)) return setErr(`Christmas ${f.year} already exists.`)
    setBusy(true); setErr(null)
    try {
      const id = await startSeason(f.year, seasons)
      await saveSeasonBasics(id, { shop_by: f.shop_by || null, wrap_by: f.wrap_by || null, budget: f.budget ? Number(f.budget) : null })
      await reload()
      setStep(1)
    } catch (e) { setErr((e as Error).message) }
    finally { setBusy(false) }
  }

  const label = 'mb-1 block text-sm font-medium text-stone-600'
  const nav = (
    <div className="mt-2 flex justify-between">
      <button className={secondaryBtn} onClick={() => setStep(step - 1)} disabled={step <= 1}>Back</button>
      <button className={primaryBtn} onClick={() => setStep(step + 1)}>{step === 3 ? 'Finish' : 'Next'}</button>
    </div>
  )

  return (
    <Page title={step === 0 ? 'Start a new Christmas' : `Christmas ${active?.year ?? f.year}`}
      actions={<Link to="/setup" className={linkBtn}>{step === 0 ? 'Cancel' : 'Close'}</Link>}>
      <ol className="mb-5 flex gap-1 text-xs">
        {STEPS.map((s, i) => (
          <li key={s} className={`flex-1 rounded-full px-2 py-1 text-center ${i === step ? 'bg-pine-800 text-white' : i < step ? 'bg-pine-100 text-pine-800' : 'bg-stone-100 text-stone-500'}`}>{s}</li>
        ))}
      </ol>

      {step === 0 && (
        <Card title="When is everything due?" desc="This creates every recurring slot and carries last year's unchosen ideas forward. You can change dates later.">
          <div className="grid gap-3 sm:grid-cols-2">
            <label><span className={label}>Year</span><input type="number" className={inputCls} value={f.year} onChange={(e) => setF({ ...f, year: Number(e.target.value) })} /></label>
            <label><span className={label}>Budget (optional)</span><input type="number" min="0" placeholder="$" className={inputCls} value={f.budget} onChange={(e) => setF({ ...f, budget: e.target.value })} /></label>
            <label><span className={label}>Done shopping by</span><input type="date" className={inputCls} value={f.shop_by} onChange={(e) => setF({ ...f, shop_by: e.target.value })} /></label>
            <label><span className={label}>Everything wrapped by</span><input type="date" className={inputCls} value={f.wrap_by} onChange={(e) => setF({ ...f, wrap_by: e.target.value })} /></label>
          </div>
          <ErrorText>{err}</ErrorText>
          <button disabled={busy} className={`${primaryBtn} mt-4`} onClick={create}>{busy ? 'Creating slots…' : `Create Christmas ${f.year}`}</button>
        </Card>
      )}
      {step === 1 && active && <><DeadlinesCard season={active} />{nav}</>}
      {step === 2 && active && <><OneOffsCard season={active} />{nav}</>}
      {step === 3 && active && <><DrawsCard season={active} />{nav}</>}
      {step === 4 && active && (
        <Card title={`🎄 Christmas ${active.year} is ready`} desc={`${slots.length} slots are waiting for ideas. You can change any of this later in Setup → Season settings.`}>
          <button className={primaryBtn} onClick={() => navigate('/gifts')}>Go to gifts</button>
        </Card>
      )}
    </Page>
  )
}
