import { expect, test, type BrowserContext, type Page } from '@playwright/test'

import { aziRo, iesiDinCont, pornesteDemoNou } from './demo'
import { descrieIncalcari, masoaraDensitate } from './densitate'

/**
 * Promptul 45: factura din poză → Magazia și „Notează dintr-o frază”. Într-un demo nou.
 *
 * Modelul nu e chemat: rutele `/api/factura-din-poza` și `/api/propuneri` primesc răspunsuri simulate în browser. Restul
 * (potrivirea, verificarea, salvarea) e cel real și scrie doar în demo.
 */

test.describe.configure({ mode: 'serial' })

const FACTURA = {
  ok: true,
  factura: {
    fel: 'factura',
    furnizor: 'Agro Proba SRL',
    data: aziRo(),
    numar: 'AP 101',
    moneda: 'RON',
    randuri: [
      { denumire: 'Proba Smoke Alfa 1 L', cantitate: 2, unitate: 'buc', pret_unitar: 50, valoare_fara_tva: null, valoare_tva: null, valoare_cu_tva: 100, neclar: false },
      { denumire: 'Proba Smoke Beta 5 kg', cantitate: 1, unitate: 'buc', pret_unitar: 80, valoare_fara_tva: null, valoare_tva: null, valoare_cu_tva: 80, neclar: false },
      { denumire: 'Transport', cantitate: 1, unitate: 'buc', pret_unitar: 20, valoare_fara_tva: null, valoare_tva: null, valoare_cu_tva: 20, neclar: false },
    ],
    total_fara_tva: null,
    total_tva: null,
    total: 200,
  },
}

const cules = (persoana: string, kg: number) => ({
  fel: 'recoltare',
  text: `${persoana} a cules ${kg} kg la Delniwa`,
  data: null,
  persoana,
  parcele: ['Delniwa'],
  produse: [],
  cantitate: kg,
  unitate: 'kg',
  calitate: null,
  suma: null,
  suma_fel: null,
  plata: null,
  lucrare: null,
  nota: null,
  neclare: [],
})

const FRAZA = 'Vasile a cules 40 kg la Delniwa, Ion 32 kg și Marian 10 kg'
const PROPUNERI = { ok: true, taiate: false, propuneri: [cules('Vasile', 40), cules('Ion', 32), cules('Marian', 10)] }

/** O imagine de 1 × 1: poza nu ajunge la model, dar trece prin micșorarea din aplicație. */
const POZA = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpU3wAAAABJRU5ErkJggg==', 'base64')

async function simuleaza(page: Page) {
  await page.route('**/api/factura-din-poza', (route) => route.fulfill({ json: FACTURA }))
  await page.route('**/api/propuneri', (route) => route.fulfill({ json: PROPUNERI }))
}

