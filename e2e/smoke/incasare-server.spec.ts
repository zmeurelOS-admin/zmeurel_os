import { loadEnvConfig } from '@next/env'
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import { esteEmailDemo, esteEmailOperator } from '../../src/lib/auth/domenii-ascunse'
import { aziRo, iesiDinCont, pornesteDemoNou, sesiuneDinContext } from './demo'

/**
 * „Încasează” doar la proprietar, pe server (promptul 39, §3, migrarea `20261211100000_incasare_doar_proprietar.sql`).
 * Pornește DOAR cu `INCASARE_SERVER=1` (după aplicarea migrării), pe build-ul de producție, ca restul setului smoke.
 *
 * Totul se întâmplă într-un demo nou, creat din `/start`: proprietarul demo-ului invită din link doi operatori (unul cu
 * „Scrie” pe Comenzi, unul doar cu „Citește”), care intră prin `POST /api/invite/accept`, ca din telefon. RPC-urile se
 * cheamă cu sesiunea fiecăruia (cheia publică + tokenul din cookie), deci trec prin aceleași verificări ca aplicația.
 * Fără service role. Comenzile de test le creează proprietarul, în demo.
 *
 * Operatorii din link legați doar de demo pleacă la curățarea demo-ului (`esteEmailOperator`). Un livrator NU se
 * creează: rândul lui din `farm_members` (fără `user_id`) ar fi „semn de fermă reală” și demo-ul n-ar mai fi șters
 * (`semneFermaReala`). Scenariul 7 verifică ruta livratorului fără token valid și că nu atinge comanda.
 *
 *   1. proprietarul: `adauga_plata_vanzare` și `mark_comanda_incasata` → merg;
 *   2. operator cu „Scrie”: `mark_comanda_incasata` → refuzat (`INCASARE_DOAR_PROPRIETAR`);
 *   3. același operator: `adauga_plata_vanzare` → refuzat (`INCASARE_DOAR_PROPRIETAR`);
 *   4. același operator, la livrare: `set_comanda_delivered(…, 'platit')` → merge; `livreaza_comanda_cu_plata` cu 50
 *      din 120 lei → merge (50 primiți, rest 70); aceeași cheie → nu dublează; altă cheie pe comanda livrată → refuzat
 *      (`COMANDA_DEJA_LIVRATA`);
 *   5. același operator: redeschiderea comenzii încasate → refuzat (`REDESCHIDERE_DOAR_PROPRIETAR`); a celei livrate
 *      neîncasate, fără avans → merge;
 *   6. operator doar cu „Citește”: livrarea, livrarea cu plată, redeschiderea → `forbidden_read_only`; încasarea și
 *      plata → refuzate (după migrare, cu `INCASARE_DOAR_PROPRIETAR`, verificarea de proprietar vine prima);
 *   7. `POST /api/livrator/deliver` fără token valid → 401, comanda neatinsă;
 *   8. `deliver_order_atomic` chemată de operator → `permission denied`;
 *   9. „Livrează și copiază” cu avans (promptul 40, migrarea `20261212100000_pret_obligatoriu.sql`): operatorul cu
 *      „Scrie” livrează, notează 50 din 120 lei și primește comanda nouă; aceeași cheie încă o dată → același răspuns,
 *      o singură plată, o singură copie; altă cheie → refuzat; după livrare tot nu poate încasa restul. Doar cu
 *      „Citește” → `forbidden_read_only`. Pică înainte de migrarea 20261212100000;
 *  10. livrările vechi ale magazinului (`deliver_shop_order_atomic`, `…_partial`) chemate de operator și de proprietar →
 *      `permission denied`. Doar cu `MAGAZIN_INCHIS=1`, după migrarea 20261213120000. Id-ul comenzii e inexistent, deci
 *      nici înainte de migrare nu s-ar livra nimic.
 */

test.skip(process.env.INCASARE_SERVER !== '1', 'Pornește doar cu INCASARE_SERVER=1, după aplicarea migrării.')
test.describe.configure({ mode: 'serial' })

/** Ferma lui Andrei: nu se atinge niciodată. */
const FERMA_PROTEJATA = '99485d6b-f186-49db-a379-bb9a12d34968'
const KG = 2
const PRET = 60 // 2 kg × 60 lei = 120 lei

