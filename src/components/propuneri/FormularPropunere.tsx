'use client'

/**
 * Rândul atins: formularul lui obișnuit, completat cu ce s-a înțeles. Primește cheia rândului, deci salvarea de aici
 * și cea din „Salvează toate” nu se dublează.
 */
import { useMemo } from 'react'

import { CheltuialaStepForm } from '@/components/cheltuieli/CheltuialaStepForm'
import { ComandaStepForm } from '@/components/comenzi/ComandaStepForm'
import { FormularExternProvider } from '@/components/kit'
import { LucrareStepForm } from '@/components/lucrari/LucrareStepForm'
import { RecoltareStepForm } from '@/components/recoltari/RecoltareStepForm'
import { TratamentStepForm } from '@/components/tratamente/TratamentStepForm'
import { VanzareRapidaForm } from '@/components/vanzari/VanzareRapidaForm'
import type { Evaluare, RandPropunere } from '@/lib/propuneri/reguli'
import { useSchemaFeatures } from '@/lib/schema-features'

import type { useDatePropuneri } from './useDatePropuneri'

export interface FormularDeschis {
  rand: RandPropunere
  evaluare: Evaluare
  cheie: string
}

export function FormularPropunere({
  deschis,
  date,
  onClose,
  onSalvat,
}: {
  deschis: FormularDeschis
  date: ReturnType<typeof useDatePropuneri>
  onClose: () => void
  onSalvat: (poz: number) => void
}) {
  const { rand, evaluare, cheie } = deschis
  const features = useSchemaFeatures()
  const extern = useMemo(() => ({ cheie, onSalvat: () => onSalvat(rand.poz) }), [cheie, onSalvat, rand.poz])
  const azi = date.ctx.azi
  const zi = evaluare.data
  const citit = rand.citit
  const nota = citit.nota?.trim() ?? ''
  const inchide = (open: boolean) => {
    if (!open) onClose()
  }
  const client = date.clienti.find((item) => item.id === evaluare.persoana.id) ?? null
  const parcela = date.parcele.find((item) => item.id === evaluare.parcelaIds[0])

  let formular: React.ReactNode = null
  switch (evaluare.fel) {
    case 'recoltare':
      formular = (
        <RecoltareStepForm
          open
          onOpenChange={inchide}
          recoltari={date.recoltari}
          parcele={date.parcele}
          culegatori={date.culegatori}
          todayIso={azi}
          defaultDate={zi ?? azi}
          initialCulegatorId={evaluare.persoana.id}
          prefill={{
            cantitate_kg: evaluare.kg !== null ? String(evaluare.kg) : '',
            data: zi ?? '',
            parcela_id: parcela?.id ?? '',
            // Parcela ambiguă rămâne de ales în formular.
            parcela_label: parcela?.nume_parcela ?? (evaluare.ambigue.length > 0 ? '' : (citit.parcele[0] ?? '')),
            observatii: nota,
          }}
        />
      )
      break
    case 'comanda':
      formular = (
        <ComandaStepForm
          open
          onOpenChange={inchide}
          clienti={date.clienti}
          comenzi={date.comenzi}
          todayIso={azi}
          hasPrioritara={features.comenziPrioritara}
          prefill={{
            clientId: evaluare.persoana.id ?? '',
            clientName: evaluare.persoana.nume,
            telefon: client?.telefon ?? '',
            adresa: '',
            dataLivrare: zi ?? '',
            cantitateKg: evaluare.kg !== null ? String(evaluare.kg) : '',
            // Un preț nespus rămâne cel al formularului (al clientului sau cel standard).
            pretPerKg: citit.suma !== null && evaluare.pret !== null ? String(evaluare.pret) : '',
            observatii: nota,
          }}
        />
      )
      break
    case 'vanzare':
      formular = (
        <VanzareRapidaForm
          open
          onOpenChange={inchide}
          todayIso={azi}
          clienti={date.clienti}
          comenzi={date.comenzi}
          initial={{ client, kg: evaluare.kg, pret: citit.suma !== null ? evaluare.pret : null }}
        />
      )
      break
    case 'tratament':
      formular = (
        <TratamentStepForm
          open
          onOpenChange={inchide}
          parcele={date.parcele}
          catalog={date.catalog}
          aplicari={date.aplicari}
          todayIso={azi}
          initial={evaluare.ciorna && evaluare.ciorna.produse.length > 0 ? evaluare.ciorna : null}
          parcelaInitiala={evaluare.parcelaIds[0] ?? null}
          ziInitiala={zi}
          meteo={null}
        />
      )
      break
    case 'cheltuiala':
      formular = (
        <CheltuialaStepForm
          kind="cheltuiala"
          open
          onOpenChange={inchide}
          todayIso={azi}
          parcele={date.parcele}
          prefill={{
            suma: evaluare.suma !== null ? String(evaluare.suma) : '',
            data: zi ?? azi,
            categorie: evaluare.categorie ?? '',
            descriere: citit.text.trim().slice(0, 200),
          }}
        />
      )
      break
    case 'lucrare':
      formular = (
        <LucrareStepForm
          open
          onOpenChange={inchide}
          parcele={date.parcele}
          todayIso={azi}
          precompletare={{
            tip: evaluare.lucrare?.tip ?? null,
            parcelaIds: evaluare.parcelaIds,
            zi,
            ceAiFacut: evaluare.lucrare?.ceAiFacut ?? '',
            cine: evaluare.lucrare?.cine ?? '',
            nota,
          }}
        />
      )
      break
    default:
      return null
  }

  return <FormularExternProvider value={extern}>{formular}</FormularExternProvider>
}
