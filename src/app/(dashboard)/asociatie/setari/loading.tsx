import { FormPageSkeleton } from '@/components/app/FormSkeleton'
import { Incarcare } from '@/components/kit'

export default function Loading() {
  return (
    <Incarcare varianta="setari" eticheta="Se încarcă">
      <div className="mx-auto w-full max-w-3xl p-4 sm:px-3">
        <FormPageSkeleton fieldCount={4} />
      </div>
    </Incarcare>
  )
}
