'use client'

/** „Profit pe parcele, pe ani” pe desktop: câte o casetă pe an, cel mai nou întâi, și regula dedesubt. */
import { CasetaFisa, CorpDesktop, dText } from '@/components/kit'
import { formatLei } from '@/lib/format-ro'
import { regulaProfit, textDiferentaIncasat, type ImpartireComune, type ProfitAn } from '@/lib/rapoarte/profit-parcela'
import { cn } from '@/lib/utils'

import { TabelParceleDesktop } from './TabelParceleDesktop'

export function ProfitAniDesktop({ ani, impartire }: { ani: readonly ProfitAn[]; impartire: ImpartireComune }) {
  return (
    <CorpDesktop derulare>
      <div className="space-y-3.5 px-5 py-4">
        {ani.map(({ an, profit }) => {
          const diferenta = textDiferentaIncasat(profit)
          return (
            <CasetaFisa
              key={an}
              titlu={String(an)}
              padding={false}
              dreapta={
                <span className={cn('text-fg-muted', dText.secundar)}>
                  {profit.pretMediuKg === null ? 'fără vânzări încasate' : `preț mediu încasat ${formatLei(profit.pretMediuKg)}/kg`}
                </span>
              }
            >
              <TabelParceleDesktop profit={profit} impartire={impartire} eticheta={`în ${an}`} />
              {diferenta ? <p className={cn('border-t border-border px-3 py-2 text-fg-subtle', dText.secundar)}>{diferenta}</p> : null}
            </CasetaFisa>
          )
        })}
        <p className={cn('text-fg-subtle', dText.secundar)}>{regulaProfit(impartire)}</p>
      </div>
    </CorpDesktop>
  )
}