type Rezultat = { data: unknown; error: { code?: string; message?: string; details?: string } | null }

let browser: Browser
let baseURL: string
let proprietarCtx: BrowserContext
let proprietarPagina: Page
let scrieCtx: BrowserContext
let citesteCtx: BrowserContext
let proprietar: SupabaseClient
let scrie: SupabaseClient
let citeste: SupabaseClient
let tenantId: string
let produsId: string | null = null
const jurnal: string[] = []

function noteaza(linie: string) {
  jurnal.push(linie)
  console.log(`[incasare-server] ${linie}`)
}

function clientCuToken(accessToken: string): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const cheie = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !cheie) throw new Error('Lipsesc NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY')
  return createClient(url, cheie, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  })
}

async function rpc(client: SupabaseClient, fn: string, args: Record<string, unknown>): Promise<Rezultat> {
  const { data, error } = await client.rpc(fn, args)
  return { data, error }
}

function descrie(r: Rezultat): string {
  if (!r.error) return 'ok'
  return `refuzat: ${r.error.code ?? '?'} · ${r.error.details ?? '-'} · „${r.error.message ?? ''}”`
}

function asteaptaReusita(r: Rezultat, ce: string) {
  expect(r.error, `${ce}: ${descrie(r)}`).toBeNull()
}

function asteaptaRefuz(r: Rezultat, ce: string, potrivire: { details?: string; message?: RegExp; code?: string }) {
  expect(r.error, `${ce} trebuia refuzat`).not.toBeNull()
  if (potrivire.details) expect(r.error?.details, `${ce}: ${descrie(r)}`).toBe(potrivire.details)
  if (potrivire.message) expect(r.error?.message ?? '', `${ce}: ${descrie(r)}`).toMatch(potrivire.message)
  if (potrivire.code) expect(r.error?.code, `${ce}: ${descrie(r)}`).toBe(potrivire.code)
}

/** O comandă nouă a demo-ului (2 kg × 60 lei), pusă „în livrare” de proprietar. */
async function comandaInLivrare(eticheta: string): Promise<string> {
  const azi = aziRo()
  const { data, error } = await proprietar
    .from('comenzi')
    .insert({
      tenant_id: tenantId,
      client_nume_manual: `Test încasare 39 · ${eticheta}`,
      data_comanda: azi,
      data_livrare: azi,
      cantitate_kg: KG,
      pret_per_kg: PRET,
      total: KG * PRET,
      status: 'confirmata',
      produs_id: produsId,
    })
    .select('id, tenant_id')
    .single()
  expect(error, `comanda ${eticheta}: ${error?.message}`).toBeNull()
  const rand = data as { id: string; tenant_id: string }
  expect(rand.tenant_id).toBe(tenantId)
  asteaptaReusita(await rpc(proprietar, 'set_comanda_in_delivery', { p_comanda_id: rand.id }), `în livrare ${eticheta}`)
  return rand.id
}

async function vanzareaComenzii(comandaId: string) {
  const { data: comanda, error } = await proprietar
    .from('comenzi')
    .select('id, status, linked_vanzare_id')
    .eq('id', comandaId)
    .single()
  expect(error).toBeNull()
  const c = comanda as { status: string; linked_vanzare_id: string | null }
  if (!c.linked_vanzare_id) return { comanda: c, vanzare: null }
  const { data: vanzare, error: eroareVanzare } = await proprietar
    .from('vanzari')
    .select('id, status_plata, suma_incasata_partial_lei, plati_aplicate, cantitate_kg, pret_lei_kg')
    .eq('id', c.linked_vanzare_id)
    .single()
  expect(eroareVanzare).toBeNull()
  return {
    comanda: c,
    vanzare: vanzare as {
      id: string
      status_plata: string
      suma_incasata_partial_lei: number | null
      plati_aplicate: string[] | null
      cantitate_kg: number
      pret_lei_kg: number
    },
  }
}

