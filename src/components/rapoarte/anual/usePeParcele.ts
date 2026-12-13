'use client'

/** „Pe parcele” din raportul anual (promptul 44): același calcul ca în `/rapoarte/parcele`, pe perioada raportului. */
import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'

import { queryKeys } from '@/lib/query-keys'
import type { PerioadaAnual } from '@/lib/rapoarte/anual'
import { citesteDateProfit, type ClientCitireProfit } from '@/lib/rapoarte/date-profit'
import { profitPerioada, type ProfitPeParcele } from '@/lib/rapoarte/profit-parcela'
import { useSchemaFeatures } from '@/lib/schema-features'
import { getSupabase } from '@/lib/supabase/client'

/** `seIncarca`: PDF-ul așteaptă, ca să nu iasă fără pagina parcelelor. O citire eșuată nu îl oprește. */
export function usePeParcele(perioada: PerioadaAnual | null, azi: string | null, activ: boolean): { profit: ProfitPeParcele | null; seIncarca: boolean } {
  const schema = useSchemaFeatures()
  const query = useQuery({
    queryKey: queryKeys.dateProfit,
    queryFn: () =>
      citesteDateProfit(getSupabase() as unknown as ClientCitireProfit, {
        cheltuieliParcela: schema.cheltuieliParcela,
        estimareParcela: schema.estimareParcela,
      }),
    enabled: activ && schema.ready,
    staleTime: 60_000,
    refetchOnMount: 'always',
  })
  const profit = useMemo(() => (query.data && perioada && azi ? profitPerioada(query.data, perioada, azi) : null), [azi, perioada, query.data])
  return { profit, seIncarca: activ && query.isPending }
}
