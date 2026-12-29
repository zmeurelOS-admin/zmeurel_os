import { mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { loadEnvConfig } from '@next/env'
import { devices, expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { read, utils } from 'xlsx'

import { esteEmailDemo } from '../../src/lib/auth/domenii-ascunse'
import { ascultaErori, aziRo, iesiDinCont, pornesteDemoNou, sesiuneDinContext } from './demo'
import { descrieIncalcari, masoaraDensitate } from './densitate'
import { operatorNou, type Ferma } from './rls-ajutoare'
import { simuleazaRegistru } from './simulare-registru'
import { cautaTextIesit, descrieProbleme } from './text-in-chenar'

/**
 * Promptul 43: Registrul de încasări și plăți, pe un singur demo nou.
 *
 *   1. o vânzare încasată în două luni (o parte cu data din luna trecută, restul azi) intră în registru la zilele ei.
 *      Restul notat tot ca parte („A dat o parte” / panoul de desktop) își păstrează zilele doar după migrare:
 *      `adauga_plata_vanzare` ține o singură zi; varianta asta e în pasul 5;
 *   2. cheltuiala nouă apare în registru, iar „Deschide în Cheltuieli” duce la ea;
 *   3. PDF-ul (documentul din fereastra de tipărire, tipărit și numărat) și Excelul descărcat și citit;
 *   4. ecranele de după migrare, cu răspunsuri simulate în browser (nicio scriere): metoda și documentul pleacă în
 *      cerere, densitatea și textul în chenar;
 *   5. SĂRITE până la aplicarea migrării `20261214100000`, pornesc cu `REGISTRU_MIGRAT=1`: metoda și documentul scrise
 *      în bază, „Încasează” la material săditor, livrarea fără antet sau cu antet greșit, documentul notat din registru,
 *      operatorul fără jurnal.
 *
 * Scrie doar în demo, cu sesiunea lui (fără service role). Capturi doar la cerere: `CAPTURI_43=<dosar>`.
 */

test.describe.configure({ mode: 'serial' })
test.use({ trace: 'off' })

/** Ferma lui Andrei: nu se atinge niciodată. */
const FERMA_PROTEJATA = '99485d6b-f186-49db-a379-bb9a12d34968'
const CU_MIGRARE = process.env.REGISTRU_MIGRAT === '1'
const DIR = process.env.CAPTURI_43 || null
const TELEFON = { width: 360, height: 800 }
const DESKTOP = { width: 1440, height: 900 }

let ctx: BrowserContext
let page: Page
let db: SupabaseClient
let ferma: Ferma
let erori: string[] = []
const nota = (mesaj: string) => console.log(`[registru-43] ${mesaj}`)

const AZI = aziRo()
const AN = AZI.slice(0, 4)
/** Ziua 15 a lunii trecute (în ianuarie: decembrie, anul trecut). */
const LUNA_TRECUTA = (() => {
  const [an, luna] = AZI.split('-').map(Number)
  return new Date(Date.UTC(an, luna - 2, 15)).toISOString().slice(0, 10)
})()

async function citeste<T>(cerere: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await cerere
  expect(error, error?.message).toBeNull()
  return data as T
}

async function captura(p: Page, nume: string) {
  if (!DIR) return
  mkdirSync(DIR, { recursive: true })
  await p.waitForTimeout(400)
  await p.screenshot({ path: path.join(DIR, `${nume}.png`) })
}

test.beforeAll(async ({ browser, baseURL }) => {
  test.setTimeout(180_000)
  loadEnvConfig(process.cwd(), false, { info: () => undefined, error: console.error })
  ctx = await browser.newContext({ baseURL, serviceWorkers: 'block', acceptDownloads: true })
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
  if (!profil.tenant_id || profil.tenant_id === FERMA_PROTEJATA) throw new Error('Ferma nu e demo-ul nou: opresc.')
  ferma = { client: db, userId: sesiune.userId, tenantId: profil.tenant_id, ctx }
  nota(`demo nou: ferma ${ferma.tenantId}`)
})

test.afterAll(async ({ baseURL }) => {
  if (page) await iesiDinCont(page, baseURL ?? 'http://localhost:3000').catch(() => undefined)
  await ctx?.close()
})

test.afterEach(() => {
  expect(erori.splice(0), 'erori de consolă').toEqual([])
})

async function deschideRegistrul(p: Page, parametri: string) {
  await p.goto(`/rapoarte/registru?${parametri}`, { waitUntil: 'load' })
  await expect(p.getByText('Registrul e întocmit din ce ai notat în caiet.', { exact: false }).first()).toBeVisible()
}

const CLIENT = 'Proba Registru'
let vanzareId = ''

test('1. încasarea parțială în două luni: fiecare sumă la ziua ei', async () => {
  // O vânzare de luna trecută, neîncasată: 10 kg × 30 lei (aplicația nu mai scrie vânzări cu data în urmă).
  const client = await citeste<{ id: string }>(
    db.from('clienti').insert({ tenant_id: ferma.tenantId, id_client: `P43-${Date.now() % 1e6}`, nume_client: CLIENT }).select('id').single(),
  )
  const vanzare = await citeste<{ id: string }>(
    db
      .from('vanzari')
      .insert({ tenant_id: ferma.tenantId, id_vanzare: `P43-${Date.now()}`, data: LUNA_TRECUTA, client_id: client.id, cantitate_kg: 10, pret_lei_kg: 30, status_plata: 'neplatit' })
      .select('id')
      .single(),
  )
  vanzareId = vanzare.id
  await page.setViewportSize(DESKTOP)
  await page.goto(`/vanzari?deschide=${vanzareId}`, { waitUntil: 'load' })
  await page.waitForURL((url) => url.searchParams.get('id') === vanzareId && !url.searchParams.has('deschide'))

  // „Încasează” pe desktop: 100 lei, cu data din luna trecută. Cât restul nu a venit, doar partea e în registru.
  await page.getByRole('button', { name: 'Încasează', exact: true }).first().click()
  await page.getByLabel('Suma încasată').fill('100')
  await page.getByLabel('Data', { exact: true }).fill(LUNA_TRECUTA)
  await page.locator('form').getByRole('button', { name: 'Încasează', exact: true }).click()
  await expect(page.getByText('A dat 100 lei · rest 200 lei').last()).toBeVisible()

  // Restul, azi, de pe telefon: „Marchează încasat azi”.
  await page.setViewportSize(TELEFON)
  await page.goto(`/vanzari?deschide=${vanzareId}`, { waitUntil: 'load' })
  await page.getByRole('button', { name: 'Marchează încasat azi' }).click()
  await expect(page.getByText('Încasat: 300 lei').last()).toBeVisible()
  await page.setViewportSize(DESKTOP)

  for (const [luna, suma] of [
    [LUNA_TRECUTA.slice(0, 7), '100,00'],
    [AZI.slice(0, 7), '200,00'],
  ]) {
    await deschideRegistrul(page, `luna=${luna}`)
    const rand = page.getByRole('row').filter({ hasText: CLIENT })
    await expect(rand).toHaveCount(1)
    await expect(rand).toContainText(suma)
  }
  nota(`1. 300 lei încasați în două părți: 100 în ${LUNA_TRECUTA}, 200 în ${AZI}`)
})

const FURNIZOR = 'Agro Proba 43'

test('2. cheltuiala nouă e în registru și se deschide din el', async () => {
  await page.setViewportSize(TELEFON)
  await page.goto('/cheltuieli', { waitUntil: 'load' })
  await page.getByRole('button', { name: 'Adaugă cheltuială' }).click()
  await page.getByRole('radio', { name: 'Curent' }).click()
  const tastatura = page.getByRole('group', { name: 'Tastatură pentru sumă' })
  for (const cifra of '123') await tastatura.getByRole('button', { name: cifra, exact: true }).click()
  await page.getByRole('button', { name: /Adaugă furnizorul/ }).click()
  // Eticheta exactă: la peste 5 cheltuieli în lună, și căutarea din spatele foii conține „furnizor”.
  await page.getByLabel('Furnizor (opțional)').fill(FURNIZOR)
  await page.getByRole('button', { name: /^Gata$/ }).click()
  if (CU_MIGRARE) {
    await page.getByRole('button', { name: /plătit și documentul/ }).click()
    await page.getByRole('radio', { name: 'Card / transfer' }).click()
    await page.getByRole('radio', { name: 'Factură' }).click()
    await page.getByLabel('Numărul').fill('4312')
    await page.getByRole('button', { name: 'Gata' }).click()
  }
  await page.getByRole('button', { name: /^Salvează 123/ }).click()
  await expect(page.getByRole('heading', { name: 'Salvat' })).toBeVisible()

  await deschideRegistrul(page, `luna=${AZI.slice(0, 7)}`)
  const rand = page.getByRole('button', { name: new RegExp(FURNIZOR) })
  await expect(rand).toContainText('123 lei')
  if (CU_MIGRARE) await expect(rand).toContainText('Factură nr. 4312')
  await captura(page, 'telefon-360-luna')
  await rand.click()
  await captura(page, 'telefon-360-rand')
  await page.getByRole('link', { name: /Deschide în Cheltuieli/ }).click()
  await page.waitForURL((url) => url.pathname === '/cheltuieli' && !url.searchParams.has('deschide'))
  await expect(page.getByRole('dialog')).toContainText('123')
  nota(`2. cheltuiala de 123 lei e în registru${CU_MIGRARE ? ', cu Factură nr. 4312, prin bancă' : ''} și se deschide din el`)
})

/** Câte pagini are un PDF făcut de Chromium. */
const pagini = (pdf: Buffer) => (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length

test('3. PDF-ul și Excelul anului', async ({ browser }) => {
  await page.setViewportSize(DESKTOP)
  await deschideRegistrul(page, `an=${AN}`)
  await captura(page, 'desktop-1440-an')

  const [fereastra] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: 'PDF', exact: true }).click()])
  await expect(fereastra.locator('body')).toContainText(FURNIZOR)
  const html = await fereastra.content()
  expect(await fereastra.title()).toBe(`registru-incasari-plati-${AN}`)
  const foi = Number(/Pagina 1 din (\d+)/.exec(await fereastra.locator('body').innerText())?.[1])
  await fereastra.close()

  const contextPdf = await browser.newContext()
  const paginaPdf = await contextPdf.newPage()
  await paginaPdf.setContent(html)
  const pdf = await paginaPdf.pdf({ preferCSSPageSize: true, printBackground: true, ...(DIR ? { path: path.join(DIR, `registru-incasari-plati-${AN}.pdf`) } : {}) })
  await contextPdf.close()
  expect(foi).toBeGreaterThan(0)
  expect(pagini(pdf), 'paginile tipărite = „Pagina X din Y”').toBe(foi)
  expect(html).toContain('14-1-1/b')

  const [descarcare] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Excel' }).click()])
  expect(descarcare.suggestedFilename()).toBe(`registru-incasari-plati-${AN}.xlsx`)
  const carte = read(readFileSync(await descarcare.path()))
  const randuri = utils.sheet_to_json<unknown[]>(carte.Sheets[carte.SheetNames[0]], { header: 1 })
  const cheltuiala = randuri.find((rand) => rand.some((celula) => String(celula).includes(FURNIZOR)))
  expect(cheltuiala, 'cheltuiala în Excel').toBeDefined()
  expect(cheltuiala).toContain(123)
  nota(`3. PDF: ${foi} pagini; Excel: ${randuri.length} rânduri, suma ca număr`)
})

