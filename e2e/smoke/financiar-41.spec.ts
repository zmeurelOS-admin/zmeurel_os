import { loadEnvConfig } from '@next/env'
import { devices, expect, test, type Browser, type BrowserContext, type Locator, type Page, type Request } from '@playwright/test'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import { esteEmailDemo } from '../../src/lib/auth/domenii-ascunse'
import { descrieIncalcari, masoaraDensitate } from './densitate'
import { ascultaErori, aziRo, iesiDinCont, pornesteDemoNou, sesiuneDinContext } from './demo'
import { cautaTextIesit, descrieProbleme } from './text-in-chenar'

/**
 * Promptul 41, §4: scenariile financiare rămase neverificate după promptul 40, pe baza reală, într-un singur demo nou.
 *
 *   1. cheltuiala recurentă: modificată (luna schimbată de mână rămâne, luna scoasă pleacă), ștearsă cu lunile
 *      neatinse (cea schimbată de mână rămâne, fără regulă) și ștearsă fără ele;
 *   2. „Ce tarif are X?” cu un culegător fără tarif, până la recoltarea salvată;
 *   3. manopera scade când se șterge o recoltare și se mută când recoltarea trece pe altă zi;
 *   4. Acasă și Vânzări → „Fără bani” arată aceleași kilograme, cu vânzarea fără comandă cu tot;
 *   5. densitatea (1280, 1440) și textul în chenar (și la 360) pe date reale: „Pune prețul”, „Cheltuială recurentă
 *      nouă”, „Ce tarif are X?”; la 360, unitatea („lei/kg”) stă la cel puțin 12 px de chenarul câmpului;
 *   6. „Ai primit banii?” Da / Nu din interfață (merge și cu, și fără migrarea `20261212130000_pune_pretul_plata.sql`);
 *   7. SĂRITE până la aplicarea migrării, pornesc cu `PUNE_PRETUL_PLATA=1`: prețul și plata într-o singură cerere,
 *      `p_primit` true / false / lipsă pe server, avansul neatins.
 *
 * Scrie doar în demo: aplicația e folosită ca de un om, iar ce nu se mai poate face din ea (o vânzare veche la 0 lei,
 * un culegător fără tarif) se inserează cu sesiunea demo-ului (cheia publică + tokenul din cookie), fără service role.
 * Capturi doar la cerere: `CAPTURI_41=<dosar>`.
 */

test.describe.configure({ mode: 'serial' })
test.use({ trace: 'off' })

/** Ferma lui Andrei: nu se atinge niciodată. */
const FERMA_PROTEJATA = '99485d6b-f186-49db-a379-bb9a12d34968'
const CU_MIGRARE = process.env.PUNE_PRETUL_PLATA === '1'
const DIR = process.env.CAPTURI_41 || null
const TELEFON = { width: 412, height: 839 }
const LATIMI = [
  [360, 800],
  [1280, 800],
  [1440, 900],
] as const

let ctx: BrowserContext
let page: Page
let db: SupabaseClient
let tenantId = ''
let erori: string[] = []
const nota = (mesaj: string) => console.log(`[financiar-41] ${mesaj}`)

async function citeste<T>(cerere: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await cerere
  expect(error, error?.message).toBeNull()
  return data as T
}
const ieri = () => {
  const [an, luna, zi] = aziRo().split('-').map(Number)
  return new Date(Date.UTC(an, luna - 1, zi - 1)).toISOString().slice(0, 10)
}
const literal = (valoare: string) => valoare.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

