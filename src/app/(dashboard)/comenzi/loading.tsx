import { EntityListSkeleton } from '@/components/app/ListSkeleton'
import { Incarcare } from '@/components/kit'

export default function Loading() {
  return (
    <Incarcare varianta="lista" eticheta="Se încarcă">
      <div className="mx-auto w-full max-w-[980px] px-4 py-3 sm:px-3 sm:py-4 lg:max-w-[1320px]">
        <EntityListSkeleton />
      </div>
    </Incarcare>
  )
}