async function paginaSimulata(browser: Browser, latime: number, inaltime: number, baseURL: string | undefined) {
  const context = await browser.newContext({
    ...(latime < 1024 ? devices['Pixel 7'] : {}),
    baseURL,
    viewport: { width: latime, height: inaltime },
    locale: 'ro-RO',
    timezoneId: 'Europe/Bucharest',
    storageState: await ctx.storageState(),
    serviceWorkers: 'block',
  })
  const scrieri = await simuleazaRegistru(context)
  return { context, scrieri, p: await context.newPage() }
}

test('4. după migrare (simulat): metoda și documentul pleacă în cerere, ecranele sunt în regulă', async ({ browser, baseURL }) => {
  test.skip(CU_MIGRARE, 'Migrarea e aplicată: pașii 2 și 5 verifică în bază')
  test.setTimeout(240_000)
  for (const [latime, inaltime] of [
    [360, 800],
    [1280, 800],
    [1440, 900],
  ] as const) {
    const { context, scrieri, p } = await paginaSimulata(browser, latime, inaltime, baseURL)
    const masoara = async (ce: string, zona: 'pagina' | 'fereastra') => {
      await p.waitForTimeout(500)
      const iesit = await cautaTextIesit(p)
      expect.soft(iesit, descrieProbleme(`${latime} ${ce}`, iesit)).toEqual([])
      if (latime >= 1024) {
        const incalcari = await masoaraDensitate(p, zona)
        expect.soft(incalcari, descrieIncalcari(`${latime} ${ce}`, null, incalcari)).toEqual([])
      }
      await captura(p, `${latime}-migrat-${ce}`)
    }
    for (const perioada of [`luna=${AZI.slice(0, 7)}`, `an=${AN}`]) {
      await deschideRegistrul(p, perioada)
      await masoara(perioada.startsWith('an') ? 'an' : 'luna', 'pagina')
    }

    // Foaia rândului și foaia antetului.
    await deschideRegistrul(p, `luna=${AZI.slice(0, 7)}`)
    await p.locator(latime >= 1024 ? 'tbody tr' : 'button').filter({ hasText: FURNIZOR }).first().click()
    const foaie = p.getByRole('dialog')
    await foaie.getByRole('radio', { name: 'Cash' }).click()
    await foaie.getByRole('radio', { name: 'Chitanță' }).click()
    await foaie.getByLabel('Numărul').fill('55')
    await masoara('foaia-randului', 'fereastra')
    await foaie.getByRole('button', { name: 'Salvează' }).click()
    await expect.poll(() => scrieri.find((scriere) => scriere.cale === 'cheltuieli_diverse')?.corp).toMatchObject({ metoda_plata: 'cash', document_tip: 'chitanta', document_nr: '55' })
    await p.keyboard.press('Escape')
    await p.getByRole('button', { name: /^Antetul/ }).click()
    await masoara('antetul', 'fereastra')
    await p.keyboard.press('Escape')

    // „Marchează încasat” / „Încasează”: metoda pleacă în antet. Vânzarea de la pasul 1, întâi neîncasată în demo.
    await citeste(db.from('vanzari').update({ status_plata: 'neplatit', data_incasare: null, suma_incasata_partial_lei: 0, data_incasare_partiala: null }).eq('id', vanzareId).eq('tenant_id', ferma.tenantId).select('id'))
    await p.goto(`/vanzari?deschide=${vanzareId}`, { waitUntil: 'load' })
    if (latime >= 1024) await p.getByRole('button', { name: 'Încasează', exact: true }).first().click()
    await p.getByRole('button', { name: /plătit și documentul|Plata și documentul/ }).click()
    await p.getByRole('radio', { name: 'Card / transfer' }).click()
    await masoara('incaseaza', latime >= 1024 ? 'pagina' : 'fereastra')
    await p.getByRole('button', { name: latime >= 1024 ? 'Încasează tot' : 'Marchează încasat azi' }).click()
    await expect.poll(() => scrieri.find((scriere) => scriere.cale === 'vanzari')?.metoda).toBe('transfer')
    await context.close()
  }
  nota('4. simulat la 360, 1280, 1440: metoda și documentul pleacă în cerere; densitate și text în regulă')
})

