import { join } from 'node:path'

import { expect, type Browser, type BrowserContext } from '@playwright/test'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import { esteEmailDemo, esteEmailOperator } from '../../src/lib/auth/domenii-ascunse'
import { accessLevelForModule, type FarmMemberModule, type FarmMemberModuleAccess } from '../../src/lib/farm-members/access'
import { aziRo, pornesteDemoNou, sesiuneDinContext } from './demo'

/** Ajutoarele probelor de drepturi pe sesiuni reale: `rls-proba.spec.ts` (promptul 42) și `rls-proba-46.spec.ts`. */

/** Ferma lui Andrei: nu se atinge niciodată. */
const FERMA_PROTEJATA = '99485d6b-f186-49db-a379-bb9a12d34968'
export const DOSAR = join(process.cwd(), 'docs/redesign')

/** Coloana obligatorie pusă pe `null`, unde tabelul nu are `id` (la inserare lipsește oricum cheia). */
const COLOANA_FARA_ID: Record<string, string> = {
  analize_fructe_parcele: 'analiza_id',
  association_categories: 'key',
  association_public_contacts: 'slug',
  farmer_legal_docs: 'created_at',
  farmer_weekly_summary_runs: 'week_start',
  magazie_produse: 'produs_id',
  memento_analize_sezon: 'an',
  notificari_preferinte: 'tipuri',
  shop_order_erp_links: 'shop_order_id',
}

const CU_FERMA = `activitati_agricole activitati_extra_season ai_conversations ai_usage_log ajustari_stoc alert_dismissals
  analize_fructe analize_fructe_parcele analize_fructe_substante analytics_events aplicari_tratament
  aplicari_tratament_produse association_product_offers capcane_montate capcane_verificari cheltuieli_diverse
  cheltuieli_recurente clienti clienti_merge_audit comenzi configurari_parcela_sezon crop_varieties crops culegatori
  culture_stage_logs culturi etape_cultura farm_invites farm_members farmer_legal_docs farmer_weekly_summary_runs feedback
  integrations_google_contacts investitii magazie_miscari magazie_produse memento_analize_sezon meteo_cache miscari_stoc
  nomenclatoare parcele parcele_planuri planuri_anuntate planuri_linii_exceptii planuri_linii_sarite planuri_tratament
  planuri_tratament_linie_produse planuri_tratament_linii produse produse_fitosanitare profiles recoltari shop_campaigns
  shop_customers shop_interest_list shop_order_erp_links shop_orders solar_climate_logs stadii_fenologice_parcela
  stock_reservations tenant_settings vanzari vanzari_butasi vanzari_butasi_items vanzari_butasi_plati${
    // Jurnalul încasărilor (promptul 43), după migrarea 20261214100000.
    process.env.REGISTRU_MIGRAT === '1' ? ' vanzari_incasari' : ''
  }`.split(/\s+/)
const FARA_FERMA = `association_categories association_members association_public_contacts audit_logs consent_events
  message_log notificari_preferinte notifications planuri_template planuri_template_linii push_subscriptions
  reguli_recomandare_platforma shop_campaign_adjustments shop_campaign_milestone_rewards shop_campaign_milestones
  shop_notify_requests shop_products tenant_metrics_daily tenants`.split(/\s+/)
const CU_UTILIZATOR = new Set(`ai_conversations ai_usage_log alert_dismissals analytics_events association_members farm_members
  feedback integrations_google_contacts notificari_preferinte notifications push_subscriptions`.split(/\s+/))
const VEDERI = ['activitati_extended', 'activitati_extra_extended', 'parcele_extended', 'vanzari_butasi_extended', 'vanzari_extended']

/** Promptul 48: tabelul → modulele cu care un operator îl mai citește. Lista goală = doar proprietarul. */
export const CITIRE_48: Record<string, FarmMemberModule[]> = {
  recoltari: ['recoltari', 'culegatori'],
  aplicari_tratament: ['tratamente'],
  aplicari_tratament_produse: ['tratamente'],
  produse: ['produse'],
  tenant_settings: [],
  ajustari_stoc: [],
  miscari_stoc: [],
  stock_reservations: [],
}
/** Operatorul cu drepturile date își pierde citirea tabelului prin migrările 48. */
export const pierdeCitirea48 = (tabel: string, drepturi: FarmMemberModuleAccess[]) =>
  tabel in CITIRE_48 && !CITIRE_48[tabel].some((modul) => accessLevelForModule(drepturi, modul) !== null)
/** Rândul din probă după închidere: ferma A nu se mai vede, deci nici nu se mai poate încerca modificarea. */
export const fataDeInchidere = (vechi: string) => vechi.replace(/A: (tot|o parte)/, 'A: nimic').replace('modificare refuzat', 'modificare nu vede rândul')