/** Invitația din link (Echipa → „Invită”), creată de proprietarul demo-ului; întoarce tokenul. */
async function invitatie(nume: string, nivel: 'read' | 'write'): Promise<string> {
  const raspuns = await proprietarPagina.request.post('/api/farm-members/create-invite', {
    headers: { origin: baseURL, referer: `${baseURL}/settings/echipa` },
    data: { modules: [{ module: 'comenzi', level: nivel }], name: nume },
  })
  const corp = (await raspuns.json()) as { success?: boolean; invite_url?: string; error?: string }
  expect(raspuns.status(), `invitația ${nume}: ${corp.error}`).toBe(200)
  const token = corp.invite_url?.split('/').filter(Boolean).pop()
  expect(token).toMatch(/^[0-9a-f-]{36}$/)
  return token as string
}

/** „Intră în fermă” din link, într-un browser nou (fără sesiune); întoarce contextul cu sesiunea operatorului. */
async function intraDinLink(token: string): Promise<BrowserContext> {
  const ctx = await browser.newContext({ baseURL })
  const raspuns = await ctx.request.post('/api/invite/accept', {
    headers: { origin: baseURL, referer: `${baseURL}/invite/${token}` },
    data: { token },
  })
  const corp = (await raspuns.json()) as { success?: boolean; error?: string }
  expect(raspuns.status(), `accept: ${corp.error}`).toBe(200)
  return ctx
}

test.beforeAll(async ({ browser: b, baseURL: url }) => {
  test.setTimeout(240_000)
  loadEnvConfig(process.cwd(), false, { info: () => undefined, error: console.error })
  browser = b
  baseURL = url ?? 'http://localhost:3000'

  proprietarCtx = await browser.newContext({ baseURL })
  proprietarPagina = await proprietarCtx.newPage()
  await pornesteDemoNou(proprietarPagina)

  const sesiuneProprietar = await sesiuneDinContext(proprietarCtx)
  // Paza: doar un cont demo nou scrie ceva.
  if (!sesiuneProprietar || !esteEmailDemo(sesiuneProprietar.email)) {
    throw new Error('Sesiunea nu e a unui demo: opresc testul înainte de orice scriere.')
  }
  proprietar = clientCuToken(sesiuneProprietar.accessToken)

  const { data: profil, error } = await proprietar
    .from('profiles')
    .select('tenant_id')
    .eq('id', sesiuneProprietar.userId)
    .single()
  expect(error).toBeNull()
  tenantId = (profil as { tenant_id: string }).tenant_id
  if (!tenantId || tenantId === FERMA_PROTEJATA) throw new Error('Ferma nu e demo-ul nou: opresc testul.')
  noteaza(`demo nou: ferma ${tenantId}`)

  const { data: comandaDemo } = await proprietar
    .from('comenzi')
    .select('produs_id')
    .not('produs_id', 'is', null)
    .limit(1)
    .maybeSingle()
  produsId = (comandaDemo as { produs_id: string } | null)?.produs_id ?? null

  scrieCtx = await intraDinLink(await invitatie('Operator Scrie', 'write'))
  citesteCtx = await intraDinLink(await invitatie('Operator Citește', 'read'))
  const sesiuneScrie = await sesiuneDinContext(scrieCtx)
  const sesiuneCiteste = await sesiuneDinContext(citesteCtx)
  if (!sesiuneScrie || !esteEmailOperator(sesiuneScrie.email)) throw new Error('Operatorul „Scrie” nu are cont din link.')
  if (!sesiuneCiteste || !esteEmailOperator(sesiuneCiteste.email)) throw new Error('Operatorul „Citește” nu are cont din link.')
  scrie = clientCuToken(sesiuneScrie.accessToken)
  citeste = clientCuToken(sesiuneCiteste.accessToken)
  noteaza('operatorii „Scrie” și „Citește” pe Comenzi au intrat din link')
})

test.afterAll(async () => {
  for (const ctx of [scrieCtx, citesteCtx, proprietarCtx]) {
    if (!ctx) continue
    await ctx.request
      .post('/api/auth/sign-out', { headers: { origin: baseURL, referer: `${baseURL}/dashboard` }, maxRedirects: 0 })
      .catch(() => undefined)
  }
  if (proprietarPagina) await iesiDinCont(proprietarPagina, baseURL).catch(() => undefined)
  await Promise.all([scrieCtx, citesteCtx, proprietarCtx].map((ctx) => ctx?.close()))
  console.log(`[incasare-server] REZUMAT\n${jurnal.join('\n')}`)
})

