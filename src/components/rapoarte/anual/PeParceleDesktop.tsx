'use client'

/** Caseta „Pe parcele” a raportului anual pe desktop, cu comutatorul comunelor. */
import { CasetaFisa, FileDesktop, dText } from '@/components/kit'
import { OPTIUNI_IMPARTIRE } from '@/components/rapoarte/ProfitAniTelefon'
import { TabelParceleDesktop } from '@/components/rapoarte/TabelParceleDesktop'
import { formatLei } from '@/lib/format-ro'
import { regulaProfit, textDiferentaIncasat, type ImpartireComune, type ProfitPeParcele } from '@/lib/rapoarte/profit-parcela'
import { cn } from '@/lib/utils'

export function PeParceleDesktop({
  profit,
  eticheta,
  impartire,
  onImpartire,
}: {
  profit: ProfitPeParcele
  eticheta: string
  impartire: ImpartireComune
  onImpartire: (value: ImpartireComune) => void
}) {
  const diferenta = textDiferentaIncasat(profit)
  return (
    <CasetaFisa
      titlu="Pe parcele"
      padding={false}
      dreapta={
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn('text-fg-muted', dText.secundar)}>Împarte comunele după</span>
          <FileDesktop aria-label="Împarte comunele după" options={OPTIUNI_IMPARTIRE} value={impartire} onValueChange={onImpartire} />
        </div>
      }
    >
      <TabelParceleDesktop profit={profit} impartire={impartire} eticheta={`în ${eticheta}`} />
      <p className={cn('border-t border-border px-3 py-2 text-fg-subtle', dText.secundar)}>
        {profit.pretMediuKg === null ? 'Nicio vânzare încasată în perioadă: venitul pe parcelă nu se poate estima. ' : `Preț mediu încasat: ${formatLei(profit.pretMediuKg)}/kg. `}
        {regulaProfit(impartire)} {diferenta}
      </p>
    </CasetaFisa>
  )
}
