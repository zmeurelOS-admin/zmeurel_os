'use client'

/** Calculul unei parcele pe un an (promptul 44, §2): foaia de pe telefon, din Rapoarte și din fișa parcelei. */
import { BottomSheet, SummaryList, SummaryRow, kitTextAdaptiv as kitText } from '@/components/kit'
import { formatKg, formatLei, formatNumber } from '@/lib/format-ro'
import { ETICHETA_IMPARTIRE, regulaProfit, type ImpartireComune, type RandCuComune } from '@/lib/rapoarte/profit-parcela'
import { cn } from '@/lib/utils'

export const leiCuSemn = (valoare: number) => (valoare < 0 ? `− ${formatLei(Math.abs(valoare))}` : formatLei(valoare))
const scade = (valoare: number) => (valoare > 0 ? `− ${formatLei(valoare)}` : formatLei(0))

export function CalculParcela({
  rand,
  an,
  impartire = 'nu',
  comune = 0,
  onClose,
}: {
  /** `null` = foaia e închisă. */
  rand: RandCuComune | null
  an: number | string
  impartire?: ImpartireComune
  /** Comunele neîmpărțite ale anului (scrise sub calcul). */
  comune?: number
  onClose: () => void
}) {
  if (!rand) return null
  return (
    <BottomSheet open onOpenChange={(open) => (open ? undefined : onClose())} title={`${rand.nume} · ${an}`} description="Rezultat estimat, din ce e notat în caiet.">
      <div className="space-y-3">
        <SummaryList>
          <SummaryRow label="Recoltat" value={formatKg(rand.kg)} />
          {rand.kgPePlanta !== null ? (
            <SummaryRow label="Pe plantă" value={`${formatNumber(rand.kgPePlanta)} kg${rand.planteDeAzi ? ' · cu plantele de azi' : ''}`} />
          ) : null}
          <SummaryRow label="Venit estimat" value={rand.venit === null ? 'nu se poate estima' : formatLei(rand.venit)} />
          <SummaryRow label="Plata culesului" value={scade(rand.cules)} />
          <SummaryRow label="Tratamente din Magazie" value={scade(rand.tratamente)} />
          <SummaryRow label="Alte cheltuieli pe parcelă" value={scade(rand.alte)} />
          {impartire !== 'nu' ? <SummaryRow label={`Comune împărțite (după ${ETICHETA_IMPARTIRE[impartire].toLocaleLowerCase('ro-RO')})`} value={scade(rand.comunePartea)} /> : null}
          <SummaryRow label="Rezultat" value={rand.rezultat === null ? 'nu se poate estima' : leiCuSemn(rand.rezultat)} />
          {rand.investitii > 0 ? <SummaryRow label="Investiții (nu scad din rezultat)" value={formatLei(rand.investitii)} /> : null}
        </SummaryList>
        {impartire === 'nu' && comune > 0 ? (
          <p className={cn('text-fg-muted', kitText.secondary)}>Cheltuielile comune din {an} ({formatLei(comune)}) nu sunt împărțite pe parcele.</p>
        ) : null}
        <p className={cn('text-fg-subtle', kitText.helper)}>{regulaProfit(impartire)}</p>
      </div>
    </BottomSheet>
  )
}
