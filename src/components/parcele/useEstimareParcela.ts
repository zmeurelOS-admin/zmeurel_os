'use client'

/**
 * Datele estimării unei parcele (promptul 44, §1): estimările fermei, recoltările parcelei de anul trecut și situația
 * calculată (`situatieEstimare`). Folosită de cardul de pe telefon și de celula din fișa de desktop.
 */
import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'

import { situatieEstimare, type RecoltareEstimare, type SituatieEstimare } from '@/lib/parcele/estimare'
import type { ModLastari, RandStadiuLastar } from '@/lib/parcele/lastari'
import { queryKeys } from '@/lib/query-keys'
import { useSchemaFeatures } from '@/lib/schema-features'
import { getEstimari, getRecoltariParcelaAn } from '@/lib/supabase/queries/estimari'

/** Estimările fermei; `disponibil: false` fără migrare sau fără drept de vedere. */
export function useEstimari(activ = true) {
  const schema = useSchemaFeatures()
  const query = useQuery({
    queryKey: queryKeys.estimari,
    queryFn: getEstimari,
    enabled: activ && schema.estimareParcela,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  })
  return { disponibil: schema.estimareParcela && Boolean(query.data?.vede), data: query.data ?? null }
}

export interface EstimareParcelaData {
  situatie: SituatieEstimare
  poateScrie: boolean
  vedeRecoltari: boolean
}

export function useEstimareParcela(input: {
  parcela: { id: string; nr_plante?: number | null } | null
  azi: string | null
  mod: ModLastari | null
  stadii: readonly RandStadiuLastar[]
  /** Recoltările deja citite de pagină (anul acesta). */
  recoltari: readonly RecoltareEstimare[]
  activ?: boolean
}): EstimareParcelaData | null {
  const { parcela, azi, mod, stadii, recoltari } = input
  const estimari = useEstimari((input.activ ?? true) && Boolean(parcela))
  const anTrecut = azi ? Number(azi.slice(0, 4)) - 1 : 0
  const trecut = useQuery({
    queryKey: queryKeys.recoltariParcelaAn(parcela?.id ?? '', anTrecut),
    queryFn: () => getRecoltariParcelaAn(parcela!.id, anTrecut),
    enabled: estimari.disponibil && Boolean(parcela && azi && estimari.data?.vedeRecoltari),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  })

  const date = estimari.data
  return useMemo(() => {
    if (!estimari.disponibil || !date || !parcela || !azi) return null
    if (date.vedeRecoltari && trecut.data === undefined) return null
    const an = azi.slice(0, 4)
    return {
      poateScrie: date.poateScrie,
      vedeRecoltari: date.vedeRecoltari,
      situatie: situatieEstimare({
        parcela,
        azi,
        mod,
        stadii,
        estimari: date.estimari,
        // Anul trecut vine din citirea lui; din ce are pagina se ia doar anul acesta, ca să nu se numere de două ori.
        recoltari: [...(trecut.data ?? []), ...recoltari.filter((rand) => String(rand.data ?? '').startsWith(`${an}-`))],
        vedeRecoltari: date.vedeRecoltari,
      }),
    }
  }, [azi, date, estimari.disponibil, mod, parcela, recoltari, stadii, trecut.data])
}
