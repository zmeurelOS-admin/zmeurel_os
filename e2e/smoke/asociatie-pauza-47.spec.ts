import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'

import { iesiDinCont, pornesteDemoNou } from './demo'

/**
 * Promptul 47: Asociația pe pauză, pe build-ul cu comutatorul oprit (implicit). Într-un demo nou, fără scrieri:
 *   - telefon (360) și desktop (1440 × 900): meniul, „Mai mult”, Setări, Actele fermei și „Ce primești” fără Asociație;
 *   - paginile ei răspund cu codul 404 (nu doar cu textul), API-ul ei la fel, cu și fără cont;
 *   - `/comanda` și `/magazin` merg ca înainte.
 * Demo-ul nu e membru al asociației: meniul unui administrator e verificat în testele unitare.
 */

const FARA_ASOCIATIE = /asociați|asociație|asociatie|Bucovina/i

const PAGINI_OPRITE_CONT = ['/asociatie', '/asociatie/comenzi', '/asociatie/livrari', '/asociatie/oferte', '/asociatie/produse', '/asociatie/producatori', '/asociatie/membri', '/asociatie/setari']
const PAGINI_OPRITE_PUBLICE = [
  '/magazin/asociatie',
  '/magazin/asociatie/produse',
  '/magazin/asociatie/producatori',
  '/magazin/asociatie/producatori/00000000-0000-4000-8000-000000000000',
  '/magazin/asociatie/despre',
  '/magazin/asociatie/termeni',
  '/magazin/asociatie/confidentialitate',
  '/magazin/asociatie/cookies',
]
const API_OPRITE = ['/api/association/settings', '/api/association/offers', '/api/association/members', '/api/association/deliveries']

test.describe.configure({ mode: 'serial' })

let context: BrowserContext
let page: Page

test.beforeAll(async ({ browser }: { browser: Browser }) => {
  context = await browser.newContext({ viewport: { width: 360, height: 740 }, locale: 'ro-RO', timezoneId: 'Europe/Bucharest' })
  page = await context.newPage()
  await pornesteDemoNou(page)
})

test.afterAll(async ({ baseURL }) => {
  if (page) await iesiDinCont(page, baseURL ?? 'http://localhost:3000')
  await context?.close()
})

async function faraAsociatie(cale: string) {
  await page.goto(cale, { waitUntil: 'load' })
  await expect(page.locator('h1').first()).toBeVisible()
  await page.waitForLoadState('networkidle').catch(() => undefined)
  await expect(page.locator('body'), `${cale} pomenește Asociația`).not.toContainText(FARA_ASOCIATIE)
  await expect(page.locator('a[href*="asociatie"]'), `${cale} are un link spre Asociație`).toHaveCount(0)
}

test('telefon: Acasă, Mai mult, Setări și Actele fermei fără Asociație', async () => {
  for (const cale of ['/dashboard', '/mai-mult', '/mai-mult?spatiu=asociatie', '/settings', '/settings/ferma', '/settings/ferma/acte']) {
    await faraAsociatie(cale)
  }
  await page.goto('/settings/ferma', { waitUntil: 'load' })
  await expect(page.getByRole('link', { name: /Magazinul tău online/ })).toHaveAttribute('href', /^\/magazin\/[0-9a-f-]{36}$/)
})

test('„Ce primești” fără „Săptămâna ta”', async () => {
  await faraAsociatie('/notificari/setari')
  await expect(page.getByText('Comenzi noi', { exact: true })).toBeVisible()
  await expect(page.getByText('Săptămâna ta', { exact: true })).toHaveCount(0)
})

test('desktop: bara laterală și Setări fără Asociație', async () => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await faraAsociatie('/dashboard')
  await expect(page.getByRole('complementary', { name: 'Navigare desktop' })).toBeVisible()
  await faraAsociatie('/settings')
  await page.setViewportSize({ width: 360, height: 740 })
})

test('paginile Asociației răspund 404, cu cont', async () => {
  for (const cale of [...PAGINI_OPRITE_CONT, ...PAGINI_OPRITE_PUBLICE]) {
    const raspuns = await page.goto(cale, { waitUntil: 'load' })
    expect(raspuns?.status(), cale).toBe(404)
    await expect(page.getByRole('heading', { name: 'Pagina nu există' }), cale).toBeVisible()
    await expect(page, cale).not.toHaveTitle(FARA_ASOCIATIE)
    await expect(page.locator('body'), cale).not.toContainText(FARA_ASOCIATIE)
  }
})

test('API-ul Asociației răspunde 404, cu și fără cont; comanda în magazinul ei e refuzată', async ({ browser, baseURL }) => {
  const anonim = await browser.newContext({ baseURL })
  for (const cale of API_OPRITE) {
    expect((await page.request.get(cale)).status(), cale).toBe(404)
    expect((await anonim.request.get(cale)).status(), `${cale} fără cont`).toBe(404)
  }
  // Refuzată înainte de orice citire din bază: fermă și produs care nu există.
  const comanda = await anonim.request.post('/api/shop/order', {
    headers: { origin: baseURL ?? 'http://localhost:3000' },
    data: {
      channel: 'association_shop',
      tenantId: '00000000-0000-4000-8000-000000000000',
      lines: [{ produsId: '00000000-0000-4000-8000-000000000000', qty: 1 }],
      nume: 'Proba 47',
      telefon: '0700000000',
      locatie: 'Suceava',
    },
  })
  expect(comanda.status()).toBe(404)
  await anonim.close()
})

test('fără cont: magazinul merge ca înainte, iar adresele greșite au pagina în română', async ({ browser, baseURL }) => {
  const anonim = await browser.newContext({ baseURL, viewport: { width: 360, height: 740 }, locale: 'ro-RO' })
  const pagina = await anonim.newPage()

  expect((await pagina.goto('/comanda', { waitUntil: 'load' }))?.status()).toBe(200)
  await expect(pagina.getByRole('heading', { name: 'Pagina nu există' })).toHaveCount(0)

  expect((await pagina.goto('/magazin', { waitUntil: 'load' }))?.status()).toBe(200)
  await expect(pagina.getByRole('heading', { name: 'Magazin fermier' })).toBeVisible()
  await expect(pagina.locator('body')).not.toContainText(FARA_ASOCIATIE)

  await pagina.goto('/', { waitUntil: 'load' })
  await expect(pagina.locator('body')).not.toContainText(FARA_ASOCIATIE)

  const gresita = await pagina.goto('/comanda/nu-exista-47', { waitUntil: 'load' })
  expect(gresita?.status()).toBe(404)
  await expect(pagina.getByRole('heading', { name: 'Pagina nu există' })).toBeVisible()
  await expect(pagina).toHaveTitle('Pagina nu există')
  await expect(pagina.locator('body')).not.toContainText(/Caietul/)
  await anonim.close()
})
