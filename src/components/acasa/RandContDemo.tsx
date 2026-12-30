'use client'

import { Sprout } from 'lucide-react'

import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import { ListRow } from '@/components/kit'
import { esteEmailDemo } from '@/lib/auth/domenii-ascunse'
import { cuSursa } from '@/lib/masurare/intrare'

/**
 * „Îți place? Fă-ți contul tău” (promptul 50): doar în demo, sus în Acasă, pe telefon și pe desktop. Deschide
 * formularul de cont nou cu o pagină nouă (memoria demo-ului nu merge mai departe); demo-ul rămâne deschis până
 * la crearea contului.
 */
export function RandContDemo() {
  const { email } = useDashboardAuth()
  if (!esteEmailDemo(email)) return null

  return (
    <ListRow
      avatar={false}
      leading={
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary lg:size-8 [&_svg]:size-5" aria-hidden>
          <Sprout />
        </span>
      }
      title="Îți place? Fă-ți contul tău"
      detail="Gratuit cât e în beta. Începi cu ferma ta, fără datele din demo."
      // Pagină nouă, intenționat: memoria aplicației (tenantul demo, React Query) nu merge mai departe.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      onClick={() => window.location.assign(cuSursa('/login?mode=register'))}
    />
  )
}
