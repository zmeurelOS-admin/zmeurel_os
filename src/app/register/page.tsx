import { redirect } from 'next/navigation'

/** `/register` = contul nou. Parametrii din adresă (ex. `utm_*` din reclamă) merg mai departe (promptul 50). */
export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const query = new URLSearchParams()
  for (const [cheie, valoare] of Object.entries(await searchParams)) {
    for (const item of Array.isArray(valoare) ? valoare : [valoare]) {
      if (item !== undefined) query.append(cheie, item)
    }
  }
  query.set('mode', 'register')
  redirect(`/login?${query.toString()}`)
}
