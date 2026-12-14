/**
 * Salvarea directă a unui rând din „Salvează toate”: aceleași funcții ca formularele, cu cheia rândului. Un rând
 * repetat (dublu click, reîncercare, salvat și din formular) nu se scrie de două ori.
 */
import type { QueryClient } from '@tanstack/react-query'

import { invalidateDupaComanda } from '@/components/comenzi/useComandaActions'
import { valoareTipActivitate } from '@/lib/lucrari/tipuri'
import { randuriLucrareDeSalvat, type CandLucrare } from '@/lib/lucrari/formular'
import { buildHarvestObservatii, getParcelaCropRows } from '@/lib/parcele/crop-config'
import { cheieParcela, type ContextPropuneri, type Evaluare, type RandPropunere } from '@/lib/propuneri/reguli'
import { queryKeys } from '@/lib/query-keys'
import { invalidateDupaRecoltare } from '@/lib/recoltari/invalidate'
import { createRecoltareSaveGuard, saveRecoltareGuarded } from '@/lib/recoltari/save-guard'
import { createCheltuiala } from '@/lib/supabase/queries/cheltuieli'
import { createComanda } from '@/lib/supabase/queries/comenzi'
import { creeazaLucrari } from '@/lib/supabase/queries/lucrari'
import { createRecoltare } from '@/lib/supabase/queries/recoltari'
import { salveazaTratament, salveazaVolumeParcele } from '@/lib/supabase/queries/tratamente'
import { aplicariDeSalvat, type CandTratament } from '@/lib/tratamente/formular'
import { volumeDeSalvat } from '@/lib/tratamente/doze'
import { parseStocInsuficient } from '@/lib/comenzi/day-view'
import { saveVanzareRapida } from '@/lib/vanzari/vanzare-rapida'
import { formatKg } from '@/lib/format-ro'

export interface ContextSalvare {
  ctx: ContextPropuneri
  queryClient: QueryClient
  /** Migrarea 43 aplicată și e proprietarul: metoda de plată spusă se notează. */
  cuRegistru: boolean
  lucrariPlanificate: boolean
  /** Comanda rămasă de la o vânzare care n-a trecut, pe cheie: reîncercarea o refolosește. */
  comenziInCurs: Map<string, string>
}

