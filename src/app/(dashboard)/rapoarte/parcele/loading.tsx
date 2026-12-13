import { Incarcare } from '@/components/kit'

export default function Loading() {
  return (
    <Incarcare varianta="panou" eticheta="Se încarcă profitul pe parcele">
      <div className="mx-auto w-full max-w-modul space-y-3 p-4" aria-busy="true" aria-label="Se încarcă profitul pe parcele">
        <div className="h-touch animate-pulse rounded-box bg-surface-muted" />
        <div className="h-36 animate-pulse rounded-card bg-surface-muted" />
        <div className="h-36 animate-pulse rounded-card bg-surface-muted" />
      </div>
    </Incarcare>
  )
}
