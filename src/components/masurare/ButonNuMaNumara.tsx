'use client'

import { useSyncExternalStore } from 'react'

import { Button, kitText } from '@/components/kit'
import { abonareRefuz, esteRefuzata, nuMaNumara } from '@/lib/masurare/trimite'
import { cn } from '@/lib/utils'

/** Singurul buton despre numărare, în Confidențialitate (promptul 50). */
export function ButonNuMaNumara() {
  const refuzata = useSyncExternalStore(abonareRefuz, esteRefuzata, () => false)

  if (refuzata) {
    return (
      <p role="status" className={cn(kitText.secondary, 'font-bold text-fg')}>
        Nu mai numărăm vizitele din browserul ăsta.
      </p>
    )
  }
  return (
    <Button type="button" variant="neutral" size="touch" className="w-full" onClick={nuMaNumara}>
      Nu mă număra
    </Button>
  )
}
