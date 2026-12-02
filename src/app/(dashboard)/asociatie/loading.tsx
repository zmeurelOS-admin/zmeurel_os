import { DashboardSkeleton } from '@/components/app/ModuleSkeletons'
import { Incarcare } from '@/components/kit'

export default function Loading() {
  return (
    <Incarcare varianta="panou" eticheta="Se încarcă">
      <div className="mx-auto w-full max-w-5xl p-4 sm:px-3">
        <DashboardSkeleton />
      </div>
    </Incarcare>
  )
}
