'use client'

import { useRouter } from 'next/navigation'
import { Tag } from 'lucide-react'

import { ListRow, adaptiv } from '@/components/kit'
import { formatKg } from '@/lib/format-ro'
import { LINK_FARA_PRET, randuriDinComenziLivrate, sumarFaraPret } from '@/lib/vanzari/fara-pret'
import { cn } from '@/lib/utils'

type ComandaLivrata = Parameters<typeof randuriDinComenziLivrate>[0][number] & {
  data_livrare?: string | null
  data_comanda?: string | null
}

export interface VanzariFaraPretAcasaProps {
  comenzi: readonly ComandaLivrata[]
  /** Ziua de azi în București (`YYYY-MM-DD`); `null` până se știe. */
  azi: string | null
  /** Doar proprietarul vede banii. */
  proprietar: boolean
}

/**
 * Rândul din Acasă (promptul 38-financiar, §1): „X kg vândute fără preț” (vânzări de corectat) sau, dacă nu sunt,
 * „X kg date fără bani anul acesta” (cadou, consum propriu, pierdere). Doar pentru proprietar, doar pe anul curent
 * și doar dacă există; atins, deschide lista din Vânzări, unde fiecare are „Pune prețul”.
 */
export function VanzariFaraPretAcasa({ comenzi, azi, proprietar }: VanzariFaraPretAcasaProps) {
  const router = useRouter()
  if (!proprietar || !azi) return null
  const an = azi.slice(0, 4)
  const dinAn = comenzi.filter((comanda) => String(comanda.data_livrare ?? comanda.data_comanda ?? '').startsWith(an))
  const sumar = sumarFaraPret(randuriDinComenziLivrate(dinAn))
  const faraPret = sumar.faraPret.kg > 0
  if (!faraPret && sumar.gratuit.kg <= 0) return null

  const titlu = faraPret ? `${formatKg(sumar.faraPret.kg)} vândute fără preț` : `${formatKg(sumar.gratuit.kg)} date fără bani în ${an}`
  const detaliu = faraPret
    ? 'Nu intră la venituri · pune prețul'
    : 'Cadou, consum propriu, pierdere · verifică lista'
  return (
    <ListRow
      avatar={false}
      leading={
        <span
          className={cn(
            'flex size-11 shrink-0 items-center justify-center rounded-full [&_svg]:size-5',
            adaptiv.randCerc,
            faraPret ? 'bg-warning-bg text-warning-text' : 'bg-surface-muted text-fg-muted',
          )}
          aria-hidden
        >
          <Tag />
        </span>
      }
      title={titlu}
      detail={detaliu}
      aria-label={`${titlu}. ${detaliu}. Vezi lista în Vânzări`}
      onClick={() => router.push(LINK_FARA_PRET)}
    />
  )
}