// Comenzile scenariilor, create pe rând.
let comandaNeincasataOperator = '' // livrată „neplatit” de proprietar: scenariile 2, 3, 5b
let comandaPlatita = '' // livrată „platit” de operator: scenariile 4a, 5a

test('1. proprietarul: plata parțială și „Încasează” merg', async () => {
  const id = await comandaInLivrare('1 proprietar')
  asteaptaReusita(await rpc(proprietar, 'set_comanda_delivered', { p_comanda_id: id, p_delivered_qty: KG, p_status_plata: 'neplatit' }), 'livrare neplatit')
  const { vanzare } = await vanzareaComenzii(id)
  expect(vanzare?.status_plata).not.toBe('platit')

  const plata = await rpc(proprietar, 'adauga_plata_vanzare', {
    p_vanzare_id: vanzare!.id,
    p_suma_lei: 20,
    p_data: aziRo(),
    p_plata_id: crypto.randomUUID(),
  })
  asteaptaReusita(plata, 'adauga_plata_vanzare (proprietar)')
  expect(Number((plata.data as { suma_incasata_partial_lei: number }).suma_incasata_partial_lei)).toBe(20)

  const incasare = await rpc(proprietar, 'mark_comanda_incasata', { p_comanda_id: id })
  asteaptaReusita(incasare, 'mark_comanda_incasata (proprietar)')
  expect((incasare.data as { status_plata: string }).status_plata).toBe('platit')
  noteaza('1. proprietar: adauga_plata_vanzare (20 lei) → ok; mark_comanda_incasata → ok, vânzarea „platit”')
})

test('2–3. operatorul cu „Scrie”: „Încasează” și plata după livrare sunt refuzate', async () => {
  comandaNeincasataOperator = await comandaInLivrare('2 neîncasată')
  asteaptaReusita(
    await rpc(proprietar, 'set_comanda_delivered', { p_comanda_id: comandaNeincasataOperator, p_delivered_qty: KG, p_status_plata: 'neplatit' }),
    'livrare neplatit',
  )
  const { vanzare } = await vanzareaComenzii(comandaNeincasataOperator)

  const incasare = await rpc(scrie, 'mark_comanda_incasata', { p_comanda_id: comandaNeincasataOperator })
  asteaptaRefuz(incasare, 'mark_comanda_incasata (operator Scrie)', { details: 'INCASARE_DOAR_PROPRIETAR', code: '42501' })
  noteaza(`2. operator Scrie: mark_comanda_incasata → ${descrie(incasare)}`)

  const plata = await rpc(scrie, 'adauga_plata_vanzare', {
    p_vanzare_id: vanzare!.id,
    p_suma_lei: 10,
    p_data: aziRo(),
    p_plata_id: crypto.randomUUID(),
  })
  asteaptaRefuz(plata, 'adauga_plata_vanzare (operator Scrie)', { details: 'INCASARE_DOAR_PROPRIETAR', code: '42501' })
  noteaza(`3. operator Scrie: adauga_plata_vanzare → ${descrie(plata)}`)

  const dupa = await vanzareaComenzii(comandaNeincasataOperator)
  expect(dupa.vanzare?.status_plata).toBe(vanzare?.status_plata)
  expect(Number(dupa.vanzare?.suma_incasata_partial_lei ?? 0)).toBe(0)
})