export async function salveazaPropunere(rand: RandPropunere, evaluare: Evaluare, cheie: string, cu: ContextSalvare): Promise<void> {
  const { ctx, queryClient } = cu
  const { citit } = rand
  if (!evaluare.gata || !evaluare.data) throw new Error('Rândul nu e complet.')
  const data = evaluare.data
  const nota = citit.nota?.trim() || null
  const client = ctx.clienti.find((item) => item.id === evaluare.persoana.id) ?? null
  const metoda = cu.cuRegistru && (evaluare.plata === 'cash' || evaluare.plata === 'transfer') ? evaluare.plata : null

  switch (evaluare.fel) {
    case 'recoltare': {
      const parcela = ctx.parcele.find((item) => item.id === evaluare.parcelaIds[0])
      const [cultura] = getParcelaCropRows(parcela)
      const rezultat = await saveRecoltareGuarded({
        guard: createRecoltareSaveGuard(cheie),
        attempt: {
          culegator_id: evaluare.persoana.id!,
          parcela_id: evaluare.parcelaIds[0],
          data,
          kg_cal1: citit.calitate === 'cal2' ? 0 : evaluare.kg!,
          kg_cal2: citit.calitate === 'cal2' ? evaluare.kg! : 0,
        },
        observatii: buildHarvestObservatii(nota ?? undefined, cultura ? { cropId: cultura.id, culture: cultura.culture, variety: cultura.variety } : null, null) ?? undefined,
        create: createRecoltare,
      })
      if (rezultat.status === 'failed') throw new Error(rezultat.error)
      invalidateDupaRecoltare(queryClient)
      return
    }
    case 'comanda': {
      try {
        await createComanda({
          client_sync_id: cheie,
          client_id: evaluare.persoana.id,
          client_nume_manual: evaluare.persoana.id ? null : evaluare.persoana.nume || null,
          telefon: client?.telefon ?? null,
          locatie_livrare: client?.adresa?.trim() || null,
          data_comanda: ctx.azi,
          data_livrare: data,
          cantitate_kg: evaluare.kg!,
          pret_per_kg: evaluare.pret!,
          order_kind: 'manual',
          observatii: nota,
          status: 'confirmata',
          cultura: null,
        })
      } finally {
        invalidateDupaComanda(queryClient)
      }
      return
    }
    case 'vanzare': {
      try {
        await saveVanzareRapida({
          clientId: evaluare.persoana.id,
          kg: evaluare.kg!,
          pretLeiKg: evaluare.pret!,
          todayIso: ctx.azi,
          metoda,
          clientSyncId: cheie,
          pendingComandaId: cu.comenziInCurs.get(cheie) ?? null,
          onPendingChange: (comandaId) => {
            if (comandaId) cu.comenziInCurs.set(cheie, comandaId)
            else cu.comenziInCurs.delete(cheie)
          },
        })
      } catch (error) {
        const stoc = parseStocInsuficient(error)
        if (stoc) throw new Error(`Ai doar ${formatKg(stoc.disponibilKg)} în stoc cal. 1.`)
        throw error
      } finally {
        invalidateDupaComanda(queryClient)
      }
      return
    }
    case 'tratament': {
      const ciorna = evaluare.ciorna!
      const cand: CandTratament = data === ctx.azi ? { tip: 'acum' } : data < ctx.azi ? { tip: 'alta_zi', zi: data } : { tip: 'planifica', zi: data }
      await salveazaTratament({ lotId: cheie, aplicari: aplicariDeSalvat({ ciorna, parcele: ctx.parcele, cand, meteo: null }) })
      if (ciorna.metoda === 'stropire' && ciorna.mod === 'hl') {
        const alese = ctx.parcele.filter((parcela) => ciorna.parcelaIds.includes(parcela.id))
        await salveazaVolumeParcele(volumeDeSalvat(alese, ciorna.volumL)).catch(() => undefined)
      }
      void queryClient.invalidateQueries({ queryKey: queryKeys.tratamente })
      void queryClient.invalidateQueries({ queryKey: queryKeys.volumeParcele })
      return
    }
    case 'cheltuiala': {
      await createCheltuiala({
        client_sync_id: cheie,
        data,
        categorie: evaluare.categorie!,
        suma_lei: evaluare.suma!,
        furnizor: citit.persoana?.trim() || undefined,
        descriere: citit.text.trim().slice(0, 200) || undefined,
        ...(metoda ? { metoda_plata: metoda } : {}),
      })
      void queryClient.invalidateQueries({ queryKey: queryKeys.cheltuieli })
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard })
      return
    }
    case 'lucrare': {
      const ciorna = evaluare.lucrare!
      const cand: CandLucrare = data === ctx.azi ? { tip: 'azi' } : data < ctx.azi ? { tip: 'alta_zi', zi: data } : { tip: 'planifica', zi: data }
      if (cand.tip === 'planifica' && !cu.lucrariPlanificate) throw new Error('Planificarea apare după actualizarea bazei de date.')
      const randuri = randuriLucrareDeSalvat({
        ciorna,
        cand,
        chei: new Map(ciorna.parcelaIds.map((id) => [id, cheieParcela(cheie, id)])),
        lotId: cheie,
        cuMigrare: cu.lucrariPlanificate,
      })
      if (randuri.length === 0) throw new Error(`Completează ${valoareTipActivitate(ciorna.tip!, ciorna.ceAiFacut)} în formular.`)
      await creeazaLucrari(randuri)
      void queryClient.invalidateQueries({ queryKey: queryKeys.lucrari })
      void queryClient.invalidateQueries({ queryKey: queryKeys.activitati })
      return
    }
    default:
      throw new Error('Rândul nu se poate salva.')
  }
}