test.beforeAll(async ({ browser, baseURL }) => {
  test.setTimeout(180_000)
  loadEnvConfig(process.cwd(), false, { info: () => undefined, error: console.error })
  ctx = await browser.newContext({ baseURL, serviceWorkers: 'block' })
  page = await ctx.newPage()
  erori = ascultaErori(page)
  await pornesteDemoNou(page)
  const sesiune = await sesiuneDinContext(ctx)
  if (!sesiune || !esteEmailDemo(sesiune.email)) throw new Error('Nu e demo: opresc.')
  db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${sesiune.accessToken}` } },
  })
  const profil = await citeste<{ tenant_id: string }>(db.from('profiles').select('tenant_id').eq('id', sesiune.userId).single())
  tenantId = profil.tenant_id
  if (!tenantId || tenantId === FERMA_PROTEJATA) throw new Error('Ferma nu e demo-ul nou: opresc.')
  nota(`demo nou: ferma ${tenantId}`)
})

test.afterAll(async ({ baseURL }) => {
  if (page) await iesiDinCont(page, baseURL ?? 'http://localhost:3000').catch(() => undefined)
  await ctx?.close()
})

test.afterEach(() => {
  expect(erori.splice(0), 'erori de consolă').toEqual([])
})

async function taste(nume: string, cifre: string) {
  const grup = page.getByRole('group', { name: nume })
  for (const cifra of cifre) await grup.getByRole('button', { name: cifra, exact: true }).click()
}

// ─── 1. Cheltuieli recurente ───────────────────────────────────────────────────

type Luna = { id: string; data: string; suma_lei: number; regula_recurenta_id: string | null }
const lunile = (descriere: string) =>
  citeste<Luna[]>(
    db.from('cheltuieli_diverse').select('id,data,suma_lei,regula_recurenta_id').eq('tenant_id', tenantId).eq('descriere', descriere).order('data'),
  )
const regulile = (descriere: string) =>
  citeste<{ id: string }[]>(db.from('cheltuieli_recurente').select('id').eq('tenant_id', tenantId).eq('descriere', descriere))

async function creeazaRecurenta(descriere: string, lei: string) {
  await page.goto('/cheltuieli', { waitUntil: 'load' })
  await page.getByRole('button', { name: /Cheltuieli recurente/ }).first().click()
  await page.getByRole('button', { name: 'Cheltuială recurentă nouă' }).click()
  await page.getByRole('radio', { name: /Combustibil/ }).click()
  await page.getByRole('textbox', { name: 'Descriere', exact: true }).fill(descriere)
  await page.getByRole('button', { name: 'Mai departe' }).click()
  await page.getByLabel('Ianuarie (lei)').fill(lei)
  await page.getByRole('button', { name: 'La fel în lunile următoare' }).click()
  await page.getByRole('button', { name: 'Mai departe' }).click()
  await page.getByRole('button', { name: /^Salvează .* lei/ }).click()
  await expect(page.getByRole('heading', { name: 'Salvat' })).toBeVisible()
  await page.getByRole('button', { name: 'Gata' }).click()
  expect(await lunile(descriere)).toHaveLength(12)
}
async function deschideRegula(descriere: string): Promise<Locator> {
  await page.goto('/cheltuieli', { waitUntil: 'load' })
  await page.getByRole('button', { name: /Cheltuieli recurente/ }).first().click()
  const foaie = page.getByRole('dialog')
  await foaie.getByText(descriere).click()
  await expect(foaie.getByRole('button', { name: 'Modifică' })).toBeVisible()
  return foaie
}

const MOTORINA = 'Motorină proba 41'
const CHIRIE = 'Chirie proba 41'

test('1a. recurenta modificată: lunile neatinse se schimbă, cea schimbată de mână rămâne, cea scoasă pleacă', async () => {
  test.setTimeout(180_000)
  await page.setViewportSize(TELEFON)
  await creeazaRecurenta(MOTORINA, '700')

  // Luna de acum, schimbată de mână din lista cheltuielilor: 700 → 650.
  const lunaAcum = Number(aziRo().slice(5, 7))
  await page.goto('/cheltuieli', { waitUntil: 'load' })
  await page.getByRole('button', { name: new RegExp(`^${literal(MOTORINA)}, 700 lei`) }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Editează' }).click()
  const inapoi = page.getByRole('group', { name: 'Tastatură pentru sumă' }).getByRole('button', { name: 'Șterge ultima cifră' })
  for (let i = 0; i < 6; i += 1) await inapoi.click()
  await taste('Tastatură pentru sumă', '650')
  await page.getByRole('button', { name: 'Salvează modificările' }).click()
  await expect(page.getByRole('heading', { name: 'Modificat' })).toBeVisible()
  await page.getByRole('button', { name: 'Gata' }).click()

  // Regula: 800 în toate lunile, fără luna scoasă.
  const scoasa = lunaAcum === 2 ? { nr: 3, nume: 'Martie (lei)' } : { nr: 2, nume: 'Februarie (lei)' }
  const foaie = await deschideRegula(MOTORINA)
  await foaie.getByRole('button', { name: 'Modifică' }).click()
  await page.getByLabel('Ianuarie (lei)').fill('800')
  await page.getByRole('button', { name: 'La fel în lunile următoare' }).click()
  await page.getByLabel(scoasa.nume).fill('')
  await page.getByRole('button', { name: 'Mai departe' }).click()
  await expect(page.getByText('O lună modificată de mână rămâne cum e')).toBeVisible()
  await page.getByRole('button', { name: 'Salvează modificările' }).click()
  await expect(page.getByRole('heading', { name: 'Modificat' })).toBeVisible()
  await page.getByRole('button', { name: 'Gata' }).click()

  const luni = await lunile(MOTORINA)
  const suma = new Map(luni.map((luna) => [Number(luna.data.slice(5, 7)), Number(luna.suma_lei)]))
  expect(luni).toHaveLength(11)
  expect(suma.has(scoasa.nr)).toBe(false)
  expect(suma.get(lunaAcum)).toBe(650)
  for (const [luna, lei] of suma) if (luna !== lunaAcum) expect(lei, `luna ${luna}`).toBe(800)
  nota(`1a. după modificare: 10 luni la 800 lei, luna ${lunaAcum} rămâne 650, luna ${scoasa.nr} a plecat`)
})

test('1b. ștergerea cu lunile: pleacă cele neatinse, cea schimbată de mână rămâne cheltuială obișnuită', async () => {
  const foaie = await deschideRegula(MOTORINA)
  await foaie.getByRole('button', { name: 'Șterge', exact: true }).click()
  await expect(foaie.getByText(/Șterg și cele 10 luni generate.*O lună modificată de mână rămâne/)).toBeVisible()
  await foaie.getByRole('button', { name: 'Șterge regula și lunile' }).click()
  await expect(page.getByText('Cheltuială ștearsă')).toBeVisible()
  const luni = await lunile(MOTORINA)
  expect(await regulile(MOTORINA)).toEqual([])
  expect(luni.map((luna) => [Number(luna.suma_lei), luna.regula_recurenta_id])).toEqual([[650, null]])
  nota('1b. regula ștearsă cu 10 luni; rămâne cheltuiala de 650 lei, fără regulă')
})

test('1c. ștergerea doar a regulii: toate lunile rămân', async () => {
  await creeazaRecurenta(CHIRIE, '300')
  const foaie = await deschideRegula(CHIRIE)
  await foaie.getByRole('button', { name: 'Șterge', exact: true }).click()
  await foaie.getByRole('button', { name: 'Doar regula, lunile rămân' }).click()
  await expect(page.getByText('Cheltuială ștearsă')).toBeVisible()
  const luni = await lunile(CHIRIE)
  expect(await regulile(CHIRIE)).toEqual([])
  expect(luni).toHaveLength(12)
  expect(luni.every((luna) => luna.regula_recurenta_id === null && Number(luna.suma_lei) === 300)).toBe(true)
  nota('1c. doar regula ștearsă: cele 12 luni de 300 lei rămân')
})

// ─── 2. și 3. Recoltări: tariful și manopera ───────────────────────────────────

/** Suma rândului „Manoperă cules” al zilei (0 = niciun rând); cel mult unul. */
async function manopera(zi: string): Promise<number> {
  const randuri = await citeste<{ suma_lei: number }[]>(
    db.from('cheltuieli_diverse').select('suma_lei').eq('tenant_id', tenantId).eq('data', zi).eq('categorie', 'Manoperă cules'),
  )
  expect(randuri.length, `rânduri de manoperă în ${zi}`).toBeLessThanOrEqual(1)
  if (randuri.length) expect(Number(randuri[0].suma_lei), 'un rând de manoperă nu rămâne la 0').toBeGreaterThan(0)
  return Number(randuri[0]?.suma_lei ?? 0)
}
/** Munca zilei, adunată din recoltări. */
async function munca(zi: string): Promise<number> {
  const randuri = await citeste<{ valoare_munca_lei: number | null }[]>(
    db.from('recoltari').select('valoare_munca_lei').eq('tenant_id', tenantId).eq('data', zi),
  )
  return Math.round(randuri.reduce((suma, rand) => suma + Number(rand.valoare_munca_lei ?? 0), 0) * 100) / 100
}
async function alegeParcelaFaraPauza(foaie: Locator) {
  await foaie.getByRole('button', { name: /^Parcela: / }).click()
  await foaie.getByRole('radio').filter({ hasNotText: /Pauză/ }).first().click()
}

const CULEGATOR = 'Proba Fărătarif'

test('2. „Ce tarif are X?”: culegătorul fără tarif primește tariful înainte de kilograme', async () => {
  await page.setViewportSize(TELEFON)
  // Aplicația cere tariful la un culegător nou, deci cel „vechi”, fără tarif, se pune direct în demo.
  const culegator = await citeste<{ id: string }>(
    db
      .from('culegatori')
      .insert({ tenant_id: tenantId, id_culegator: `P41-${Date.now() % 1e6}`, nume_prenume: CULEGATOR, tarif_lei_kg: 0 })
      .select('id')
      .single(),
  )
  await page.goto('/recoltari', { waitUntil: 'load' })
  await page.getByRole('button', { name: 'Adaugă kg' }).first().click()
  const foaie = page.getByRole('dialog', { name: 'Adaugă kilograme' })
  await foaie.getByRole('radio', { name: /Proba.*fără tarif/ }).click()
  await expect(foaie.getByRole('heading', { name: 'Ce tarif are Proba?' })).toBeVisible()
  const tarif = foaie.getByLabel('Tarif (lei pe kilogram)')
  await tarif.fill('0')
  await expect(foaie.getByRole('button', { name: 'Salvează tariful' })).toBeDisabled()
  await tarif.fill('4,5')
  await foaie.getByRole('button', { name: 'Salvează tariful' }).click()
  await alegeParcelaFaraPauza(foaie)
  await taste('Tastatură numerică', '6')
  await foaie.getByRole('button', { name: 'Salvează', exact: true }).click()
  await expect(foaie.getByRole('heading', { name: 'Salvat' })).toBeVisible()

  const salvat = await citeste<{ tarif_lei_kg: number }>(db.from('culegatori').select('tarif_lei_kg').eq('id', culegator.id).single())
  const recoltari = await citeste<{ valoare_munca_lei: number }[]>(
    db.from('recoltari').select('valoare_munca_lei').eq('tenant_id', tenantId).eq('culegator_id', culegator.id),
  )
  expect(Number(salvat.tarif_lei_kg)).toBe(4.5)
  expect(recoltari.map((rand) => Number(rand.valoare_munca_lei))).toEqual([27])
  expect(await manopera(aziRo())).toBe(await munca(aziRo()))
  nota(`2. tarif 4,5 lei/kg pus din recoltare; 6 kg = 27 lei; manopera zilei ${await manopera(aziRo())} lei`)
})

test('3. manopera scade la ștergere și se mută odată cu recoltarea pe altă zi', async () => {
  await page.setViewportSize(TELEFON)
  await page.goto('/recoltari', { waitUntil: 'load' })
  await page.getByRole('button', { name: 'Adaugă kg' }).first().click()
  const adauga = page.getByRole('dialog', { name: 'Adaugă kilograme' })
  await adauga.getByRole('radio', { name: /Proba/ }).click()
  await alegeParcelaFaraPauza(adauga)
  await taste('Tastatură numerică', '4')
  await adauga.getByRole('button', { name: 'Salvează', exact: true }).click()
  await expect(adauga.getByRole('heading', { name: 'Salvat' })).toBeVisible()

  const cantarirea = async (kg: string) => {
    await page.goto('/recoltari', { waitUntil: 'load' })
    await page.getByRole('button', { name: new RegExp(`^${literal(CULEGATOR)}, .* Vezi cântăririle`) }).click()
    const rand = page.getByRole('dialog').getByRole('listitem').filter({ has: page.getByText(`${kg} kg`, { exact: true }) })
    await expect(rand).toHaveCount(1)
    return rand
  }
  const azi0 = await manopera(aziRo())
  const ieri0 = await manopera(ieri())
  expect(azi0).toBe(await munca(aziRo()))

  // Ștergerea: 4 kg × 4,5 = 18 lei mai puțin, după cele 5 secunde de „Anulează”.
  await (await cantarirea('4')).getByRole('button', { name: 'Șterge' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Șterge cântărirea' }).click()
  await expect.poll(() => manopera(aziRo()), { timeout: 30_000 }).toBe(azi0 - 18)
  expect(await munca(aziRo())).toBe(azi0 - 18)
  nota(`3. ștergere: manopera de azi ${azi0} → ${azi0 - 18} lei`)

  // Mutarea pe ieri: 6 kg × 4,5 = 27 lei pleacă de azi și apar ieri.
  await (await cantarirea('6')).getByRole('button', { name: 'Editează' }).click()
  const foaie = page.getByRole('dialog', { name: 'Editează recoltarea' })
  await foaie.getByRole('button', { name: /^Data: / }).click()
  await foaie.getByRole('button', { name: 'Ieri', exact: true }).or(foaie.getByRole('radio', { name: 'Ieri', exact: true })).click()
  await foaie.getByRole('button', { name: 'Salvează modificările' }).click()
  await expect(foaie.getByRole('heading', { name: 'Modificat' })).toBeVisible()
  expect(await manopera(aziRo())).toBe(azi0 - 18 - 27)
  expect(await manopera(ieri())).toBe(ieri0 + 27)
  expect(await manopera(aziRo())).toBe(await munca(aziRo()))
  expect(await manopera(ieri())).toBe(await munca(ieri()))
  nota(`3. mutare: azi ${azi0 - 18} → ${azi0 - 45} lei (0 = niciun rând); ieri ${ieri0} → ${ieri0 + 27} lei`)
})

// ─── 4. – 7. Vânzări fără preț ─────────────────────────────────────────────────

type Vanzare = {
  id: string
  pret_lei_kg: number
  status_plata: string
  data_incasare: string | null
  suma_incasata_partial_lei: number | null
  data_incasare_partiala: string | null
}
const CAMPURI = 'id,pret_lei_kg,status_plata,data_incasare,suma_incasata_partial_lei,data_incasare_partiala'
let numar = 0
/** O vânzare „veche” la 0 lei, fără comandă: din aplicație nu se mai poate face. */
function vanzareVeche(kg: number, camp: Record<string, unknown> = {}): Promise<Vanzare> {
  numar += 1
  return citeste<Vanzare>(
    db
      .from('vanzari')
      .insert({ tenant_id: tenantId, id_vanzare: `P41-${Date.now()}-${numar}`, data: aziRo(), cantitate_kg: kg, pret_lei_kg: 0, status_plata: 'neplatit', ...camp })
      .select(CAMPURI)
      .single(),
  )
}
const vanzarea = (id: string) => citeste<Vanzare>(db.from('vanzari').select(CAMPURI).eq('id', id).single())

test('4. Acasă și Vânzări → „Fără bani” numără la fel, cu vânzările fără comandă', async () => {
  await page.setViewportSize(TELEFON)
  await vanzareVeche(3)
  await vanzareVeche(1.5)
  await page.goto('/dashboard', { waitUntil: 'load' })
  await page.getByRole('button', { name: /^4,5 kg vândute fără preț/ }).click()
  await page.waitForURL(/\/vanzari\?fara-pret=1/)
  await expect(page.getByText(/Fără preț: 4,5 kg\./)).toBeVisible()
  nota('4. Acasă „4,5 kg vândute fără preț” = Vânzări „Fără preț: 4,5 kg” (două vânzări fără comandă)')
})

async function paginaLa(browser: Browser, latime: number, inaltime: number, baseURL: string | undefined) {
  const contextNou = await browser.newContext({
    ...(latime < 1024 ? devices['Pixel 7'] : {}),
    baseURL,
    viewport: { width: latime, height: inaltime },
    locale: 'ro-RO',
    timezoneId: 'Europe/Bucharest',
    storageState: await ctx.storageState(),
    serviceWorkers: 'block',
  })
  const p = await contextNou.newPage()
  p.setDefaultTimeout(20_000)
  return { contextNou, p }
}

/** Captura (la cerere), textul în chenar, unitatea din câmp și, pe desktop, densitatea. Întoarce câte unități a măsurat. */
async function masoara(p: Page, latime: number, nume: string, probleme: string[]): Promise<number> {
  const telefon = latime < 1024
  await p.waitForTimeout(400)
  if (DIR) await p.screenshot({ path: `${DIR}/${latime}-${nume.replace(/[^\p{L}\d]+/gu, '-')}.png` })
  const iesit = await cautaTextIesit(p)
  if (iesit.length) probleme.push(descrieProbleme(`${latime} · ${nume}`, iesit))
  const unitati = await p.locator('[data-unitate]').evaluateAll((elemente) =>
    elemente.map((element) => {
      const camp = element.parentElement!.querySelector('input')!
      const u = element.getBoundingClientRect()
      const c = camp.getBoundingClientRect()
      return { margine: c.right - u.right, loc: u.left - (c.right - parseFloat(getComputedStyle(camp).paddingRight)) }
    }),
  )
  for (const { margine, loc } of unitati) {
    if (margine < (telefon ? 12 : 8)) probleme.push(`${latime} · ${nume}: unitatea la ${margine} px de chenar`)
    if (loc < 0) probleme.push(`${latime} · ${nume}: unitatea se suprapune cu valoarea (${loc} px)`)
  }
  if (!telefon) {
    for (const zona of ['fereastra', 'pagina'] as const) {
      const dense = await masoaraDensitate(p, zona)
      if (dense.length) probleme.push(descrieIncalcari(`${latime} · ${nume}`, zona === 'fereastra' ? nume : null, dense))
    }
  }
  return unitati.length
}

for (const [latime, inaltime] of LATIMI) {
  test(`5. densitatea și textul la ${latime} px, pe date reale`, async ({ browser, baseURL }) => {
    test.setTimeout(240_000)
    const telefon = latime < 1024
    const probleme: string[] = []
    const { contextNou, p } = await paginaLa(browser, latime, inaltime, baseURL)

    await p.goto('/vanzari?fara-pret=1', { waitUntil: 'load' })
    if (telefon) await p.locator('main').getByRole('listitem').filter({ hasText: 'Fără preț' }).getByRole('button').first().click()
    else await p.getByText('Fără preț', { exact: true }).filter({ visible: true }).first().click()
    await p.getByRole('button', { name: 'Pune prețul', exact: true }).filter({ visible: true }).first().click()
    await expect(p.getByRole('radiogroup', { name: 'Ai primit banii?' })).toBeVisible()
    await p.getByLabel('Preț (lei pe kilogram)').fill('30')
    expect(await masoara(p, latime, 'Pune prețul', probleme), 'câmpul de preț are unitate').toBeGreaterThan(0)
    await p.getByRole('radio', { name: 'Nu', exact: true }).click()
    await masoara(p, latime, 'Pune prețul, răspuns ales', probleme)

    await p.goto('/cheltuieli', { waitUntil: 'load' })
    await p.getByRole('button', { name: telefon ? /Cheltuieli recurente/ : /^Recurente$/ }).filter({ visible: true }).first().click()
    await masoara(p, latime, 'Recurente', probleme)
    await p.getByRole('button', { name: 'Cheltuială recurentă nouă' }).click()
    await masoara(p, latime, 'Recurentă nouă, categoria', probleme)
    await p.getByRole('radio', { name: /Combustibil/ }).click()
    await p.getByRole('textbox', { name: 'Descriere', exact: true }).fill('Motorină pentru livrări și transportul culegătorilor')
    await masoara(p, latime, 'Recurentă nouă, descrierea', probleme)
    if (telefon) await p.getByRole('button', { name: 'Mai departe' }).click()
    await p.getByLabel('Ianuarie (lei)').fill('1250,50')
    await p.getByRole('button', { name: 'La fel în lunile următoare' }).click()
    await masoara(p, latime, 'Recurentă nouă, sumele', probleme)
    if (telefon) {
      await p.getByRole('button', { name: 'Mai departe' }).click()
      await masoara(p, latime, 'Recurentă nouă, rezumatul', probleme)
    }

    // „Ce tarif are X?”, cu un culegător fără tarif al acestei lățimi.
    await citeste(
      db.from('culegatori').insert({ tenant_id: tenantId, id_culegator: `P41-${latime}`, nume_prenume: `Latime${latime} Proba`, tarif_lei_kg: 0 }).select('id').single(),
    )
    await p.goto('/recoltari', { waitUntil: 'load' })
    await p.getByRole('button', { name: /Adaugă kg|Recoltare/ }).filter({ visible: true }).first().click()
    await p.getByRole('radio', { name: new RegExp(`Latime${latime}.*fără tarif`) }).click()
    await expect(p.getByLabel('Tarif (lei pe kilogram)')).toBeVisible()
    await masoara(p, latime, 'Ce tarif are', probleme)

    await contextNou.close()
    expect(probleme, probleme.join('\n')).toEqual([])
  })
}

/** „Pune prețul” din registru, pe telefon, pentru vânzarea de `kg` kilograme. */
async function punePretul(kg: string, pret: string, raspuns: 'Da' | 'Nu') {
  await page.setViewportSize(TELEFON)
  await page.goto('/vanzari?fara-pret=1', { waitUntil: 'load' })
  await page.locator('#vanzari-lista').getByRole('button').filter({ hasText: `${kg} kg ×` }).click()
  const foaie = page.getByRole('dialog')
  await foaie.getByRole('button', { name: 'Pune prețul' }).click()
  await foaie.getByLabel('Preț (lei pe kilogram)').fill(pret)
  const salveaza = foaie.getByRole('button', { name: /^Pune prețul · / })
  await expect(salveaza, 'fără răspuns la „Ai primit banii?” nu se salvează').toBeDisabled()
  await foaie.getByRole('radio', { name: raspuns, exact: true }).click()
  await salveaza.click()
  await expect(page.getByText(new RegExp(`Preț pus: ${pret} lei.* · ${raspuns === 'Da' ? 'încasat' : 'neîncasat'}$`))).toBeVisible()
}

test('6. „Ai primit banii?”: Nu trece vânzarea la neîncasate, Da o încasează azi', async () => {
  // „Încasată” la 0 lei, ca un consum propriu închis pe loc: „Nu” trebuie să-i scoată și ziua încasării.
  const nu = await vanzareVeche(7, { status_plata: 'platit', data_incasare: aziRo() })
  await punePretul('7', '30', 'Nu')
  const dupaNu = await vanzarea(nu.id)
  expect(Number(dupaNu.pret_lei_kg)).toBe(30)
  expect(['neplatit', 'restanta']).toContain(dupaNu.status_plata)
  expect(dupaNu.data_incasare).toBeNull()
  await page.goto('/vanzari?fila=neincasate', { waitUntil: 'load' })
  await expect(page.locator('#vanzari-lista').getByRole('button').filter({ hasText: /7 kg × 30 lei/ })).toContainText('Neîncasat')

  const da = await vanzareVeche(8)
  await punePretul('8', '30', 'Da')
  expect(await vanzarea(da.id)).toMatchObject({ status_plata: 'platit', data_incasare: aziRo() })
  nota(`6. din interfață: Nu → ${dupaNu.status_plata}, fără zi de încasare; Da → platit, ${aziRo()}`)
})

test.describe('7. cu migrarea 20261212130000_pune_pretul_plata.sql', () => {
  test.skip(!CU_MIGRARE, 'Cere migrarea 20261212130000_pune_pretul_plata.sql: pornește cu PUNE_PRETUL_PLATA=1 după aplicare.')

  test('7a. prețul și plata pleacă într-o singură cerere', async () => {
    const scrieri: string[] = []
    const asculta = (cerere: Request) => {
      if (['GET', 'HEAD', 'OPTIONS'].includes(cerere.method())) return
      if (/\/rest\/v1\/(rpc\/corecteaza_pret_vanzare|vanzari|comenzi)/.test(cerere.url())) {
        scrieri.push(`${cerere.method()} ${new URL(cerere.url()).pathname.split('/rest/v1/')[1]}`)
      }
    }
    const v = await vanzareVeche(9, { status_plata: 'platit', data_incasare: aziRo() })
    page.on('request', asculta)
    await punePretul('9', '30', 'Nu')
    page.off('request', asculta)
    expect(scrieri).toEqual(['POST rpc/corecteaza_pret_vanzare'])
    expect(await vanzarea(v.id)).toMatchObject({ status_plata: 'neplatit', data_incasare: null })
    nota('7a. o singură cerere: prețul și „neîncasat” împreună')
  })

  test('7b. serverul: p_primit true / false / lipsă; avansul rămâne neschimbat', async () => {
    const pune = (id: string, primit?: boolean) =>
      citeste(db.rpc('corecteaza_pret_vanzare', { p_vanzare_id: id, p_pret: 30, ...(primit === undefined ? {} : { p_primit: primit }) }))
    const avans = { suma_incasata_partial_lei: 50, data_incasare_partiala: ieri() }

    const lipsa = await vanzareVeche(5, { status_plata: 'platit', data_incasare: ieri() })
    await pune(lipsa.id)
    expect(await vanzarea(lipsa.id)).toMatchObject({ status_plata: 'platit', data_incasare: ieri() })

    const nu = await vanzareVeche(5, avans)
    await pune(nu.id, false)
    expect(await vanzarea(nu.id)).toMatchObject({ status_plata: 'neplatit', data_incasare: null, ...avans })

    const da = await vanzareVeche(5, avans)
    await pune(da.id, true)
    expect(await vanzarea(da.id)).toMatchObject({ status_plata: 'platit', data_incasare: aziRo(), ...avans })
    nota('7b. lipsă → neschimbat; false → neplatit; true → platit azi; avansul de 50 lei rămâne')
  })
})