test('4. operatorul cu „Scrie”, la livrare: Cash merge, avansul într-o cerere merge și nu se dublează', async () => {
  comandaPlatita = await comandaInLivrare('4a platit')
  const livrare = await rpc(scrie, 'set_comanda_delivered', { p_comanda_id: comandaPlatita, p_delivered_qty: KG, p_status_plata: 'platit' })
  asteaptaReusita(livrare, 'set_comanda_delivered platit (operator Scrie)')
  expect((await vanzareaComenzii(comandaPlatita)).vanzare?.status_plata).toBe('platit')
  noteaza('4a. operator Scrie: set_comanda_delivered(…, platit) → ok, vânzarea „platit”')

  const comandaAvans = await comandaInLivrare('4b avans')
  const cheie = crypto.randomUUID()
  const args = { p_comanda_id: comandaAvans, p_delivered_qty: KG, p_suma_primita_lei: 50, p_plata_id: cheie }
  asteaptaReusita(await rpc(scrie, 'livreaza_comanda_cu_plata', args), 'livreaza_comanda_cu_plata (operator Scrie)')
  let stare = await vanzareaComenzii(comandaAvans)
  expect(stare.comanda.status).toBe('livrata')
  const total = Number(stare.vanzare!.cantitate_kg) * Number(stare.vanzare!.pret_lei_kg)
  expect(total).toBe(120)
  expect(Number(stare.vanzare!.suma_incasata_partial_lei)).toBe(50)
  expect(stare.vanzare!.status_plata).not.toBe('platit')
  noteaza(`4b. operator Scrie: livreaza_comanda_cu_plata 50 din ${total} lei → ok, primiți 50, rest ${total - 50}`)

  asteaptaReusita(await rpc(scrie, 'livreaza_comanda_cu_plata', args), 'reîncercarea cu aceeași cheie')
  stare = await vanzareaComenzii(comandaAvans)
  expect(Number(stare.vanzare!.suma_incasata_partial_lei)).toBe(50)
  expect(stare.vanzare!.plati_aplicate?.filter((p) => p === cheie)).toHaveLength(1)
  noteaza('4c. aceeași cheie încă o dată → ok, tot 50 lei, cheia o singură dată în plati_aplicate')

  const altaCheie = await rpc(scrie, 'livreaza_comanda_cu_plata', { ...args, p_plata_id: crypto.randomUUID() })
  asteaptaRefuz(altaCheie, 'altă cheie pe comanda livrată', { details: 'COMANDA_DEJA_LIVRATA' })
  expect(Number((await vanzareaComenzii(comandaAvans)).vanzare!.suma_incasata_partial_lei)).toBe(50)
  noteaza(`4d. altă cheie pe comanda deja livrată → ${descrie(altaCheie)}`)
})

test('5. operatorul cu „Scrie”: redeschiderea cu bani notați e refuzată, fără bani merge', async () => {
  const cuBani = await rpc(scrie, 'reopen_comanda_atomic', { p_comanda_id: comandaPlatita, p_tenant_id: tenantId })
  asteaptaRefuz(cuBani, 'reopen comanda încasată (operator Scrie)', { details: 'REDESCHIDERE_DOAR_PROPRIETAR', code: '42501' })
  expect((await vanzareaComenzii(comandaPlatita)).comanda.status).toBe('livrata')
  noteaza(`5a. operator Scrie: redeschide comanda încasată → ${descrie(cuBani)}`)

  const faraBani = await rpc(scrie, 'reopen_comanda_atomic', { p_comanda_id: comandaNeincasataOperator, p_tenant_id: tenantId })
  asteaptaReusita(faraBani, 'reopen comanda neîncasată (operator Scrie)')
  const stare = await vanzareaComenzii(comandaNeincasataOperator)
  expect(stare.comanda.status).not.toBe('livrata')
  expect(stare.comanda.linked_vanzare_id).toBeNull()
  noteaza(`5b. operator Scrie: redeschide comanda livrată neîncasată, fără avans → ok (status „${stare.comanda.status}”)`)
})