export type Eroare = { code?: string; message?: string } | null
export type Sesiune = { client: SupabaseClient; userId: string | null }
export type Ferma = Sesiune & { tenantId: string; ctx: BrowserContext }
export type Drepturi = Record<string, Record<string, string>>

export function clientPublic(accessToken?: string): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const cheie = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !cheie) throw new Error('Lipsesc NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY')
  return createClient(url, cheie, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    ...(accessToken ? { global: { headers: { Authorization: `Bearer ${accessToken}` } } } : {}),
  })
}

export async function fermaNoua(browser: Browser, baseURL: string): Promise<Ferma> {
  const ctx = await browser.newContext({ baseURL })
  await pornesteDemoNou(await ctx.newPage())
  return sesiuneFerma(ctx)
}

/** Sesiunea proprietarului demo-ului din context, cu ferma lui. */
export async function sesiuneFerma(ctx: BrowserContext): Promise<Ferma> {
  const sesiune = await sesiuneDinContext(ctx)
  // Paza: doar un cont demo nou scrie ceva.
  if (!sesiune || !esteEmailDemo(sesiune.email)) throw new Error('Sesiunea nu e a unui demo: opresc proba înainte de orice scriere.')
  const client = clientPublic(sesiune.accessToken)
  const { data, error } = await client.from('profiles').select('tenant_id').eq('id', sesiune.userId).single()
  expect(error).toBeNull()
  const tenantId = (data as { tenant_id: string }).tenant_id
  if (!tenantId || tenantId === FERMA_PROTEJATA) throw new Error('Ferma nu e demo-ul nou: opresc proba.')
  return { client, userId: sesiune.userId, tenantId, ctx }
}

/** Operatorul probei din promptul 42. */
const OPERATOR_42: FarmMemberModuleAccess[] = [
  { module: 'comenzi', level: 'write' },
  { module: 'tratamente', level: 'write' },
  { module: 'recoltari', level: 'read' },
]

export async function operatorNou(
  browser: Browser,
  baseURL: string,
  ferma: Ferma,
  modules: FarmMemberModuleAccess[] = OPERATOR_42,
): Promise<Sesiune & { ctx: BrowserContext }> {
  const invitatie = await ferma.ctx.request.post('/api/farm-members/create-invite', {
    headers: { origin: baseURL, referer: `${baseURL}/settings/echipa` },
    data: {
      name: 'Operator probă',
      modules,
    },
  })
  expect(invitatie.status()).toBe(200)
  const token = ((await invitatie.json()) as { invite_url: string }).invite_url.split('/').filter(Boolean).pop() as string
  const ctx = await browser.newContext({ baseURL })
  const intrare = await ctx.request.post('/api/invite/accept', {
    headers: { origin: baseURL, referer: `${baseURL}/invite/${token}` },
    data: { token },
  })
  expect(intrare.status()).toBe(200)
  const sesiune = await sesiuneDinContext(ctx)
  if (!sesiune || !esteEmailOperator(sesiune.email)) throw new Error('Operatorul nu are cont din link.')
  return { client: clientPublic(sesiune.accessToken), userId: sesiune.userId, ctx }
}

/** `42501` = refuzat de RLS; `23502` = RLS a lăsat să treacă și s-a oprit la coloana obligatorie. */
export function verdict(error: Eroare, faraEroare: string): string {
  if (!error) return faraEroare
  if (error.code === '23502') return 'trece'
  if (error.code === '42501') return /permission denied/i.test(error.message ?? '') ? 'fără drept pe tabel' : 'refuzat'
  return `oprit (${error.code || 'fără cod'})`
}

export async function numara(client: SupabaseClient, tabel: string, coloana?: string, valoare?: string): Promise<number | string> {
  for (let incercare = 0; ; incercare++) {
    // `limit(1)` în loc de HEAD: la HEAD, PostgREST nu spune ce eroare a fost.
    let cerere = client.from(tabel).select('*', { count: 'exact' }).limit(1)
    if (coloana && valoare) cerere = cerere.eq(coloana, valoare)
    const { count, error } = await cerere
    if (!error) return count ?? 0
    if (error.code || incercare === 2) return `eroare ${error.code || '?'}`
  }
}

export const cat = (vazute: number | string, total: number | string): string => {
  if (typeof vazute === 'string') return vazute
  if (vazute === 0) return 'nimic'
  return typeof total === 'number' && vazute < total ? 'o parte' : 'tot'
}

