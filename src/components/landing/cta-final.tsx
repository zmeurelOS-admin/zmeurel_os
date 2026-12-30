import { kitText } from '@/components/kit'
import { ButoaneIncepe } from '@/components/landing/butoane-incepe'
import { SectionShell, SectionTitle } from '@/components/landing/landing-shared'
import { cn } from '@/lib/utils'

/** Finalul primei pagini (promptul 50): aceleași două drumuri ca sus. */
export function CtaFinal() {
  return (
    <SectionShell label="Începe acum" className="pt-0 md:pt-0">
      <SectionTitle>Începe cu ferma ta</SectionTitle>
      <p className={cn(kitText.secondary, 'mt-1 text-fg-muted')}>Gratuit cât e în beta.</p>
      <ButoaneIncepe className="mt-4" />
    </SectionShell>
  )
}
