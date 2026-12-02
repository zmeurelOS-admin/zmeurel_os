import { TableCardsSkeleton } from '@/components/app/ModuleSkeletons'
import { Incarcare } from '@/components/kit'

export default function Loading() {
  return (
    <Incarcare varianta="lista" eticheta="Se încarcă">
      <div className="mx-auto w-full max-w-4xl p-4 sm:px-3 lg:max-w-7xl">
        <TableCardsSkeleton />
      </div>
    </Incarcare>
  )
}
