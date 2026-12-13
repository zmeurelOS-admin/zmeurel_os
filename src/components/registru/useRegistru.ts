'use client'

import { useQuery } from '@tanstack/react-query'

import { queryKeys } from '@/lib/query-keys'
import { citesteDateRegistru } from '@/lib/supabase/queries/registru'

/**
 * Datele registrului (doar proprietarul). Vin din multe module (vânzări, cheltuieli, material săditor …), deci se
 * recitesc la fiecare deschidere, în loc ca fiecare modul să invalideze cheia lui.
 */
export function useRegistru(activ: boolean) {
  return useQuery({ queryKey: queryKeys.registru, queryFn: citesteDateRegistru, enabled: activ, staleTime: 0, refetchOnMount: 'always' })
}