test('6. operatorul doar cu „Citește”: toate refuzate', async () => {
  const comanda = await comandaInLivrare('6 citește')
  const vanzarePlatita = (await vanzareaComenzii(comandaPlatita)).vanzare!

  const livrare = await rpc(citeste, 'set_comanda_delivered', { p_comanda_id: comanda, p_delivered_qty: KG, p_status_plata: 'platit' })
  asteaptaRefuz(livrare, 'set_comanda_delivered (Citește)', { message: /forbidden_read_only/ })
  const cuPlata = await rpc(citeste, 'livreaza_comanda_cu_plata', {
    p_comanda_id: comanda,
    p_delivered_qty: KG,
    p_suma_primita_lei: 50,
    p_plata_id: crypto.randomUUID(),
  })
  asteaptaRefuz(cuPlata, 'livreaza_comanda_cu_plata (Citește)', { message: /forbidden_read_only/ })
  const redeschide = await rpc(citeste, 'reopen_comanda_atomic', { p_comanda_id: comandaPlatita, p_tenant_id: tenantId })
  asteaptaRefuz(redeschide, 'reopen (Citește)', { message: /forbidden_read_only/ })
  const incasare = await rpc(citeste, 'mark_comanda_incasata', { p_comanda_id: comandaNeincasataOperator })
  asteaptaRefuz(incasare, 'mark_comanda_incasata (Citește)', {})
  const plata = await rpc(citeste, 'adauga_plata_vanzare', {
    p_vanzare_id: vanzarePlatita.id,
    p_suma_lei: 10,
    p_data: aziRo(),
    p_plata_id: crypto.randomUUID(),
  })
  asteaptaRefuz(plata, 'adauga_plata_vanzare (Citește)', {})

  expect((await vanzareaComenzii(comanda)).comanda.status).toBe('in_livrare')
  noteaza(`6. operator Citește: set_comanda_delivered → ${descrie(livrare)}`)
  noteaza(`6. operator Citește: livreaza_comanda_cu_plata → ${descrie(cuPlata)}`)
  noteaza(`6. operator Citește: reopen_comanda_atomic → ${descrie(redeschide)}`)
  noteaza(`6. operator Citește: mark_comanda_incasata → ${descrie(incasare)}`)
  noteaza(`6. operator Citește: adauga_plata_vanzare → ${descrie(plata)}`)
})

test('7. livratorul: ruta fără token valid nu atinge comanda', async () => {
  const inainte = await vanzareaComenzii(comandaPlatita)
  const raspuns = await proprietarCtx.request.post('/api/livrator/deliver', {
    data: { order_id: comandaPlatita, token: crypto.randomUUID() },
  })
  expect(raspuns.status()).toBe(401)
  const dupa = await vanzareaComenzii(comandaPlatita)
  expect(dupa).toEqual(inainte)
  noteaza(`7. POST /api/livrator/deliver cu token inexistent → ${raspuns.status()}, comanda și vânzarea neschimbate`)
})

test('8. deliver_order_atomic nu mai e chemabilă de un utilizator', async () => {
  const comanda = await comandaInLivrare('8 deliver_order_atomic')
  const r = await rpc(scrie, 'deliver_order_atomic', {
    p_order_id: comanda,
    p_delivered_qty: KG,
    p_payment_status: 'Restanta',
    p_remaining_delivery_date: null,
  })
  asteaptaRefuz(r, 'deliver_order_atomic (operator Scrie)', { code: '42501', message: /permission denied/i })
  expect((await vanzareaComenzii(comanda)).comanda.status).toBe('in_livrare')
  noteaza(`8. operator Scrie: deliver_order_atomic → ${descrie(r)}`)
})

