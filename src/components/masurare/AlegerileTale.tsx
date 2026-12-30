'use client'

import { Button, kitText } from '@/components/kit'
import { pixelConfigurat } from '@/lib/marketing/pixel'
import { MASURARE_CERE_ACORD, masurareaPermisa, scrieAcord, type TipAcord } from '@/lib/masurare/acord'
import { cn } from '@/lib/utils'

import { useAcord } from './useAcord'

function Rand({ tip, titlu, pornit, ales }: { tip: TipAcord; titlu: string; pornit: boolean; ales: boolean }) {
  return (
    <div role="group" aria-label={titlu} className="flex flex-col gap-2 rounded-box border border-border bg-surface p-4">
      <p className={cn(kitText.secondary, 'text-fg')}>
        <span className="font-bold">{titlu}:</span>{' '}
        <span data-testid={`acord-${tip}`}>{pornit ? 'pornită' : ales ? 'oprită' : 'oprită (n-ai ales încă)'}</span>
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="neutral" size="touch" aria-pressed={ales && !pornit} onClick={() => scrieAcord(tip, 'nu')}>
          Refuz
        </Button>
        <Button type="button" variant="neutral" size="touch" aria-pressed={pornit && ales} onClick={() => scrieAcord(tip, 'da')}>
          Accept
        </Button>
      </div>
    </div>
  )
}

/** Blocul „Alegerile tale” din Confidențialitate (promptul 50): aici te răzgândești oricând. */
export function AlegerileTale() {
  const acord = useAcord()
  if (!acord) return null
  return (
    <div className="flex flex-col gap-3">
      <Rand
        tip="masurare"
        titlu="Numărarea vizitelor"
        pornit={masurareaPermisa(acord, MASURARE_CERE_ACORD)}
        ales={Boolean(acord.masurare)}
      />
      {pixelConfigurat() ? (
        <Rand tip="marketing" titlu="Reclama de la Facebook (Meta)" pornit={acord.marketing === 'da'} ales={Boolean(acord.marketing)} />
      ) : null}
    </div>
  )
}