export async function probaTabele(
  a: Ferma,
  b: Ferma,
  actori: Record<string, Sesiune>,
  /** Actorii care încearcă doar unele tabele (promptul 46); lipsă = toți, pe toate. */
  doar: (actor: string, tabel: string) => boolean = () => true,
  /** Doar aceste tabele, fără vederi (promptul 48); lipsă = toate. */
  numai?: readonly string[],
): Promise<{ drepturi: Drepturi; goale: string[] }> {
  const drepturi: Drepturi = {}
  const goale: string[] = []
  for (const tabel of [...CU_FERMA, ...FARA_FERMA].sort().filter((t) => !numai || numai.includes(t))) {
    const areFerma = CU_FERMA.includes(tabel)
    const coloanaFerma = areFerma ? 'tenant_id' : tabel === 'tenants' ? 'id' : null
    const coloanaNula = COLOANA_FARA_ID[tabel] ?? 'id'
    const totalA = coloanaFerma ? await numara(a.client, tabel, coloanaFerma, a.tenantId) : 0
    const totalB = coloanaFerma ? await numara(b.client, tabel, coloanaFerma, b.tenantId) : 0

    // Rândul pe care se încearcă modificarea: unul al fermei A (sau al utilizatorului A), ales de proprietarul ei.
    const filtru: [string, string] | null = coloanaFerma
      ? [coloanaFerma, a.tenantId]
      : CU_UTILIZATOR.has(tabel)
        ? ['user_id', a.userId as string]
        : null
    let rand: Record<string, unknown> | null = null
    if (filtru) {
      const { data } = await a.client.from(tabel).select('*').eq(...filtru).limit(1)
      rand = (data?.[0] as Record<string, unknown> | undefined) ?? null
    }
    if (filtru && !rand) goale.push(tabel)

    drepturi[tabel] = {}
    for (const [nume, actor] of Object.entries(actori)) {
      if (!doar(nume, tabel)) continue
      const total = await numara(actor.client, tabel)
      const alLuiA = coloanaFerma ? await numara(actor.client, tabel, coloanaFerma, a.tenantId) : null
      const alLuiB = coloanaFerma ? await numara(actor.client, tabel, coloanaFerma, b.tenantId) : null
      const restul = typeof total === 'number' ? total - (typeof alLuiA === 'number' ? alLuiA : 0) - (typeof alLuiB === 'number' ? alLuiB : 0) : total
      const citire = [
        ...(alLuiA === null ? [] : [`A: ${cat(alLuiA, totalA)}`, `B: ${cat(alLuiB ?? 0, totalB)}`]),
        `${alLuiA === null ? 'rânduri' : 'alte rânduri'}: ${typeof restul === 'number' ? (restul > 0 ? 'da' : 'nu') : restul}`,
      ].join(', ')

      const nou: Record<string, unknown> = { [coloanaNula]: null }
      if (areFerma) nou.tenant_id = a.tenantId
      if (CU_UTILIZATOR.has(tabel)) nou.user_id = a.userId
      if (tabel === 'tenants') nou.owner_user_id = a.userId
      const inserare = verdict((await actor.client.from(tabel).insert(nou)).error, 'SALVAT')
      if (inserare === 'SALVAT') throw new Error(`${tabel}: inserarea cu ${coloanaNula} = null s-a salvat. Opresc proba.`)

      let modificare = '—'
      if (rand && filtru) {
        let cerere = actor.client.from(tabel).update({ [coloanaNula]: null }, { count: 'exact' }).eq(...filtru)
        if (rand[coloanaNula] != null) cerere = cerere.eq(coloanaNula, typeof rand[coloanaNula] === 'object' ? JSON.stringify(rand[coloanaNula]) : rand[coloanaNula])
        const { error, count } = await cerere
        if (!error && count) throw new Error(`${tabel}: modificarea cu ${coloanaNula} = null s-a salvat. Opresc proba.`)
        modificare = verdict(error, 'nu vede rândul')
      }
      drepturi[tabel][nume] = `citire ${citire} | inserare ${inserare} | modificare ${modificare}`
    }
  }
  for (const vedere of numai ? [] : VEDERI) {
    const totalA = await numara(a.client, vedere, 'tenant_id', a.tenantId)
    drepturi[vedere] = {}
    for (const [nume, actor] of Object.entries(actori)) {
      const total = await numara(actor.client, vedere)
      const alLuiA = await numara(actor.client, vedere, 'tenant_id', a.tenantId)
      const altele = typeof total === 'number' && typeof alLuiA === 'number' ? (total > alLuiA ? 'da' : 'nu') : String(total)
      drepturi[vedere][nume] = `citire A: ${cat(alLuiA, totalA)}, alte rânduri: ${altele}`
    }
  }
  return { drepturi, goale }
}

