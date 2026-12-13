'use client'

/**
 * „Anii” de pe fișa parcelei (promptul 44, §2): proprietarul vede kg, kg pe plantă, tendința și rezultatul (același
 * calcul ca în Rapoarte), operatorul doar kg și kg pe plantă, din recoltările parcelei.
 */
import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'

import { useProfitAni } from '@/components/rapoarte/useProfitAni'
import { queryKeys } from '@/lib/query-keys'
import { aniiDinRecoltari, aniiParcelei, type AnParcela, type RandCuComune } from '@/lib/rapoarte/profit-parcela'
import { getRecoltariParcela } from '@/lib/supabase/queries/estimari'

import { useEstimari } from './useEstimareParcela'

export interface AniiParcelaData {
  ani: AnParcela[]
  /** Calculul unui an (doar proprietarul). */
  calcul: (an: number) => { rand: RandCuComune; comune: number } | null
  cuBani: boolean
}

export function useAniiParcela(input: {
  parcela: { id: string; nr_plante?: number | null } | null
  azi: string | null
  proprietar: boolean
  activ: boolean
}): AniiParcelaData | null {
  const { parcela, azi, proprietar, activ } = input
  const id = parcela?.id ?? ''
  const profit = useProfitAni(azi, activ && proprietar && Boolean(parcela))
  const estimari = useEstimari(activ && !proprietar)
  const recoltari = useQuery({
    queryKey: queryKeys.recoltariParcelaAni(id),
    queryFn: () => getRecoltariParcela(id),
    enabled: activ && !proprietar && Boolean(parcela),
    staleTime: 60_000,
    refetchOnMount: 'always',
  })

  return useMemo(() => {
    if (!activ || !parcela || !azi) return null
    if (proprietar) {
      if (!profit.data) return null
      return {
        ani: aniiParcelei(profit.data, parcela.id),
        cuBani: true,
        calcul: (an) => {
          const gasit = profit.data.find((item) => item.an === an)?.profit
          const rand = gasit?.parcele.find((item) => item.id === parcela.id)
          return gasit && rand ? { rand: { ...rand, comunePartea: 0 }, comune: gasit.comune } : null
        },
      }
    }
    if (!recoltari.data) return null
    return {
      ani: aniiDinRecoltari({
        recoltari: recoltari.data,
        nrPlante: parcela.nr_plante,
        planteSezon: (estimari.data?.estimari ?? []).filter((rand) => rand.parcela_id === parcela.id),
        azi,
      }),
      cuBani: false,
      calcul: () => null,
    }
  }, [activ, azi, estimari.data, parcela, profit.data, proprietar, recoltari.data])
}
