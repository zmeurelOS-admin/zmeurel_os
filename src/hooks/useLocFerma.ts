'use client'

import { useQuery } from '@tanstack/react-query'

import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import { citesteModulul, getDrepturiSesiune } from '@/lib/farm-members/drepturi-sesiune'
import { locValid } from '@/lib/meteo/loc'
import { citesteDupaDrepturi } from '@/lib/supabase/drum-minim'
import { getSupabase } from '@/lib/supabase/client'

/**
 * Are ferma un loc pentru vreme? (promptul 33): locul din Setări › Ferma (`tenant_settings`), altfel coordonatele
 * unei parcele. Fără niciunul, Acasă arată „Pune locul fermei ca să vezi vremea ta” și nu cere vremea (nicio locație
 * implicită tăcută). `null` = încă nu știm.
 */
export function useLocFerma(): { areLoc: boolean | null } {
  const { tenantId } = useDashboardAuth()
  const query = useQuery({
    queryKey: ['loc-ferma', tenantId],
    enabled: Boolean(tenantId),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const supabase = getSupabase()
      // Operatorul nu citește `tenant_settings`: întreabă `setari_pentru_module()` (`are_loc`).
      const dinSetari = await citesteDupaDrepturi('setari_pentru_module', {
        tabel: async () => {
          const { data, error } = await supabase
            .from('tenant_settings')
            .select('latitudine_default,longitudine_default')
            .eq('tenant_id', tenantId as string)
            .maybeSingle()
          return !error && locValid(data?.latitudine_default, data?.longitudine_default) !== null
        },
        minim: (randuri) => randuri[0]?.are_loc === true,
      })
      if (dinSetari) return true
      // Operatorul fără Parcele nu vede parcelele, deci nu poate ști: lasă funcția de vreme să hotărască (ea vede tot).
      const drepturi = await getDrepturiSesiune(supabase)
      if (drepturi.operator && !citesteModulul(drepturi, 'parcele')) return true
      const parcela = await supabase
        .from('parcele')
        .select('id')
        .eq('tenant_id', tenantId as string)
        .not('latitudine', 'is', null)
        .not('longitudine', 'is', null)
        .or('latitudine.neq.0,longitudine.neq.0')
        .limit(1)
      if (parcela.error) throw parcela.error
      return (parcela.data ?? []).length > 0
    },
  })
  return { areLoc: query.data ?? null }
}
