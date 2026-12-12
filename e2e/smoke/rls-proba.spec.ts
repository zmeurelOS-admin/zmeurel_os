import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { loadEnvConfig } from '@next/env'
import { expect, test, type Browser, type BrowserContext } from '@playwright/test'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import { esteEmailDemo, esteEmailOperator } from '../../src/lib/auth/domenii-ascunse'
import { aziRo, pornesteDemoNou, sesiuneDinContext } from './demo'

/**
 * Proba drepturilor RLS, pe sesiuni reale (promptul 42, §1). Aceeași probă înainte și după migrările
 * `20261213100000` / `20261213110000`: drepturile trebuie să iasă identic.
 *
 *   RLS_PROBA=inainte npm run test:e2e:smoke -- rls-proba   → docs/redesign/rls-proba-inainte.json
 *   RLS_PROBA=dupa    npm run test:e2e:smoke -- rls-proba   → docs/redesign/rls-proba-dupa.json + comparația
 *   RLS_PROBA=umple   npm run test:e2e:smoke -- rls-proba   → o fermă demo nouă, umplută pentru `explain-42.sql`
 *
 * Creează două ferme demo din `/start` și un operator din link în prima („Scrie” pe Comenzi și Tratamente, „Citește” pe
 * Recoltări, „Nu” la rest). Citește și încearcă scrieri ca proprietarul A, operatorul A, proprietarul B și un vizitator
 * fără cont. Cheia publică, fără service role.
 *
 * Inserarea și modificarea nu pot salva nimic: pun `null` într-o coloană obligatorie. Postgres verifică întâi RLS (refuz
 * = `42501`) și abia apoi coloana (`23502` = RLS a lăsat să treacă). Se șterg doar rânduri și fișiere create de probă.
 * Se compară dreptul (tot / o parte / nimic), nu numărul, fiindcă fiecare rulare face ferme noi.
 */
const MOD = process.env.RLS_PROBA
test.skip(!MOD, 'Pornește doar cu RLS_PROBA=inainte, dupa sau umple.')
test.describe.configure({ mode: 'serial' })

