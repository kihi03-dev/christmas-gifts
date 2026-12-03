import { Link } from 'react-router-dom'
import Page from '../components/Page'
import { BasicsCard, DeadlinesCard, DrawsCard, OneOffsCard } from '../components/SeasonCards'
import { linkBtn } from '../components/ui'
import { useSeason } from '../lib/season'

/** Settings for the current season: dates, deadlines, one-offs and cousin draws. */
export default function SeasonSettings() {
  const { active, loading } = useSeason()
  if (loading) return <Page title="Season"><p className="text-stone-400">Loading…</p></Page>
  if (!active) return <Page title="Season"><Link to="/new-season" className="underline">Start a season</Link></Page>
  return (
    <Page title={`Christmas ${active.year}`} actions={<Link to="/setup" className={linkBtn}>Back</Link>}>
      <BasicsCard season={active} />
      <DrawsCard season={active} />
      <OneOffsCard season={active} />
      <DeadlinesCard season={active} />
    </Page>
  )
}
