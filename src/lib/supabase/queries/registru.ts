/**
 * Registrul de încasări și plăți (promptul 43): citirea datelor și corectarea metodei / documentului, cu sesiunea
 * utilizatorului. Banii sunt doar ai proprietarului (RLS și `noteaza_incasare`). Fără migrarea promptului 43,
 * registrul se face din coloanele vechi: fără document, cu metoda doar la cheltuieli.
 */
import { loadSchemaFeaturesSafe } from '@/lib/schema-features'
import { citesteDocumentTip, citesteMetoda } from '@/lib/rapoarte/registru/metoda'
import type { AntetRegistru, DateRegistru, IncasareJurnal, NotaPlata, RandJurnal } from '@/lib/rapoarte/registru'
import { getSupabase } from '@/lib/supabase/client'
import { EroareCitire, toateRandurile, type ClientCitire } from '@/lib/supabase/toate-randurile'
import { getTenantId } from '@/lib/tenant/get-tenant'

type EroareBaza = { message?: string; code?: string } | null

export interface DateRegistruCitite {
  date: DateRegistru
  antet: AntetRegistru
  /** Migrarea promptului 43 e aplicată: metoda, documentul și antetul se pot nota. */
  sePoateNota: boolean
}

const JURNAL = 'suma_lei,data,metoda,document_tip,document_nr,created_at'

async function citesteJurnalButasi(client: ClientCitire, tenantId: string, cuDocument: boolean): Promise<IncasareJurnal[] | undefined> {
  const coloane = cuDocument ? `id,sursa_id:comanda_id,${JURNAL}` : 'id,sursa_id:comanda_id,suma_lei,data,created_at'
  try {
    return await toateRandurile<IncasareJurnal>(client, 'vanzari_butasi_plati', coloane, tenantId)
  } catch (eroare) {
    // Tabelul vine din migrarea `20261201100000`; fără el, banii se citesc de pe comandă.
    if (eroare instanceof EroareCitire && (eroare.code === '42P01' || eroare.code === 'PGRST205')) return undefined
    throw eroare
  }
}

async function citesteAntet(client: ClientCitire, tenantId: string, cuRegistru: boolean): Promise<AntetRegistru> {
  const { data, error } = await client
    .from('farmer_legal_docs')
    .select(`full_name,cui,locality${cuRegistru ? ',registru_denumire,adresa_sediu' : ''}`)
    .eq('tenant_id', tenantId)
  if (error) throw new EroareCitire(error.message || 'Nu s-au putut citi Actele fermei.', error.code)
  const rand = ((data ?? [])[0] ?? null) as Record<string, string | null> | null
  const text = (coloana: string) => String(rand?.[coloana] ?? '').trim()
  return { denumire: text('registru_denumire') || text('full_name'), cui: text('cui'), adresa: text('adresa_sediu') || text('locality') }
}

export async function citesteDateRegistru(): Promise<DateRegistruCitite> {
  const supabase = getSupabase()
  const client = supabase as unknown as ClientCitire
  const [tenantId, are] = await Promise.all([getTenantId(supabase), loadSchemaFeaturesSafe()])
  const toate = <T,>(tabel: string, coloane: string) => toateRandurile<T>(client, tabel, coloane, tenantId)
  const cuDocument = are.registruIncasari ? ',document_tip,document_nr' : ''

  const [vanzari, incasariVanzari, comenzi, butasi, platiButasi, cheltuieli, investitii, clienti, antet] = await Promise.all([
    toate<DateRegistru['vanzari'][number]>(
      'vanzari',
      `id,data,client_id,comanda_id,cantitate_kg,pret_lei_kg,status_plata,data_incasare,created_at${are.vanzariPlataPartiala ? ',suma_incasata_partial_lei,data_incasare_partiala' : ''}`,
    ),
    are.registruIncasari ? toate<IncasareJurnal>('vanzari_incasari', `id,sursa_id:vanzare_id,${JURNAL}`) : Promise.resolve(undefined),
    toate<DateRegistru['comenzi'][number]>('comenzi', 'id,order_kind,client_nume_manual'),
    toate<DateRegistru['butasi'][number]>('vanzari_butasi', 'id,status,client_id,client_nume_manual,avans_suma,avans_data,data_comanda,created_at'),
    citesteJurnalButasi(client, tenantId, are.registruIncasari),
    toate<DateRegistru['cheltuieli'][number]>(
      'cheltuieli_diverse',
      `id,data,categorie,descriere,furnizor,suma_lei,metoda_plata,created_at${are.manoperaAutomata ? ',auto_cheie' : ''}${cuDocument}`,
    ),
    toate<DateRegistru['investitii'][number]>('investitii', `id,data,categorie,descriere,furnizor,suma_lei,created_at${are.registruIncasari ? `,metoda_plata${cuDocument}` : ''}`),
    toate<DateRegistru['clienti'][number]>('clienti', 'id,nume_client'),
    citesteAntet(client, tenantId, are.registruIncasari),
  ])
  return { date: { vanzari, incasariVanzari, comenzi, butasi, platiButasi, cheltuieli, investitii, clienti }, antet, sePoateNota: are.registruIncasari }
}

