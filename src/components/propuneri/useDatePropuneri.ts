'use client'

/** Datele fermei din care se potrivește fraza (aceleași citiri, cu aceleași drepturi, ca formularele). */
import { useCallback, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'

import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import { useMementoAnalize } from '@/lib/analize/useMementoAnalize'
import { accessLevelForModule } from '@/lib/farm-members/access'
import { culturileFermei } from '@/lib/parcele/culturi-ferma'
import { usePraguriPret, usePretStandardStare } from '@/lib/pret-standard'
import { areAvertismenteTratament } from '@/lib/propuneri/avertismente'
import type { ContextPropuneri } from '@/lib/propuneri/reguli'
import { queryKeys } from '@/lib/query-keys'
import { getClienți } from '@/lib/supabase/queries/clienti'
import { getComenzi } from '@/lib/supabase/queries/comenzi'
import { getCulegatori } from '@/lib/supabase/queries/culegatori'
import { getParcele } from '@/lib/supabase/queries/parcele'
import { getRecoltari } from '@/lib/supabase/queries/recoltari'
import { getProduseFitosanitare, getVolumeParcele } from '@/lib/supabase/queries/tratamente'
import { usePauzeActive } from '@/lib/tratamente/hooks'
import { pauzeActive } from '@/lib/tratamente/pauza'
import { aziRo } from '@/lib/tratamente/zile'

export function useDatePropuneri() {
  const { memberRole, memberAccess } = useDashboardAuth()
  const [azi] = useState(() => aziRo())
  const proprietar = memberRole !== 'operator'
  const scrie = useCallback(
    (modul: 'recoltari' | 'comenzi' | 'tratamente' | 'activitati') => proprietar || accessLevelForModule(memberAccess, modul) === 'write',
    [proprietar, memberAccess],
  )
  const drepturi = useMemo(
    () => ({
      recoltare: scrie('recoltari'),
      comanda: scrie('comenzi'),
      vanzare: proprietar,
      tratament: scrie('tratamente'),
      cheltuiala: proprietar,
      lucrare: scrie('activitati'),
    }),
    [scrie, proprietar],
  )

  const comun = { staleTime: 30_000, refetchOnWindowFocus: false } as const
  const parcele = useQuery({ queryKey: queryKeys.parcele, queryFn: getParcele, ...comun })
  const culegatori = useQuery({ queryKey: queryKeys.culegatori, queryFn: getCulegatori, enabled: drepturi.recoltare, ...comun })
  const clienti = useQuery({ queryKey: queryKeys.clienti, queryFn: getClienți, enabled: drepturi.comanda || drepturi.vanzare, ...comun })
  const recoltari = useQuery({ queryKey: queryKeys.recoltari, queryFn: getRecoltari, enabled: drepturi.recoltare, ...comun })
  const comenzi = useQuery({ queryKey: queryKeys.comenzi, queryFn: () => getComenzi(), enabled: drepturi.comanda || drepturi.vanzare, ...comun })
  const catalog = useQuery({ queryKey: queryKeys.produseFitosanitare, queryFn: getProduseFitosanitare, enabled: drepturi.tratament, staleTime: 5 * 60_000 })
  const volume = useQuery({ queryKey: queryKeys.volumeParcele, queryFn: getVolumeParcele, enabled: drepturi.tratament, staleTime: 60_000 })
  // Ca pe Tratamente: parcela vine cu volumul de soluție salvat, din el se propune volumul stropirii.
  const parceleCuVolum = useMemo(
    () => (parcele.data ?? []).map((parcela) => ({ ...parcela, volum_solutie_l: volume.data?.[parcela.id] ?? null })),
    [parcele.data, volume.data],
  )
  const pauze = usePauzeActive(azi, { enabled: drepturi.recoltare || drepturi.tratament })
  const cules = useMementoAnalize(azi, { proprietar: false, enabled: drepturi.tratament })
  const { standard, seIncarca: pretSeIncarca } = usePretStandardStare()
  const praguri = usePraguriPret()

  const incarca =
    parcele.isLoading || volume.isLoading || pretSeIncarca || pauze.loading || culegatori.isLoading || clienti.isLoading || catalog.isLoading || recoltari.isLoading || comenzi.isLoading

  const ctx = useMemo<Omit<ContextPropuneri, 'fraza'>>(() => {
    const listaParcele = parceleCuVolum
    const nume = new Map(listaParcele.map((parcela) => [parcela.id, parcela.nume_parcela?.trim() || 'Parcelă']))
    const pauzePeZi = new Map<string, ReadonlySet<string>>()
    return {
      azi,
      parcele: listaParcele,
      culegatori: culegatori.data ?? [],
      clienti: clienti.data ?? [],
      catalog: catalog.data ?? [],
      pretStandard: pretSeIncarca ? null : standard,
      praguri,
      culturi: culturileFermei(listaParcele).length,
      parceleInPauza: (zi) => {
        const existente = pauzePeZi.get(zi)
        if (existente) return existente
        const noi = new Set(pauzeActive({ aplicari: pauze.aplicari, activitati: pauze.activitati, ziua: zi }).keys())
        pauzePeZi.set(zi, noi)
        return noi
      },
      areAvertismente: (ciorna, zi) =>
        areAvertismenteTratament(ciorna, zi, {
          azi,
          aplicari: pauze.aplicari,
          numeParcela: (id) => nume.get(id) ?? 'Parcelă',
          dataCules: (id) => cules.estimari.get(id)?.data ?? null,
        }),
      drepturi,
    }
  }, [azi, parceleCuVolum, culegatori.data, clienti.data, catalog.data, pretSeIncarca, standard, praguri, pauze.aplicari, pauze.activitati, cules.estimari, drepturi])

  return {
    ctx,
    incarca,
    eroare: parcele.isError,
    parcele: parceleCuVolum,
    culegatori: culegatori.data ?? [],
    clienti: clienti.data ?? [],
    recoltari: recoltari.data ?? [],
    comenzi: comenzi.data ?? [],
    catalog: catalog.data ?? [],
    aplicari: pauze.aplicari,
  }
}
