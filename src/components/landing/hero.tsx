import Image from 'next/image'

import { kitFocus, kitText } from '@/components/kit'
import { ButoaneIncepe } from '@/components/landing/butoane-incepe'
import { CAPTURI } from '@/components/landing/capturi-date'
import { LinkCuSursa } from '@/components/masurare/LinkCuSursa'
import { cn } from '@/lib/utils'

/** Titlul, contul nou, demo-ul, „Am deja cont” și prima captură (singura imagine încărcată imediat). */
export function Hero() {
  const prima = CAPTURI[0]
  return (
    <section aria-labelledby="titlu-pagina" className="px-4 pb-6 pt-8 md:pt-14">
      <div className="mx-auto grid w-full max-w-3xl gap-8 md:grid-cols-[1.1fr_0.9fr] md:items-center">
        <div className="space-y-4">
          <h1 id="titlu-pagina" className="text-[34px] font-extrabold leading-[1.08] tracking-[-0.03em] text-fg md:text-[44px]">
            Ferma ta, pe telefon. Fără hârtii.
          </h1>
          <p className={cn(kitText.base, 'text-fg-muted')}>
            Notezi recoltele, comenzile, livrările și tratamentele în câteva secunde. Vezi cât produci, cât vinzi și cât câștigi.
          </p>
          <ButoaneIncepe className="pt-1" />
          <p className={cn(kitText.secondary, 'text-fg-muted')}>
            <LinkCuSursa href="/login" className={cn('inline-flex min-h-touch items-center rounded-control font-bold text-primary underline', kitFocus)}>
              Am deja cont
            </LinkCuSursa>
          </p>
          <p className={cn(kitText.helper, 'text-fg-muted')}>Gratuit cât e în beta · făcut de un fermier din Văratec, Suceava</p>
        </div>
        <figure className="mx-auto w-full max-w-[280px]">
          <div className="overflow-hidden rounded-card border border-border bg-surface shadow-2">
            <Image
              src={prima.src}
              alt={prima.alt}
              width={prima.width}
              height={prima.height}
              priority
              sizes="280px"
              className="h-auto w-full"
            />
          </div>
          <figcaption className={cn(kitText.helper, 'mt-2 text-center text-fg-muted')}>{prima.titlu}</figcaption>
        </figure>
      </div>
    </section>
  )
}