/** Ferma lui Andrei: nu se atinge niciodată. */
const FERMA_PROTEJATA = '99485d6b-f186-49db-a379-bb9a12d34968'
const DOSAR = join(process.cwd(), 'docs/redesign')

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
  stock_reservations tenant_settings vanzari vanzari_butasi vanzari_butasi_items vanzari_butasi_plati`.split(/\s+/)
const FARA_FERMA = `association_categories association_members association_public_contacts audit_logs consent_events
  message_log notificari_preferinte notifications planuri_template planuri_template_linii push_subscriptions
  reguli_recomandare_platforma shop_campaign_adjustments shop_campaign_milestone_rewards shop_campaign_milestones
  shop_notify_requests shop_products tenant_metrics_daily tenants`.split(/\s+/)
const CU_UTILIZATOR = new Set(`ai_conversations ai_usage_log alert_dismissals analytics_events association_members farm_members
  feedback integrations_google_contacts notificari_preferinte notifications push_subscriptions`.split(/\s+/))
const VEDERI = ['activitati_extended', 'activitati_extra_extended', 'parcele_extended', 'vanzari_butasi_extended', 'vanzari_extended']

type Eroare = { code?: string; message?: string } | null
type Sesiune = { client: SupabaseClient; userId: string | null }
type Ferma = Sesiune & { tenantId: string; ctx: BrowserContext }
type Drepturi = Record<string, Record<string, string>>

function clientPublic(accessToken?: string): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const cheie = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !cheie) throw new Error('Lipsesc NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY')
  return createClient(url, cheie, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    ...(accessToken ? { global: { headers: { Authorization: `Bearer ${accessToken}` } } } : {}),
  })
}

async function fermaNoua(browser: Browser, baseURL: string): Promise<Ferma> {
  const ctx = await browser.newContext({ baseURL })
  const pagina = await ctx.newPage()
  await pornesteDemoNou(pagina)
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

async function operatorNou(browser: Browser, baseURL: string, ferma: Ferma): Promise<Sesiune & { ctx: BrowserContext }> {
  const invitatie = await ferma.ctx.request.post('/api/farm-members/create-invite', {
    headers: { origin: baseURL, referer: `${baseURL}/settings/echipa` },
    data: {
      name: 'Operator probă 42',
      modules: [
        { module: 'comenzi', level: 'write' },
        { module: 'tratamente', level: 'write' },
        { module: 'recoltari', level: 'read' },
      ],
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
function verdict(error: Eroare, faraEroare: string): string {
  if (!error) return faraEroare
  if (error.code === '23502') return 'trece'
  if (error.code === '42501') return /permission denied/i.test(error.message ?? '') ? 'fără drept pe tabel' : 'refuzat'
  return `oprit (${error.code || 'fără cod'})`
}

async function numara(client: SupabaseClient, tabel: string, coloana?: string, valoare?: string): Promise<number | string> {
  for (let incercare = 0; ; incercare++) {
    // `limit(1)` în loc de HEAD: la HEAD, PostgREST nu spune ce eroare a fost.
    let cerere = client.from(tabel).select('*', { count: 'exact' }).limit(1)
    if (coloana && valoare) cerere = cerere.eq(coloana, valoare)
    const { count, error } = await cerere
    if (!error) return count ?? 0
    if (error.code || incercare === 2) return `eroare ${error.code || '?'}`
  }
}

const cat = (vazute: number | string, total: number | string): string => {
  if (typeof vazute === 'string') return vazute
  if (vazute === 0) return 'nimic'
  return typeof total === 'number' && vazute < total ? 'o parte' : 'tot'
}

async function probaTabele(a: Ferma, b: Ferma, actori: Record<string, Sesiune>): Promise<{ drepturi: Drepturi; goale: string[] }> {
  const drepturi: Drepturi = {}
  const goale: string[] = []
  for (const tabel of [...CU_FERMA, ...FARA_FERMA].sort()) {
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
  for (const vedere of VEDERI) {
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
async function probaStergere(a: Ferma, actori: Record<string, Sesiune>): Promise<Drepturi> {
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

/** Fișierele: proprietarul A urcă unul mic în dosarul fermei lui, ceilalți încearcă să-l citească, înlocuiască, șteargă. */
async function probaFisiere(a: Ferma, actori: Record<string, Sesiune>): Promise<Drepturi> {
  const fisier = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64')
  const rezultat: Drepturi = {}
  for (const bucket of ['analize', 'bonuri', 'capcane', 'legal-docs', 'produse-photos', 'producer-logos', 'producer-photos']) {
    const cale = `${a.tenantId}/proba-42/${crypto.randomUUID()}.jpg`
    const optiuni = { contentType: 'image/jpeg' }
    rezultat[bucket] = {}
    const { error } = await a.client.storage.from(bucket).upload(cale, fisier, optiuni)
    const urcat = !error
    rezultat[bucket]['proprietar A'] = urcat ? 'urcă' : 'refuzat la urcare'
    const create: string[] = []
    for (const nume of ['vizitator', 'proprietar B', 'operator A']) {
      const depozit = actori[nume].client.storage.from(bucket)
      const alta = `${a.tenantId}/proba-42/${crypto.randomUUID()}.jpg`
      const urcare = await depozit.upload(alta, fisier, optiuni)
      if (!urcare.error) create.push(alta)
      const parti = [`urcare ${urcare.error ? 'refuzat' : 'trece'}`]
      if (urcat) {
        const lista = await depozit.list(`${a.tenantId}/proba-42`)
        parti.push(`listă ${lista.error ? 'refuzat' : lista.data.some((f) => cale.endsWith(f.name)) ? 'vede' : 'nu vede'}`)
        const inlocuire = await depozit.update(cale, fisier, optiuni)
        parti.push(`înlocuire ${inlocuire.error ? 'refuzat' : 'trece'}`)
        const stergere = await depozit.remove([cale])
        const sters = !stergere.error && stergere.data.length > 0
        parti.push(`ștergere ${sters ? 'trece' : 'refuzat'}`)
        if (sters) await a.client.storage.from(bucket).upload(cale, fisier, optiuni)
      }
      rezultat[bucket][nume] = parti.join(' | ')
    }
    if (urcat) {
      const inlocuire = await a.client.storage.from(bucket).update(cale, fisier, optiuni)
      const stergere = await a.client.storage.from(bucket).remove([cale, ...create])
      rezultat[bucket]['proprietar A'] += ` | înlocuire ${inlocuire.error ? 'refuzat' : 'trece'} | ștergere ${!stergere.error && stergere.data.length ? 'trece' : 'refuzat'}`
    }
  }
  return rezultat
}

test('drepturile pe fiecare tabel, pe sesiuni reale', async ({ browser, baseURL }) => {
  test.skip(MOD !== 'inainte' && MOD !== 'dupa')
  test.setTimeout(900_000)
  loadEnvConfig(process.cwd(), false, { info: () => undefined, error: console.error })
  const url = baseURL ?? 'http://localhost:3000'
  const a = await fermaNoua(browser, url)
  const b = await fermaNoua(browser, url)
  const operator = await operatorNou(browser, url, a)
  console.log(`[rls-proba] fermele demo: A ${a.tenantId}, B ${b.tenantId}`)
  const actori: Record<string, Sesiune> = {
    'proprietar A': a,
    'operator A': operator,
    'proprietar B': b,
    vizitator: { client: clientPublic(), userId: null },
  }

  const { drepturi, goale } = await probaTabele(a, b, actori)
  const stergere = await probaStergere(a, actori)
  const fisiere = await probaFisiere(a, actori)
  const rezultat = { rulat_la: new Date().toISOString(), ferme: { A: a.tenantId, B: b.tenantId }, fara_randuri_in_demo: goale, drepturi, stergere, fisiere }
  const iesire = join(DOSAR, `rls-proba-${MOD}.json`)
  mkdirSync(dirname(iesire), { recursive: true })
  writeFileSync(iesire, `${JSON.stringify(rezultat, null, 2)}\n`)
  console.log(`[rls-proba] scris ${iesire}`)

  if (MOD === 'dupa') {
    const caleInainte = join(DOSAR, 'rls-proba-inainte.json')
    expect(existsSync(caleInainte), 'lipsește rls-proba-inainte.json').toBe(true)
    const inainte = JSON.parse(readFileSync(caleInainte, 'utf8')) as typeof rezultat
    const diferente: string[] = []
    for (const parte of ['drepturi', 'stergere', 'fisiere'] as const) {
      for (const tabel of new Set([...Object.keys(inainte[parte]), ...Object.keys(rezultat[parte])])) {
        for (const actor of Object.keys(actori)) {
          const vechi = inainte[parte][tabel]?.[actor]
          const nou = rezultat[parte][tabel]?.[actor]
          if (vechi !== nou) diferente.push(`${parte} · ${tabel} · ${actor}:\n    înainte: ${vechi}\n    după:    ${nou}`)
        }
      }
    }
    console.log(diferente.length ? `[rls-proba] ${diferente.length} DIFERENȚE\n${diferente.join('\n')}` : '[rls-proba] zero diferențe')
    expect(diferente).toEqual([])
  }
})

test('o fermă demo umplută, pentru măsurătoare', async ({ browser, baseURL }) => {
  test.skip(MOD !== 'umple')
  test.setTimeout(300_000)
  loadEnvConfig(process.cwd(), false, { info: () => undefined, error: console.error })
  const f = await fermaNoua(browser, baseURL ?? 'http://localhost:3000')
  const tenant_id = f.tenantId
  const prima = async (tabel: string) => ((await f.client.from(tabel).select('id').eq('tenant_id', tenant_id).limit(1)).data?.[0] as { id: string }).id
  const [parcela_id, culegator_id, client_id] = [await prima('parcele'), await prima('culegatori'), await prima('clienti')]
  const N = 600
  const an = Number(aziRo().slice(0, 4))
  /** Zile răspândite în sezonul curent, de la 1 iunie, cinci rânduri pe zi. */
  const zi = (i: number) => new Date(Date.UTC(an, 5, 1 + Math.floor(i / 5))).toISOString().slice(0, 10)
  const randuri = (fa: (i: number) => Record<string, unknown>) => Array.from({ length: N }, (_, i) => ({ tenant_id, ...fa(i) }))
  const adauga = async (tabel: string, lista: Record<string, unknown>[], lot = 100) => {
    for (let i = 0; i < lista.length; i += lot) {
      const { error } = await f.client.from(tabel).insert(lista.slice(i, i + lot))
      expect(error, `${tabel}: ${error?.message}`).toBeNull()
    }
  }
  const m = `M42-${Date.now().toString(36)}`
  await adauga('recoltari', randuri((i) => ({ id_recoltare: `${m}-R${i}`, data: zi(i), parcela_id, culegator_id, kg_cal1: 5 + (i % 7), kg_cal2: i % 3, pret_lei_pe_kg_snapshot: 4 })))
  await adauga('vanzari', randuri((i) => ({ id_vanzare: `${m}-V${i}`, data: zi(i), client_id, cantitate_kg: 2 + (i % 5), pret_lei_kg: 30, status_plata: 'platit' })))
  await adauga('cheltuieli_diverse', randuri((i) => ({ id_cheltuiala: `${m}-C${i}`, data: zi(i), categorie: 'Altele', suma_lei: 10 + (i % 40) })))
  const { data: grup, error } = await f.client
    .from('capcane_montate')
    .insert({ tenant_id, parcela_id, tip_capcana: 'drosophila', nr_bucati: 5, data_montare: zi(0) })
    .select('id')
    .single()
  expect(error).toBeNull()
  // Loturi mici: triggerul recitește toate verificările grupului la fiecare rând; înainte de migrare, 100 odată depășesc
  // limita de timp a bazei.
  await adauga('capcane_verificari', randuri((i) => ({ capcana_montata_id: (grup as { id: string }).id, data_verificare: zi(i), nr_capturati: i % 4, capcana_nr: (i % 5) + 1 })), 10)
  const numere = await Promise.all(['recoltari', 'vanzari', 'cheltuieli_diverse', 'capcane_verificari'].map(async (t) => `${t} ${await numara(f.client, t, 'tenant_id', tenant_id)}`))
  console.log(`[rls-umple] ferma demo ${tenant_id}, proprietarul ${f.userId}: ${numere.join(', ')}`)
})