/** Magazia → „Am cumpărat” → „Din poză” → poza → ecranul „Verifică”. */
async function deschideVerificarea(page: Page) {
  await page.goto('/tratamente/magazie', { waitUntil: 'load' })
  await page.getByRole('button', { name: 'Am cumpărat' }).first().click()
  await page.getByRole('button', { name: /Din poză/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Factura din poză' })
  await dialog.locator('input[type="file"]').nth(1).setInputFiles({ name: 'factura.png', mimeType: 'image/png', buffer: POZA })
  await expect(dialog.getByRole('list', { name: 'Rândurile documentului' })).toBeVisible()
  return dialog
}

let context: BrowserContext
let stare: Awaited<ReturnType<BrowserContext['storageState']>>

test.beforeAll(async ({ browser }) => {
  context = await browser.newContext()
  const page = await context.newPage()
  await pornesteDemoNou(page)
  stare = await context.storageState()
  await page.close()
})

test.afterAll(async ({ baseURL }) => {
  if (!context) return
  const page = await context.newPage()
  await iesiDinCont(page, baseURL ?? 'http://localhost:3000')
  await context.close()
})

test('poza facturii: 3 rânduri verificate, salvate, iar Magazia arată stocul', async () => {
  const page = await context.newPage()
  await simuleaza(page)
  const dialog = await deschideVerificarea(page)

  // Transportul e doar cheltuială; cele două produse sunt necunoscute și cer alegerea.
  await expect(dialog.getByRole('list', { name: 'Rândurile documentului' }).getByRole('listitem')).toHaveCount(3)
  await expect(dialog.getByRole('button', { name: '2 rânduri de completat' })).toBeDisabled()

  for (const nume of ['Proba Smoke Alfa', 'Proba Smoke Beta']) {
    await dialog.getByRole('button', { name: /Alege produsul/ }).first().click()
    await dialog.getByRole('button', { name: 'Produs nou' }).click()
    await expect(dialog.getByLabel('Numele produsului')).toHaveValue(new RegExp(nume))
    await dialog.getByRole('button', { name: 'Folosește produsul nou' }).click()
    await dialog.getByRole('button', { name: 'Gata', exact: true }).click()
  }

  await dialog.getByRole('button', { name: 'Salvează (2 produse)' }).click()
  await expect(dialog.getByText('2 produse în magazie')).toBeVisible()
  await dialog.getByRole('button', { name: 'Gata', exact: true }).click()

  await page.reload({ waitUntil: 'load' })
  await expect(page.getByText(/Proba Smoke Alfa/).first()).toBeVisible()
  await expect(page.getByText(/Proba Smoke Beta/).first()).toBeVisible()
  await expect(page.getByText(/\b2 l\b/).first()).toBeVisible()
  await page.close()
})

test('fraza: 3 recoltări, o singură dată la apăsare dublă, iar rândul picat se reîncearcă', async () => {
  const page = await context.newPage()
  await simuleaza(page)

  let salvari = 0
  await page.route('**/rest/v1/rpc/create_recoltare_idempotent*', async (route) => {
    salvari += 1
    // A doua salvare pică, ca la o rețea căzută.
    if (salvari === 2) return route.abort('internetdisconnected')
    return route.continue()
  })

  await page.goto('/propuneri', { waitUntil: 'load' })
  await page.getByLabel('Ce vrei să notezi?').fill(FRAZA)
  await page.getByRole('button', { name: 'Citește' }).click()

  const randuri = page.locator('[data-propunere="recoltare"]')
  await expect(randuri).toHaveCount(3)
  // Două parcele Delniwa: aplicația nu alege singură.
  await expect(page.getByRole('button', { name: 'Salvează toate (0)' })).toBeDisabled()
  await randuri.first().getByRole('button', { name: 'Delniwa Nord' }).click()
  await randuri.first().getByRole('button', { name: 'Pune Delniwa Nord la toate 3' }).click()

  await page.getByRole('button', { name: 'Salvează toate (3)' }).dblclick()
  await expect(randuri.nth(1).getByText('Nu s-a salvat', { exact: true })).toBeVisible()
  await expect(randuri.nth(0).getByText('Salvat', { exact: true })).toBeVisible()
  await expect(randuri.nth(2).getByText('Salvat', { exact: true })).toBeVisible()
  expect(salvari).toBe(3)

  await randuri.nth(1).getByRole('button', { name: 'Încearcă din nou' }).click()
  await expect(page.getByText('Am salvat 3 înregistrări.')).toBeVisible()
  expect(salvari).toBe(4)

  // La reîncărcare lista rămâne, cu tot salvat: nimic de salvat a doua oară.
  await page.reload({ waitUntil: 'load' })
  await expect(page.getByText('Am salvat 3 înregistrări.')).toBeVisible()
  await page.close()
})

test('pe desktop, verificarea facturii și lista din frază au densitate de desktop', async ({ browser }) => {
  stare = await context.storageState()
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ro-RO', timezoneId: 'Europe/Bucharest', storageState: stare, serviceWorkers: 'block' })
  const page = await desktop.newPage()
  await simuleaza(page)

  await page.goto('/propuneri', { waitUntil: 'load' })
  await expect(page.getByLabel('Ce vrei să notezi?')).toBeVisible()
  const goala = await masoaraDensitate(page, 'pagina')
  expect.soft(goala, descrieIncalcari('/propuneri', null, goala)).toEqual([])
  await page.getByLabel('Ce vrei să notezi?').fill(FRAZA)
  await page.getByRole('button', { name: 'Citește' }).click()
  await expect(page.locator('[data-propunere="recoltare"]')).toHaveCount(3)
  const lista = await masoaraDensitate(page, 'pagina')
  expect.soft(lista, descrieIncalcari('/propuneri (lista)', null, lista)).toEqual([])

  const dialog = await deschideVerificarea(page)
  const verificare = await masoaraDensitate(page, 'fereastra')
  expect.soft(verificare, descrieIncalcari('/tratamente/magazie', 'Factura din poză', verificare)).toEqual([])
  // Produsele există deja în Magazie (salvate mai sus), deci rândul se deschide după numele lor.
  await dialog.getByRole('button', { name: /Proba Smoke Alfa/ }).first().click()
  await expect(dialog.getByRole('heading', { name: 'Verifică rândul' })).toBeVisible()
  const rand = await masoaraDensitate(page, 'fereastra')
  expect.soft(rand, descrieIncalcari('/tratamente/magazie', 'Factura din poză › rândul', rand)).toEqual([])
  await desktop.close()
})
