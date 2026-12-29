export function Spinner() {
  return <span className="spinner" aria-hidden="true" />
}

export function SyncStatus({ active }: { active: boolean }) {
  if (!active) return null
  return (
    <p className="sync-status" role="status">
      <Spinner />
      Updating…
    </p>
  )
}
