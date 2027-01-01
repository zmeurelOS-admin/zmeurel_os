'use client'

import { useState } from 'react'
import Link from '@/components/app/LinkLaCerere'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ExternalLink } from 'lucide-react'

import { BottomSheet, Button, Notice, SummaryList, SummaryRow, kitTextAdaptiv as kitText } from '@/components/kit'
import { capitalizeRo, formatLei, weekdayDateRo } from '@/lib/format-ro'
import { queryKeys } from '@/lib/query-keys'
import type { RandJurnal } from '@/lib/rapoarte/registru'
import { salveazaNotaRand } from '@/lib/supabase/queries/registru'
import { toast } from '@/lib/ui/toast'
import { cn } from '@/lib/utils'

import { CampuriDocument, PlatitCu, type DocumentPlata } from './CampuriPlata'
import { etichetaMetoda, legaturaRand, sumaRand } from './afisare'

/** Un rând din registru: metoda și documentul se corectează aici, suma și ziua în modulul din care vine. */
export function FoaieRand({ rand, sePoateNota, onInchide }: { rand: RandJurnal | null; sePoateNota: boolean; onInchide: () => void }) {
  return rand ? <Foaie key={rand.cheie} rand={rand} sePoateNota={sePoateNota} onInchide={onInchide} /> : null
}

function Foaie({ rand, sePoateNota, onInchide }: { rand: RandJurnal; sePoateNota: boolean; onInchide: () => void }) {
  const queryClient = useQueryClient()
  const [metoda, setMetoda] = useState(rand.metoda)
  const [document, setDocument] = useState<DocumentPlata>({ tip: rand.documentTip, nr: rand.documentNr })
  const suma = sumaRand(rand)
  const legatura = legaturaRand(rand)
  const salvare = useMutation({
    mutationFn: () => salveazaNotaRand(rand, { metoda, documentTip: document.tip, documentNr: document.nr }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.registru })
      void queryClient.invalidateQueries({ queryKey: rand.sursa === 'investitie' ? queryKeys.investitii : queryKeys.cheltuieli })
      toast.success('Rândul e salvat')
      onInchide()
    },
  })

  return (
    <BottomSheet
      open
      onOpenChange={(deschis) => (deschis ? undefined : onInchide())}
      title={`${suma.incasare ? 'Încasare' : 'Plată'} · ${formatLei(suma.lei)}`}
      description={capitalizeRo(weekdayDateRo(rand.data))}
      footer={
        <div className="flex flex-col gap-2.5 lg:gap-2">
          {sePoateNota ? (
            <Button type="button" variant="primary" size="touch-lg" className="w-full" loading={salvare.isPending} onClick={() => salvare.mutate()}>
              Salvează
            </Button>
          ) : null}
          <Button asChild variant="neutral" size="touch" className="w-full">
            <Link href={legatura.href}>
              <ExternalLink aria-hidden />
              {legatura.text}
            </Link>
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <p className={cn('break-words text-fg', kitText.base)}>{rand.explicatie}</p>
        {sePoateNota ? (
          <>
            <PlatitCu eticheta={suma.incasare ? 'Încasat' : 'Plătit'} value={metoda} onChange={setMetoda} />
            <CampuriDocument value={document} onChange={setDocument} />
            <p className={cn('text-fg-muted', kitText.helper)}>Suma și ziua se schimbă din rândul lui.</p>
          </>
        ) : (
          <>
            <SummaryList>
              <SummaryRow label={suma.incasare ? 'Încasat' : 'Plătit'} value={rand.faraMetoda ? 'Nenotat (socotit numerar)' : etichetaMetoda(rand)} />
              <SummaryRow label="Document" value={rand.document || 'Nenotat'} />
            </SummaryList>
            <Notice tone="info" title="Metoda și documentul se pot nota după actualizarea bazei de date" />
          </>
        )}
        {salvare.isError ? <Notice tone="danger" title="Nu s-a salvat">{salvare.error.message}</Notice> : null}
      </div>
    </BottomSheet>
  )
}