const eroare = (sursa: EroareBaza, rezerva: string) => Object.assign(new Error(sursa?.message || rezerva), { code: sursa?.code })

type Rpc = (fn: string, args: Record<string, unknown>) => Promise<{ error: EroareBaza }>

/** Metoda și documentul unei încasări (`noteaza_incasare`, doar proprietarul). `randId` lipsă = rândul din ziua `data`. */
export async function noteazaIncasare(input: { sursa: 'vanzare' | 'butasi'; sursaId: string; randId?: string | null; data: string } & NotaPlata): Promise<void> {
  const supabase = getSupabase()
  const rpc = supabase.rpc as unknown as Rpc
  const { error } = await rpc.call(supabase, 'noteaza_incasare', {
    p_sursa: input.sursa,
    p_sursa_id: input.sursaId,
    p_rand_id: input.randId ?? null,
    p_data: input.data,
    p_metoda: input.metoda,
    p_document_tip: input.documentTip,
    p_document_nr: input.documentNr.trim() || null,
  })
  if (error) throw eroare(error, 'Nu am putut nota documentul.')
}

/** Rândul din registru, corectat pe loc: doar metoda și documentul (suma și data se schimbă în modulul lui). */
export async function salveazaNotaRand(rand: Pick<RandJurnal, 'sursa' | 'sursaId' | 'incasareId' | 'data'>, nota: NotaPlata): Promise<void> {
  if (rand.sursa === 'vanzare' || rand.sursa === 'butasi') {
    await noteazaIncasare({ sursa: rand.sursa, sursaId: rand.sursaId, randId: rand.incasareId, data: rand.data, ...nota })
    return
  }
  const supabase = getSupabase()
  const tenantId = await getTenantId(supabase)
  const { data, error } = await supabase
    .from(rand.sursa === 'investitie' ? 'investitii' : 'cheltuieli_diverse')
    .update({ metoda_plata: nota.metoda, document_tip: nota.documentTip, document_nr: nota.documentNr.trim() || null })
    .eq('id', rand.sursaId)
    .eq('tenant_id', tenantId)
    .select('id')
  if (error) throw eroare(error, 'Nu am putut salva rândul.')
  if (!data || data.length === 0) throw new Error('Rândul nu mai există. Reîncarcă registrul.')
}

/** Metoda și documentul unei cheltuieli sau investiții, pentru editare (listele nu le aduc). */
export async function citesteNota(tabel: 'cheltuieli_diverse' | 'investitii', id: string): Promise<NotaPlata> {
  const { data, error } = await getSupabase().from(tabel).select('metoda_plata,document_tip,document_nr').eq('id', id).maybeSingle()
  if (error) throw eroare(error, 'Nu am putut citi documentul.')
  return { metoda: citesteMetoda(data?.metoda_plata), documentTip: citesteDocumentTip(data?.document_tip), documentNr: data?.document_nr ?? '' }
}

/** Antetul registrului, în Actele fermei (CUI-ul e cel de acolo). */
export async function salveazaAntetRegistru(antet: AntetRegistru): Promise<void> {
  const supabase = getSupabase()
  const tenantId = await getTenantId(supabase)
  const gol = (text: string) => text.trim() || null
  const { error } = await supabase
    .from('farmer_legal_docs')
    .upsert({ tenant_id: tenantId, registru_denumire: gol(antet.denumire), cui: gol(antet.cui), adresa_sediu: gol(antet.adresa) }, { onConflict: 'tenant_id' })
  if (error) throw eroare(error, 'Nu am putut salva antetul.')
}
