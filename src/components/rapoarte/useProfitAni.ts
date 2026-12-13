'use client'

/** Profitul pe parcelă, pe toți anii (promptul 44): o singură citire, folosită de `/rapoarte/parcele` și de fișă. */
import { useQuery } from '@tanstack/react-query'

import { queryKeys } from '@/lib/query-keys'
import { citesteProfitAni, type ClientCitireProfit } from '@/lib/rapoarte/date-profit'
import { useSchemaFeatures } from '@/lib/schema-features'
import { getSupabase } from '@/lib/supabase/client'

export function useProfitAni(azi: string | null, activ: boolean) {
  const schema = useSchemaFeatures()
  return useQuery({
    queryKey: queryKeys.profitAni,
    queryFn: () =>
      citesteProfitAni(getSupabase() as unknown as ClientCitireProfit, azi!, {
        cheltuieliParcela: schema.cheltuieliParcela,
        estimareParcela: schema.estimareParcela,
      }),
    enabled: activ && Boolean(azi) && schema.ready,
    staleTime: 60_000,
    refetchOnMount: 'always',
  })
}
