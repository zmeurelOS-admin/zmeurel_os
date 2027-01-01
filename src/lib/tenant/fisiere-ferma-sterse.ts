/**
 * Fișierele la „Șterge contul” și „Golește ferma” (promptul 54, §1). Datele din bază sunt deja șterse când se cheamă,
 * deci un fișier neșters nu oprește cererea: se mai încearcă o dată, apoi ajunge în Sentry (fermă, bucket, câte) și îl
 * găsește `scripts/fisiere-ramase.ts`.
 */
import type { SupabaseClient } from '@supabase/supabase-js'

import { captureApiError } from '@/lib/monitoring/report-error'
import type { Database } from '@/types/supabase'

import { listeazaFisiereFerma, numaraPeBucket, stergeFisiere, type BucketFerma, type FisierFerma } from './fisiere-ferma'

type Admin = SupabaseClient<Database>

const PAGINA = 1000

async function cuReincercare(
  admin: Admin,
  tenantId: string,
  route: string,
  alege: () => Promise<FisierFerma[]>,
): Promise<void> {
  let deSters: FisierFerma[] = []
  for (let incercare = 1; incercare <= 2; incercare += 1) {
    try {
      deSters = await alege()
      await stergeFisiere(admin, tenantId, deSters)
      return
    } catch (error) {
      if (incercare < 2) continue
      captureApiError(
        new Error(
          `Fișiere neșterse la ferma ${tenantId}: ${JSON.stringify(numaraPeBucket(deSters))}; ${error instanceof Error ? error.message : 'eroare'}`,
        ),
        { route, tenantId },
      )
    }
  }
}

/** „Șterge contul”: toate fișierele fermei. */
export async function stergeToateFisiereleFermei(admin: Admin, tenantId: string, route: string): Promise<void> {
  await cuReincercare(admin, tenantId, route, () => listeazaFisiereFerma(admin, tenantId))
}

/** Bucketurile golite la „Golește ferma”: actele, analizele, pozele produselor și ale fermei rămân, ca rândurile lor. */
export const BUCKETURI_LA_GOLIRE: readonly BucketFerma[] = ['bonuri', 'capcane']

const REFERINTE: ReadonlyArray<readonly [tabel: string, coloana: string]> = [
  ['magazie_miscari', 'bon_path'],
  ['cheltuieli_diverse', 'document_url'],
  ['investitii', 'document_url'],
  ['capcane_montate', 'foto_url'],
  ['capcane_verificari', 'foto_url'],
]

/** Drumurile la care mai trimit rândurile rămase. Aruncă dacă nu le poate citi: atunci nu se șterge nimic. */
async function citesteReferinte(admin: Admin, tenantId: string): Promise<string[]> {
  const toate: string[] = []
  for (const [tabel, coloana] of REFERINTE) {
    for (let de = 0; ; de += PAGINA) {
      const { data, error } = await admin
        .from(tabel as 'capcane_montate')
        .select(coloana as 'foto_url')
        .eq('tenant_id', tenantId)
        .order('id' as 'foto_url', { ascending: true })
        .range(de, de + PAGINA - 1)
      if (error) throw new Error(`Citire ${tabel}: ${error.message}`)
      const rows = (data ?? []) as unknown as Array<Record<string, unknown>>
      for (const row of rows) {
        const valoare = row[coloana]
        if (typeof valoare === 'string' && valoare) toate.push(valoare)
      }
      if (rows.length < PAGINA) break
    }
  }
  return toate
}

/**
 * „Golește ferma”: fișierele la care nu mai trimite niciun rând, create înainte de începutul cererii (o poză urcată chiar
 * atunci, al cărei rând nu e încă scris, rămâne). Fără dată de creare, fișierul rămâne.
 */
export async function stergeFisiereNefolosite(admin: Admin, tenantId: string, inceput: Date, route: string): Promise<void> {
  await cuReincercare(admin, tenantId, route, async () => {
    const fisiere = await listeazaFisiereFerma(admin, tenantId, BUCKETURI_LA_GOLIRE)
    const referinte = await citesteReferinte(admin, tenantId)
    return fisiere.filter(
      (f) =>
        f.creatLa !== null &&
        Date.parse(f.creatLa) < inceput.getTime() &&
        !referinte.some((valoare) => valoare.includes(f.path)),
    )
  })
}