test.describe('5. cu migrarea aplicată', () => {
  test.skip(!CU_MIGRARE, 'Cere migrarea 20261214100000_registru_incasari_plati.sql aplicată și REGISTRU_MIGRAT=1')

  const jurnal = (tabel: 'vanzari_incasari' | 'vanzari_butasi_plati', coloana: string, id: string) =>
    citeste<{ suma_lei: number; data: string; metoda: string | null }[]>(db.from(tabel).select('suma_lei,data,metoda').eq(coloana, id).order('data').order('created_at'))

  async function comandaInLivrare(kg: number): Promise<string> {
    const comanda = await citeste<{ id: string }>(
      db.from('comenzi').insert({ tenant_id: ferma.tenantId, client_nume_manual: CLIENT, cantitate_kg: kg, pret_per_kg: 10, total: kg * 10, data_comanda: AZI, data_livrare: AZI, status: 'in_livrare' }).select('id').single(),
    )
    return comanda.id
  }

  test('jurnalul vânzării are cele două încasări, la zilele lor', async () => {
    const randuri = await jurnal('vanzari_incasari', 'vanzare_id', vanzareId)
    expect(randuri.map((rand) => [rand.data, Number(rand.suma_lei)])).toEqual([
      [LUNA_TRECUTA, 100],
      [AZI, 200],
    ])
  })

  test('două părți prin „A dat o parte” rămân două rânduri, fiecare la ziua ei', async () => {
    const id = (
      await citeste<{ id: string }>(
        db
          .from('vanzari')
          .insert({ tenant_id: ferma.tenantId, id_vanzare: `P43-${Date.now()}`, data: LUNA_TRECUTA, cantitate_kg: 10, pret_lei_kg: 30, status_plata: 'neplatit' })
          .select('id')
          .single(),
      )
    ).id
    for (const [suma, data] of [
      [100, LUNA_TRECUTA],
      [200, AZI],
    ] as const) {
      await citeste(db.rpc('adauga_plata_vanzare', { p_vanzare_id: id, p_suma_lei: suma, p_data: data, p_plata_id: crypto.randomUUID() }))
    }
    expect((await jurnal('vanzari_incasari', 'vanzare_id', id)).map((rand) => [rand.data, Number(rand.suma_lei)])).toEqual([
      [LUNA_TRECUTA, 100],
      [AZI, 200],
    ])
  })

  test('livrarea fără antet sau cu antet greșit merge, cu metoda goală; cu antet bun, metoda se scrie', async () => {
    for (const [antet, asteptat] of [
      [null, null],
      ['bitcoin', null],
      ['transfer', 'transfer'],
    ] as const) {
      const id = await comandaInLivrare(1)
      const cerere = db.rpc('set_comanda_delivered', { p_comanda_id: id, p_delivered_qty: 1, p_status_plata: 'platit' })
      const livrare = await citeste<{ vanzare: { id: string } }>(antet ? cerere.setHeader('x-caiet-metoda', antet) : cerere)
      expect((await jurnal('vanzari_incasari', 'vanzare_id', livrare.vanzare.id)).map((rand) => [Number(rand.suma_lei), rand.metoda])).toEqual([[10, asteptat]])
    }
  })

  let comandaButasiId = ''

  test('„Încasează” la material săditor: avansul rămâne la ziua lui, plata nouă are metoda', async () => {
    const comanda = await citeste<{ id: string }>(
      db
        .from('vanzari_butasi')
        .insert({ tenant_id: ferma.tenantId, id_vanzare_butasi: '', client_nume_manual: CLIENT, data: LUNA_TRECUTA, data_comanda: LUNA_TRECUTA, status: 'noua', total_lei: 500, avans_suma: 200, avans_data: LUNA_TRECUTA, soi_butasi: 'Maravilla', cantitate_butasi: 50, pret_unitar_lei: 10 })
        .select('id')
        .single(),
    )
    comandaButasiId = comanda.id
    await page.setViewportSize(DESKTOP)
    await page.goto(`/vanzari-butasi?sezon=toate&id=${comanda.id}`, { waitUntil: 'load' })
    await page.getByRole('button', { name: 'Încasează', exact: true }).first().click()
    const foaie = page.getByRole('dialog')
    await foaie.getByRole('button', { name: /Plata și documentul|plătit și documentul/ }).click()
    // Pornește de la ultima metodă folosită (cheltuiala din pasul 2); a doua apăsare pe ea ar scoate-o.
    await expect(foaie.getByRole('radio', { name: 'Card / transfer' })).toBeChecked()
    await foaie.getByRole('radio', { name: 'Cash' }).click()
    await foaie.getByRole('button', { name: 'Încasează tot' }).click()
    await expect(page.getByText('Încasat tot: 500 lei')).toBeVisible()
    expect((await jurnal('vanzari_butasi_plati', 'comanda_id', comanda.id)).map((rand) => [rand.data, Number(rand.suma_lei), rand.metoda])).toEqual([
      [LUNA_TRECUTA, 200, null],
      [AZI, 300, 'cash'],
    ])
  })

  test('documentul notat din registru se scrie pe rândul lui, la vânzare și la material săditor', async () => {
    type Nota = { suma_lei: number; data: string; metoda: string | null; document_tip: string | null; document_nr: string | null }
    const note = async (tabel: 'vanzari_incasari' | 'vanzari_butasi_plati', coloana: string, id: string) =>
      (await citeste<Nota[]>(db.from(tabel).select('suma_lei,data,metoda,document_tip,document_nr').eq(coloana, id).order('data').order('created_at'))).map((rand) => [
        rand.data,
        Number(rand.suma_lei),
        rand.metoda,
        rand.document_tip,
        rand.document_nr,
      ])

    await page.setViewportSize(DESKTOP)
    for (const [suma, document, numar] of [
      ['200,00', 'Chitanță', '77'],
      ['300,00', 'Factură', '4400'],
    ] as const) {
      await deschideRegistrul(page, `luna=${AZI.slice(0, 7)}`)
      const rand = page.getByRole('row').filter({ hasText: CLIENT }).filter({ hasText: suma })
      await expect(rand).toHaveCount(1)
      await rand.click()
      const foaie = page.getByRole('dialog')
      await foaie.getByRole('radio', { name: 'Card / transfer' }).click()
      await foaie.getByRole('radio', { name: document }).click()
      await foaie.getByLabel('Numărul').fill(numar)
      await foaie.getByRole('button', { name: 'Salvează' }).click()
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(rand).toContainText(`${document} nr. ${numar}`)
    }
    // Doar rândul atins se schimbă; suma și ziua rămân, iar încasarea din luna trecută nu primește documentul.
    expect(await note('vanzari_incasari', 'vanzare_id', vanzareId)).toEqual([
      [LUNA_TRECUTA, 100, null, null, null],
      [AZI, 200, 'transfer', 'chitanta', '77'],
    ])
    expect(await note('vanzari_butasi_plati', 'comanda_id', comandaButasiId)).toEqual([
      [LUNA_TRECUTA, 200, null, null, null],
      [AZI, 300, 'transfer', 'factura', '4400'],
    ])
  })

  test('operatorul nu citește jurnalul și nu notează documentul', async ({ browser, baseURL }) => {
    const operator = await operatorNou(browser, baseURL!, ferma)
    const citire = await operator.client.from('vanzari_incasari').select('id')
    expect(citire.error).toBeNull()
    expect(citire.data).toEqual([])
    const { error } = await operator.client.rpc('noteaza_incasare', { p_sursa: 'vanzare', p_sursa_id: vanzareId, p_rand_id: null, p_data: AZI, p_metoda: 'cash', p_document_tip: null, p_document_nr: null })
    expect(error?.code).toBe('42501')
  })
})
