'use client'

import { useRouter } from 'next/navigation'
import { Tag } from 'lucide-react'

import { ListRow, adaptiv } from '@/components/kit'
import { formatKg } from '@/lib/format-ro'
import { LINK_FARA_PRET, vanzariDinAn, vanzariFaraBani, type ComandaDePret, type VanzareDePret } from '@/lib/vanzari/fara-pret'
import { cn } from '@/lib/utils'

export interface VanzariFaraPretAcasaProps {
  /** Vânzările și comenzile (pentru felul lor); `undefined` cât se încarcă, ca să nu apară o cifră greșită. */
  vanzari: readonly VanzareDePret[] | undefined
  comenzi: readonly ComandaDePret[] | undefined
  /** Ziua de azi în București (`YYYY-MM-DD`); `null` până se știe. */
  azi: string | null
  /** Doar proprietarul vede banii. */
  proprietar: boolean
}

/**
 * Rândul din Acasă (promptul 38-financiar, §1): „X kg vândute fără preț” (vânzări de corectat) sau, dacă nu sunt,
 * „X kg date fără bani în <anul acesta>” (cadou, consum propriu, pierdere). Cifra „fără preț” e cea din Vânzări →
 * „Fără bani” (promptul 41: aceeași funcție, cu vânzările fără comandă, din orice an). Doar pentru proprietar și doar
 * dacă există; atins, deschide lista din Vânzări, unde fiecare are „Pune prețul”.
 */
export function VanzariFaraPretAcasa({ vanzari, comenzi, azi, proprietar }: VanzariFaraPretAcasaProps) {
  const router = useRouter()
  if (!proprietar || !azi || !vanzari || !comenzi) return null
  const an = azi.slice(0, 4)
  const kgFaraPret = vanzariFaraBani(vanzari, comenzi).faraPret.kg
  const faraPret = kgFaraPret > 0
  const kgGratuite = faraPret ? 0 : vanzariFaraBani(vanzariDinAn(vanzari, an), comenzi).gratuite.kg
  if (!faraPret && kgGratuite <= 0) return null

  const titlu = faraPret ? `${formatKg(kgFaraPret)} vândute fără preț` : `${formatKg(kgGratuite)} date fără bani în ${an}`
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
