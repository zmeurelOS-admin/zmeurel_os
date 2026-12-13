'use client'

/**
 * Estimarea adunată pe mai multe parcele (promptul 44, §1.4): parcelele de vânzare active, doar cele cu estimare, pe
 * toată ferma și pe fiecare cultură. Pentru Acasă, Recoltări și Rapoarte.
 */
import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'

import { cheieCultura, culturileFermei, esteParcelaActiva, textCulturaParcela } from '@/lib/parcele/culturi-ferma'
import { normalizeParcelaRol } from '@/lib/parcele/dashboard-relevance'
import { totalEstimari, type RecoltareEstimare, type TotalEstimari } from '@/lib/parcele/estimare'
import { queryKeys } from '@/lib/query-keys'
import { getParcele } from '@/lib/supabase/queries/parcele'

import { useEstimari } from './useEstimareParcela'

export interface EstimareCultura {
  cheie: string
  nume: string
  total: TotalEstimari
}

export function useTotalEstimari(azi: string | null, recoltari: readonly RecoltareEstimare[]): { total: TotalEstimari | null; culturi: EstimareCultura[] } {
  const estimari = useEstimari()
  const activ = estimari.disponibil && Boolean(estimari.data?.vedeRecoltari)
  const parcele = useQuery({ queryKey: queryKeys.parcele, queryFn: getParcele, enabled: activ, staleTime: 30_000, refetchOnWindowFocus: false })

  return useMemo(() => {
    if (!activ || !azi || !parcele.data || !estimari.data) return { total: null, culturi: [] }
    const vanzare = parcele.data.filter((parcela) => normalizeParcelaRol(parcela.rol) !== 'personal' && esteParcelaActiva(parcela))
    const socoteste = (lista: typeof vanzare) => totalEstimari({ parcele: lista, estimari: estimari.data!.estimari, recoltari, azi })
    const culturi = culturileFermei(vanzare).flatMap((cultura) => {
      const total = socoteste(vanzare.filter((parcela) => cheieCultura(textCulturaParcela(parcela)) === cultura.cheie))
      return total ? [{ cheie: cultura.cheie, nume: cultura.nume, total }] : []
    })
    return { total: socoteste(vanzare), culturi }
  }, [activ, azi, estimari.data, parcele.data, recoltari])
}

/** Estimarea fiecărei parcele și cât s-a cules din ea anul acesta (Rapoarte, lista și tabelul „pe parcele”). */
export function useProgresParcele(azi: string | null, recoltari: readonly RecoltareEstimare[]): ReadonlyMap<string, TotalEstimari> {
  const estimari = useEstimari()
  return useMemo(() => {
    const rezultat = new Map<string, TotalEstimari>()
    if (!azi || !estimari.disponibil || !estimari.data?.vedeRecoltari) return rezultat
    for (const id of new Set(estimari.data.estimari.map((rand) => rand.parcela_id))) {
      const total = totalEstimari({ parcele: [{ id }], estimari: estimari.data.estimari, recoltari, azi })
      if (total) rezultat.set(id, total)
    }
    return rezultat
  }, [azi, estimari.data, estimari.disponibil, recoltari])
}