test('9. „Livrează și copiază” cu avans: operatorul cu „Scrie” reușește, o singură plată, fără încasare după', async () => {
  const id = await comandaInLivrare('9 livrează și copiază')
  const cheie = crypto.randomUUID()
  const args = {
    p_comanda_id: id,
    p_new_cantitate_kg: 3,
    p_new_data_livrare: aziRo(),
    p_status_plata: 'neplatit',
    p_suma_primita_lei: 50,
    p_plata_id: cheie,
  }
  const copiile = async () => {
    const { data, error } = await proprietar.from('comenzi').select('id, cantitate_kg, pret_per_kg, order_kind, status').eq('parent_comanda_id', id)
    expect(error).toBeNull()
    return data as { id: string; cantitate_kg: number; pret_per_kg: number; order_kind: string; status: string }[]
  }

  const faraDrept = await rpc(citeste, 'livreaza_si_copiaza_comanda', args)
  asteaptaRefuz(faraDrept, 'livreaza_si_copiaza_comanda (Citește)', { message: /forbidden_read_only/ })
  expect(await copiile()).toHaveLength(0)

  const prima = await rpc(scrie, 'livreaza_si_copiaza_comanda', args)
  asteaptaReusita(prima, 'livreaza_si_copiaza_comanda cu avans (operator Scrie)')
  const nouaId = (prima.data as { new_order: { id: string } }).new_order.id
  let stare = await vanzareaComenzii(id)
  expect(stare.comanda.status).toBe('livrata')
  expect(Number(stare.vanzare!.suma_incasata_partial_lei)).toBe(50)
  expect(stare.vanzare!.status_plata).not.toBe('platit')
  let copii = await copiile()
  expect(copii).toHaveLength(1)
  expect(copii[0]).toMatchObject({ id: nouaId, order_kind: 'manual', status: 'programata' })
  expect(Number(copii[0].cantitate_kg)).toBe(3)
  expect(Number(copii[0].pret_per_kg)).toBe(PRET)
  noteaza('9a. operator Scrie: livreaza_si_copiaza_comanda cu avans 50 din 120 lei → ok, rest 70, comanda nouă 3 kg „programata”')

  const aDoua = await rpc(scrie, 'livreaza_si_copiaza_comanda', args)
  asteaptaReusita(aDoua, 'reîncercarea cu aceeași cheie')
  expect((aDoua.data as { new_order: { id: string } }).new_order.id).toBe(nouaId)
  stare = await vanzareaComenzii(id)
  expect(Number(stare.vanzare!.suma_incasata_partial_lei)).toBe(50)
  expect(stare.vanzare!.plati_aplicate).toEqual([cheie])
  copii = await copiile()
  expect(copii).toHaveLength(1)
  noteaza('9b. aceeași cheie încă o dată → ok, aceeași comandă nouă, o singură plată, o singură copie')

  const altaCheie = await rpc(scrie, 'livreaza_si_copiaza_comanda', { ...args, p_plata_id: crypto.randomUUID() })
  asteaptaRefuz(altaCheie, 'altă cheie pe comanda livrată', {})
  expect(await copiile()).toHaveLength(1)
  noteaza(`9c. altă cheie → ${descrie(altaCheie)}`)

  const plata = await rpc(scrie, 'adauga_plata_vanzare', {
    p_vanzare_id: stare.vanzare!.id,
    p_suma_lei: 70,
    p_data: aziRo(),
    p_plata_id: crypto.randomUUID(),
  })
  asteaptaRefuz(plata, 'adauga_plata_vanzare după „Livrează și copiază” (operator Scrie)', { details: 'INCASARE_DOAR_PROPRIETAR', code: '42501' })
  const incasare = await rpc(scrie, 'mark_comanda_incasata', { p_comanda_id: id })
  asteaptaRefuz(incasare, 'mark_comanda_incasata după „Livrează și copiază” (operator Scrie)', { details: 'INCASARE_DOAR_PROPRIETAR', code: '42501' })
  expect(Number((await vanzareaComenzii(id)).vanzare!.suma_incasata_partial_lei)).toBe(50)
  noteaza(`9d. operator Scrie, după livrare: plata → ${descrie(plata)}; „Încasează” → ${descrie(incasare)}`)
})

test('10. livrările vechi ale magazinului nu se mai pot chema cu sesiunea unui utilizator', async () => {
  test.skip(process.env.MAGAZIN_INCHIS !== '1', 'Pornește doar cu MAGAZIN_INCHIS=1, după migrarea 20261213120000.')
  const inexistenta = crypto.randomUUID()
  for (const [cine, client] of [['operator Scrie', scrie], ['proprietar', proprietar]] as const) {
    const intreaga = await rpc(client, 'deliver_shop_order_atomic', { p_shop_order_id: inexistenta, p_payment_status: 'neplatit' })
    asteaptaRefuz(intreaga, `deliver_shop_order_atomic (${cine})`, { code: '42501', message: /permission denied/i })
    const partiala = await rpc(client, 'deliver_shop_order_atomic_partial', {
      p_shop_order_id: inexistenta,
      p_delivered_kg: 1,
      p_payment_status: 'neplatit',
      p_remaining_delivery_date: null,
    })
    asteaptaRefuz(partiala, `deliver_shop_order_atomic_partial (${cine})`, { code: '42501', message: /permission denied/i })
    noteaza(`10. ${cine}: deliver_shop_order_atomic → ${descrie(intreaga)}; …_partial → ${descrie(partiala)}`)
  }
})
