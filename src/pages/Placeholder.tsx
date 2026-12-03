import Page from '../components/Page'

export default function Placeholder({ title, phase }: { title: string; phase: number }) {
  return (
    <Page title={title}>
      <p className="rounded-xl border border-dashed border-stone-300 bg-white p-6 text-stone-500">
        Coming in phase {phase}.
      </p>
    </Page>
  )
}
