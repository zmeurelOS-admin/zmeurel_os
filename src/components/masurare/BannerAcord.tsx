'use client'

import { usePathname } from 'next/navigation'
import { useCallback, useState, useSyncExternalStore } from 'react'

import { Button, kitText } from '@/components/kit'
import { LinkCuSursa } from '@/components/masurare/LinkCuSursa'
import { esteHostExtrasezon } from '@/app/comanda/magazin'
import { pixelConfigurat } from '@/lib/marketing/pixel'
import { MASURARE_CERE_ACORD, scrieAcord, type Acord, type TipAcord } from '@/lib/masurare/acord'
import { estePaginaPublica } from '@/lib/masurare/evenimente'
import { cn } from '@/lib/utils'

import { useAcord } from './useAcord'

const INTREBARI: Record<TipAcord, { titlu: string; text: string }> = {
  masurare: {
    titlu: 'Ne lași să numărăm vizitele?',
    text: 'Ca să știm ce reclamă merge. Fără nume și fără email.',
  },
  marketing: {
    titlu: 'Reclama de la Facebook',
    text: 'Ne lași să folosim un cookie de la Meta, ca reclama să ajungă la fermieri?',
  },
}

/** Ce mai e de ales. Măsurarea se întreabă doar cât cere acord; Meta doar cu pixelul configurat. */
export function intrebariRamase(acord: Acord, cereAcord: boolean, cuPixel: boolean): TipAcord[] {
  const ramase: TipAcord[] = []
  if (cereAcord && !acord.masurare) ramase.push('masurare')
  if (cuPixel && !acord.marketing) ramase.push('marketing')
  return ramase
}

const faraAbonare = () => () => {}

/**
 * Întrebarea de acord, jos, doar pe paginile publice (promptul 50). „Refuz” și „Accept” arată la fel; fără răspuns
 * înseamnă refuz.
 */
export function BannerAcord() {
  const pathname = usePathname()
  const acord = useAcord()
  const hostPropriu = useSyncExternalStore(
    faraAbonare,
    () => !esteHostExtrasezon(window.location.hostname),
    () => false,
  )
  const [inaltime, setInaltime] = useState(0)
  const masoara = useCallback((nod: HTMLElement | null) => {
    if (!nod) return
    const observator = new ResizeObserver(() => setInaltime(nod.offsetHeight))
    observator.observe(nod)
    return () => observator.disconnect()
  }, [])

  if (!acord || !hostPropriu || !estePaginaPublica(pathname)) return null
  const ramase = intrebariRamase(acord, MASURARE_CERE_ACORD, pixelConfigurat())
  if (ramase.length === 0) return null

  return (
    <>
      {/* Loc la capătul paginii, ca nimic să nu rămână sub bandă. */}
      <div aria-hidden style={{ height: inaltime }} />
      <section
        ref={masoara}
        aria-label="Acordul tău"
        data-testid="banner-acord"
        className="fixed inset-x-0 bottom-0 z-nav border-t border-border bg-surface px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-2"
      >
        <div className="mx-auto flex w-full max-w-md flex-col gap-3">
          {ramase.map((tip) => (
            <div key={tip} role="group" aria-label={INTREBARI[tip].titlu} className="flex flex-col gap-2">
              <p className={cn(kitText.secondary, 'text-fg-muted')}>
                <span className="font-bold text-fg">{INTREBARI[tip].titlu}</span> {INTREBARI[tip].text}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" variant="neutral" size="touch" onClick={() => scrieAcord(tip, 'nu')}>
                  Refuz
                </Button>
                <Button type="button" variant="neutral" size="touch" onClick={() => scrieAcord(tip, 'da')}>
                  Accept
                </Button>
              </div>
            </div>
          ))}
          <p className={cn(kitText.helper, 'text-fg-muted')}>
            <LinkCuSursa href="/confidentialitate#alegeri" className="inline-flex min-h-touch items-center font-semibold text-primary underline">
              Ce se numără și cum te răzgândești
            </LinkCuSursa>
          </p>
        </div>
      </section>
    </>
  )
}
