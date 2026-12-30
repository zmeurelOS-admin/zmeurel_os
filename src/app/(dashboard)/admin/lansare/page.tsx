import type { Metadata } from 'next'

import { LansareVizualizare, type DateLansare, type StareLansare } from '@/components/admin/lansare/LansareVizualizare'
import { AppShell } from '@/components/app/AppShell'
import { PageHeader } from '@/components/app/PageHeader'
import { APP_NAME } from '@/lib/brand'
import { citesteFiltre } from '@/lib/lansare/raport'
import { MASURARE_CERE_ACORD } from '@/lib/masurare/acord'
import { createClient } from '@/lib/supabase/server'
import { aziRo } from '@/lib/tratamente/zile'

export const metadata: Metadata = { title: `Lansare | ${APP_NAME}` }
export const dynamic = 'force-dynamic'

/** Pâlnia lansării (promptul 50). Doar superadmin: paza e în `admin/layout.tsx` și în fiecare funcție SQL. */
export default async function AdminLansarePage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const filtre = citesteFiltre((await searchParams) ?? {}, aziRo())
  const supabase = await createClient()
  const perioada = { p_de: filtre.de, p_pana: filtre.pana }

  const raspunsuri = await Promise.all([
    supabase.rpc('lansare_palnie', { ...perioada, p_cu_test: filtre.cuTest }),
    supabase.rpc('lansare_conturi', { ...perioada, p_cu_test: filtre.cuTest }),
    supabase.rpc('lansare_formulare', { ...perioada, p_demo: filtre.demo, p_cu_test: filtre.cuTest }),
    supabase.rpc('lansare_feedback', { p_cu_test: filtre.cuTest }),
    supabase.rpc('lansare_erori', perioada),
  ])
  const erori = raspunsuri.flatMap((raspuns) => (raspuns.error ? [raspuns.error] : []))
  const stare: StareLansare =
    erori.length === 0 ? 'gata' : erori.every((eroare) => eroare.code === 'PGRST202' || eroare.code === '42883') ? 'fara_baza' : 'eroare'
  const [palnie, conturi, formulare, feedback, probleme] = raspunsuri
  const date: DateLansare = {
    palnie: palnie.data ?? [],
    conturi: conturi.data ?? [],
    formulare: formulare.data ?? [],
    feedback: feedback.data ?? [],
    erori: probleme.data ?? [],
  }

  return (
    <AppShell desktop="panou" header={<PageHeader title="Lansare" subtitle="De unde vin, unde se opresc, ce se strică" />}>
      <LansareVizualizare filtre={filtre} date={date} stare={stare} cereAcord={MASURARE_CERE_ACORD} />
    </AppShell>
  )
}
