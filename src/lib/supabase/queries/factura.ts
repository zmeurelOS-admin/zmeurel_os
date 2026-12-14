/**
 * Salvarea unei facturi citite din poză (promptul 45, §1.6), după ce omul a verificat rândurile. Trece prin drumurile
 * existente: produse noi (`creeazaProdusFerma`, fără dublare după nume), poza o dată în `bonuri`, cheltuielile
 * (`createCheltuiala`, una pe categorie) și câte o intrare în Magazie pe rând.
 *
 * Toate cheile vin din cheia formularului, deci la reîncercare se scrie doar ce lipsește.
 */
import { uploadBon } from '@/lib/bonuri'
import { cantitateRand, cheieCheltuiala, cheieIntrare, cheltuieliDinRanduri, type RandVerificare } from '@/lib/factura/randuri'
import { CATEGORII_CHELTUIELI } from '@/lib/financial/categories'
import { searchKey } from '@/lib/format-ro'
import type { DocumentTip, MetodaPlata } from '@/lib/rapoarte/registru'
import { createCheltuiala } from '@/lib/supabase/queries/cheltuieli'
import { asiguraProdus, insereazaMiscare } from '@/lib/supabase/queries/magazie'
import { creeazaProdusFerma, type TipProdusNou } from '@/lib/supabase/queries/tratamente'
import { getSupabase } from '@/lib/supabase/client'
import { getTenantId } from '@/lib/tenant/get-tenant'

export interface FacturaDeSalvat {
  /** Cheia formularului. */
  cheie: string
  randuri: readonly RandVerificare[]
  furnizor: string | null
  data: string
  numar: string | null
  documentTip: DocumentTip | null
  metoda: MetodaPlata | null
  poza: Blob | null
  treceLaCheltuieli: boolean
  esteProprietar: boolean
  /** Migrarea 43 aplicată: documentul și metoda se pot scrie pe cheltuială. */
  cuDocument: boolean
}

export interface FacturaSalvata {
  produse: number
  cheltuieli: number
  /** Suma trecută la cheltuieli. */
  lei: number
  bonSalvat: boolean
}

export async function salveazaFactura(input: FacturaDeSalvat): Promise<FacturaSalvata> {
  const supabase = getSupabase()
  const tenantId = await getTenantId(supabase)
  const owner = input.esteProprietar
  const randuri = input.randuri.filter((rand) => !rand.scos)
  const randuriProdus = randuri.filter((rand) => !rand.doarCheltuiala && rand.produs)

  // 1. Produsele noi și unitatea lor în Magazie (un rând existent nu se schimbă).
  const noi = new Map<string, string>()
  const idPePoz = new Map<number, string>()
  for (const rand of randuriProdus) {
    const produs = rand.produs!
    let id = produs.id
    if (!id) {
      const nume = searchKey(produs.nume)
      id = noi.get(nume) ?? (await creeazaProdusFerma({ nume: produs.nume, tip: produs.tip as TipProdusNou, phiZile: null })).id
      noi.set(nume, id)
    }
    idPePoz.set(rand.poz, id)
    await asiguraProdus(supabase, tenantId, id, rand.unitate)
  }

  // 2. Poza, o singură dată (bucketul `bonuri` e doar al proprietarului).
  const bonPath = owner && input.poza ? await uploadBon({ table: 'magazie', key: input.cheie, blob: input.poza }) : null

  // 3. Cheltuielile, una pe categorie.
  const cheltuialaPePoz = new Map<number, string>()
  const cheltuieli = owner && input.treceLaCheltuieli ? cheltuieliDinRanduri(randuri, input.cheie, input.numar) : []
  for (const cheltuiala of cheltuieli) {
    const creata = await createCheltuiala({
      client_sync_id: cheltuiala.clientSyncId,
      data: input.data,
      categorie: cheltuiala.categorie,
      suma_lei: cheltuiala.suma,
      furnizor: input.furnizor ?? undefined,
      descriere: cheltuiala.descriere,
      document_url: bonPath ?? undefined,
      ...(input.cuDocument ? { document_tip: input.documentTip, document_nr: input.numar, metoda_plata: input.metoda } : {}),
    })
    for (const poz of cheltuiala.pozitii) cheltuialaPePoz.set(poz, creata.id)
  }

  // 4. Intrările în Magazie, câte una pe rând.
  const { data: userData } = await supabase.auth.getUser()
  for (const rand of randuriProdus) {
    const cantitate = cantitateRand(rand)
    if ('lipsa' in cantitate) throw new Error(`Completează cantitatea la „${rand.denumire}”.`)
    await insereazaMiscare(supabase, {
      tenant_id: tenantId,
      produs_id: idPePoz.get(rand.poz),
      tip: 'intrare',
      cantitate: cantitate.cantitate,
      data: input.data,
      pret_total_lei: owner && rand.pret !== null && rand.pret > 0 ? rand.pret : null,
      furnizor: input.furnizor,
      bon_path: bonPath,
      cheltuiala_id: cheltuialaPePoz.get(rand.poz) ?? null,
      client_sync_id: cheieIntrare(input.cheie, rand.poz),
      created_by: userData.user?.id ?? null,
    })
  }

  return {
    produse: randuriProdus.length,
    cheltuieli: cheltuieli.length,
    lei: cheltuieli.reduce((suma, cheltuiala) => suma + cheltuiala.suma, 0),
    bonSalvat: bonPath !== null,
  }
}

/**
 * Factura e deja notată? (același furnizor și număr). Întoarce ziua cheltuielii găsite. Cheltuielile scrise de
 * formularul de acum (o încercare căzută la jumătate) nu se numără. Cere coloana `document_nr` (migrarea 43).
 */
export async function facturaDejaNotata(input: { numar: string; furnizor: string | null; cheie: string }): Promise<string | null> {
  const numar = input.numar.trim()
  if (!numar) return null
  const supabase = getSupabase()
  const tenantId = await getTenantId(supabase)
  const { data, error } = await (supabase as unknown as {
    from: (table: string) => { select: (c: string) => { eq: (c: string, v: string) => { eq: (c: string, v: string) => PromiseLike<{ data: unknown; error: unknown }> } } }
  })
    .from('cheltuieli_diverse')
    .select('data,furnizor,client_sync_id')
    .eq('tenant_id', tenantId)
    .eq('document_nr', numar)
  if (error) return null

  const aleMele = new Set(CATEGORII_CHELTUIELI.map((categorie) => cheieCheltuiala(input.cheie, categorie)))
  const furnizor = searchKey(input.furnizor)
  const gasita = ((data ?? []) as Array<{ data: string; furnizor: string | null; client_sync_id: string | null }>).find(
    (rand) => !aleMele.has(rand.client_sync_id ?? '') && (!furnizor || !rand.furnizor || searchKey(rand.furnizor) === furnizor),
  )
  return gasita ? String(gasita.data).slice(0, 10) : null
}
