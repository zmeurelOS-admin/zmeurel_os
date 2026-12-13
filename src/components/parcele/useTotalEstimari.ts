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
