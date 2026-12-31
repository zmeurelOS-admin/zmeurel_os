import { createClient } from '@/lib/supabase/server'
import type { Cheltuiala } from '@/lib/supabase/queries/cheltuieli'
import type { Investitie } from '@/lib/supabase/queries/investitii'

import { CheltuieliPageClient } from './CheltuieliPageClient'
import { pePagini } from '@/lib/supabase/toate-randurile'

type SearchParams = Record<string, string | string[] | undefined>

/** Cheltuieli și Investiții, pe aceeași pagină: `?fila=investitii` deschide a doua filă. */
export default async function CheltuieliPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams
  const supabase = await createClient()

  const [cheltuieliResult, investitiiResult, parceleResult] = await Promise.all([
    pePagini((de, pana) =>
      supabase
        .from('cheltuieli_diverse')
        .select('*')
        .order('data', { ascending: false })
        .order('id', { ascending: true })
        .range(de, pana),
    ),
    pePagini((de, pana) =>
      supabase
        .from('investitii')
        .select('id,id_investitie,data,parcela_id,categorie,furnizor,descriere,document_url,suma_lei,created_at,updated_at,tenant_id')
        .order('data', { ascending: false })
        .order('id', { ascending: true })
        .range(de, pana),
    ),
    supabase.from('parcele').select('id, nume_parcela, rol').order('created_at', { ascending: false }),
  ])

  return (
    <CheltuieliPageClient
      initialCheltuieli={(cheltuieliResult.data ?? []) as unknown as Cheltuiala[]}
      initialInvestitii={(investitiiResult.data ?? []) as unknown as Investitie[]}
      parcele={parceleResult.data ?? []}
      initialTab={params.fila === 'investitii' ? 'investitii' : 'cheltuieli'}
    />
  )
}
