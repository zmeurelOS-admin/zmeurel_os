import { Skeleton } from '@/components/ui/skeleton'
import { Incarcare } from '@/components/kit'

export default function Loading() {
  return (
    <Incarcare varianta="fisa" eticheta="Se încarcă">
      <div className="mx-auto w-full max-w-5xl space-y-4 p-4 sm:px-3">
        <Skeleton className="h-8 w-1/2 rounded-lg" />
        <Skeleton className="h-4 w-1/3 rounded-md" />
        <Skeleton className="h-36 w-full rounded-2xl" />
        <Skeleton className="h-36 w-full rounded-2xl" />
      </div>
    </Incarcare>
  )
}