/** Ștergerea, doar pe rânduri create aici de proprietarul A: ceilalți încearcă primii, el la urmă. */
export async function probaStergere(a: Ferma, actori: Record<string, Sesiune>): Promise<Drepturi> {
  const azi = aziRo()
  const marcaj = `PROBA42-${Date.now()}`
  const { data: parcele } = await a.client.from('parcele').select('id').eq('tenant_id', a.tenantId).limit(1)
  const randuri: [string, Record<string, unknown>][] = [
    ['clienti', { id_client: marcaj, nume_client: 'Probă 42' }],
    ['culegatori', { id_culegator: marcaj, nume_prenume: 'Probă 42' }],
    ['cheltuieli_diverse', { id_cheltuiala: marcaj, data: azi, categorie: 'Altele', suma_lei: 1 }],
    ['capcane_montate', { parcela_id: parcele?.[0]?.id, tip_capcana: 'drosophila', nr_bucati: 1, data_montare: azi }],
  ]
  const rezultat: Drepturi = {}
  for (const [tabel, rand] of randuri) {
    const { data, error } = await a.client.from(tabel).insert({ ...rand, tenant_id: a.tenantId }).select('id, tenant_id').single()
    expect(error, `${tabel}: ${error?.message}`).toBeNull()
    const creat = data as { id: string; tenant_id: string }
    expect(creat.tenant_id).toBe(a.tenantId)
    rezultat[tabel] = {}
    for (const nume of ['vizitator', 'proprietar B', 'operator A', 'proprietar A']) {
      const { error: eroare, count } = await actori[nume].client.from(tabel).delete({ count: 'exact' }).eq('id', creat.id).eq('tenant_id', a.tenantId)
      rezultat[tabel][nume] = eroare ? verdict(eroare, '') : count ? 'șterge' : 'nu vede rândul'
      if (!eroare && count) break
    }
  }
  return rezultat
}

/** O poză JPEG de câteva sute de octeți. */
export const POZA = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64')

/** Fișierele: proprietarul A urcă unul mic în dosarul fermei lui, ceilalți încearcă să-l citească, înlocuiască, șteargă. */
export async function probaFisiere(
  a: Ferma,
  actori: Record<string, Sesiune>,
  incearca: readonly string[] = ['vizitator', 'proprietar B', 'operator A'],
): Promise<Drepturi> {
  const rezultat: Drepturi = {}
  for (const bucket of ['analize', 'bonuri', 'capcane', 'legal-docs', 'produse-photos', 'producer-logos', 'producer-photos']) {
    const cale = `${a.tenantId}/proba-42/${crypto.randomUUID()}.jpg`
    const optiuni = { contentType: 'image/jpeg' }
    rezultat[bucket] = {}
    const { error } = await a.client.storage.from(bucket).upload(cale, POZA, optiuni)
    const urcat = !error
    rezultat[bucket]['proprietar A'] = urcat ? 'urcă' : 'refuzat la urcare'
    const create: string[] = []
    for (const nume of incearca) {
      const depozit = actori[nume].client.storage.from(bucket)
      const alta = `${a.tenantId}/proba-42/${crypto.randomUUID()}.jpg`
      const urcare = await depozit.upload(alta, POZA, optiuni)
      if (!urcare.error) create.push(alta)
      const parti = [`urcare ${urcare.error ? 'refuzat' : 'trece'}`]
      if (urcat) {
        const lista = await depozit.list(`${a.tenantId}/proba-42`)
        parti.push(`listă ${lista.error ? 'refuzat' : lista.data.some((f) => cale.endsWith(f.name)) ? 'vede' : 'nu vede'}`)
        const inlocuire = await depozit.update(cale, POZA, optiuni)
        parti.push(`înlocuire ${inlocuire.error ? 'refuzat' : 'trece'}`)
        const stergere = await depozit.remove([cale])
        const sters = !stergere.error && stergere.data.length > 0
        parti.push(`ștergere ${sters ? 'trece' : 'refuzat'}`)
        if (sters) await a.client.storage.from(bucket).upload(cale, POZA, optiuni)
      }
      rezultat[bucket][nume] = parti.join(' | ')
    }
    if (urcat) {
      const inlocuire = await a.client.storage.from(bucket).update(cale, POZA, optiuni)
      const stergere = await a.client.storage.from(bucket).remove([cale, ...create])
      rezultat[bucket]['proprietar A'] += ` | înlocuire ${inlocuire.error ? 'refuzat' : 'trece'} | ștergere ${!stergere.error && stergere.data.length ? 'trece' : 'refuzat'}`
    }
  }
  return rezultat
}
