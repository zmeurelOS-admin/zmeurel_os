'use client'

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { BigInput, BottomSheet, Button, Notice } from '@/components/kit'
import { queryKeys } from '@/lib/query-keys'
import { salveazaAntetRegistru, type DateRegistruCitite } from '@/lib/supabase/queries/registru'
import { toast } from '@/lib/ui/toast'

/** Antetul registrului (denumirea, CUI-ul, adresa), ținut în Actele fermei. */
export function FoaieAntet({ date, onInchide }: { date: DateRegistruCitite; onInchide: () => void }) {
  const queryClient = useQueryClient()
  const [denumire, setDenumire] = useState(date.antet.denumire)
  const [cui, setCui] = useState(date.antet.cui)
  const [adresa, setAdresa] = useState(date.antet.adresa)
  const salvare = useMutation({
    mutationFn: () => salveazaAntetRegistru({ denumire, cui, adresa }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.registru })
      toast.success('Antetul e salvat')
      onInchide()
    },
  })
  return (
    <BottomSheet
      open
      onOpenChange={(deschis) => (deschis ? undefined : onInchide())}
      title="Antetul registrului"
      description="Apare sus, pe PDF și în Excel."
      footer={
        <Button type="button" variant="primary" size="touch-lg" className="w-full" loading={salvare.isPending} onClick={() => salvare.mutate()}>
          Salvează
        </Button>
      }
    >
      <div className="space-y-3.5">
        <BigInput label="Denumirea" placeholder="ex. Popescu Ion PFA" value={denumire} maxLength={120} onChange={(event) => setDenumire(event.target.value)} />
        <BigInput label="CUI / CIF" placeholder="ex. 12345678" value={cui} maxLength={20} autoComplete="off" onChange={(event) => setCui(event.target.value)} />
        <BigInput label="Adresa sediului" placeholder="Localitatea, strada, numărul, județul" value={adresa} maxLength={200} onChange={(event) => setAdresa(event.target.value)} />
        {salvare.isError ? <Notice tone="danger" title="Nu s-a salvat">{salvare.error.message}</Notice> : null}
      </div>
    </BottomSheet>
  )
}
