import { OrderCardsSkeleton } from '@/components/app/ModuleSkeletons'
import { Incarcare } from '@/components/kit'

export default function Loading() {
  return (
    <Incarcare varianta="lista" eticheta="Se încarcă">
      <div className="mx-auto w-full max-w-5xl p-4 sm:px-3">
        <OrderCardsSkeleton />
      </div>
    </Incarcare>
  )
}
