import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'

import { ascultaErori, iesiDinCont, pornesteDemoNou } from './demo'
import { cautaTextIesit } from './text-in-chenar'

/**
 * Promptul 35: desktopul refăcut pentru ecran mare, la 1280 și 1440 px (+ 900 px pentru bara laterală), într-un demo
 * nou. Nu scrie nimic în demo: formularele se deschid și se închid fără salvare.
 */

test.describe.configure({ mode: 'serial' })

let context: BrowserContext
let stare: Awaited<ReturnType<BrowserContext['storageState']>>

const ECRANE = ['/dashboard', '/comenzi', '/livrari', '/parcele', '/tratamente', '/tratamente?tab=plan', '/tratamente?tab=capcane', '/tratamente?tab=analize', '/tratamente/magazie', '/rapoarte', '/vanzari', '/cheltuieli', '/clienti', '/culegatori']

async function paginaLa(browser: Browser, latime: number): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({ viewport: { width: latime, height: 900 }, locale: 'ro-RO', timezoneId: 'Europe/Bucharest', storageState: stare, serviceWorkers: 'block' })
  return { ctx, page: await ctx.newPage() }
}

async function deschide(page: Page, cale: string) {
  await page.goto(cale, { waitUntil: 'load' })
  await page.waitForLoadState('networkidle').catch(() => undefined)
  await expect(page.locator('h1').first()).toBeVisible()
}

test.beforeAll(async ({ browser }) => {
  context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ro-RO', timezoneId: 'Europe/Bucharest', serviceWorkers: 'block' })
  const page = await context.newPage()
  await pornesteDemoNou(page)
  stare = await context.storageState()
})

test.afterAll(async ({ baseURL }) => {
  const page = context ? await context.newPage() : null
  if (page) await iesiDinCont(page, baseURL ?? 'http://localhost:3000')
  await context?.close()
})

for (const latime of [1280, 1440]) {
  test.describe(`la ${latime} px`, () => {
    test('fiecare ecran se deschide, fără erori și fără text ieșit din chenar', async ({ browser }) => {
      const { ctx, page } = await paginaLa(browser, latime)
      const erori = ascultaErori(page)
      const toate: Array<{ cale: string; element: string; tip: string; depasire: number }> = []
      for (const cale of ECRANE) {
        await deschide(page, cale)
        for (const problema of await cautaTextIesit(page)) toate.push({ cale, element: problema.element, tip: problema.tip, depasire: problema.depasire })
      }
      expect(toate, `text ieșit din chenar la ${latime} px`).toEqual([])
      expect(erori, 'erori în consolă').toEqual([])
      await ctx.close()
    })

    test('Acasă e tabloul de bord; bara laterală grupată', async ({ browser }) => {
      const { ctx, page } = await paginaLa(browser, latime)
      await deschide(page, '/dashboard')
      await expect(page.getByRole('region', { name: 'Cifrele sezonului' })).toBeVisible()
      const bara = page.getByRole('complementary', { name: 'Navigare desktop' })
      for (const grup of ['Vânzări', 'Ferma', 'Bani']) await expect(bara.getByRole('heading', { name: grup })).toBeVisible()
      await ctx.close()
    })

    test('listă + fișă: selecția e în adresă, săgeata o mută, „înapoi” o readuce', async ({ browser }) => {
      const { ctx, page } = await paginaLa(browser, latime)
      await deschide(page, '/comenzi?filter=toate')
      const lista = page.getByRole('listbox', { name: 'Comenzile' })
      await expect(lista).toBeVisible()
      const optiuni = lista.getByRole('option')
      expect(await optiuni.count()).toBeGreaterThan(2)
      const aDoua = optiuni.nth(1)
      await aDoua.click()
      await expect(page).toHaveURL(/[?&]id=/)
      const idDoi = new URL(page.url()).searchParams.get('id')
      await expect(aDoua).toHaveAttribute('aria-selected', 'true')
      await lista.focus()
      await page.keyboard.press('ArrowDown')
      await expect.poll(() => new URL(page.url()).searchParams.get('id')).not.toBe(idDoi)
      await expect(optiuni.nth(2)).toHaveAttribute('aria-selected', 'true')
      // Săgețile nu scriu în istoric: „înapoi” revine la adresa de dinainte de clic.
      await page.goBack()
      await expect.poll(() => new URL(page.url()).searchParams.get('id')).not.toBe(idDoi)
      await ctx.close()
    })

    test('Tabel: coloane sortabile, totaluri, export CSV', async ({ browser }) => {
      const { ctx, page } = await paginaLa(browser, latime)
      await deschide(page, '/comenzi?filter=toate&vedere=tabel')
      const tabel = page.getByRole('table', { name: 'Comenzile' })
      await expect(tabel).toBeVisible()
      await expect(tabel.locator('tfoot')).toContainText('Total')
      await tabel.getByRole('button', { name: /^Client/ }).click()
      await expect(tabel.getByRole('columnheader', { name: /Client/ })).toHaveAttribute('aria-sort', 'ascending')
      const descarcare = page.waitForEvent('download')
      await page.getByRole('button', { name: 'Exportă CSV' }).click()
      expect((await descarcare).suggestedFilename()).toMatch(/^comenzi-\d{4}-\d{2}-\d{2}\.csv$/)
      await ctx.close()
    })

    test('căutarea globală găsește o comandă și o parcelă din demo', async ({ browser }) => {
      const { ctx, page } = await paginaLa(browser, latime)
      await deschide(page, '/comenzi?filter=toate')
      const client = ((await page.getByRole('listbox', { name: 'Comenzile' }).getByRole('option').first().locator('span').first().textContent()) ?? '').trim()
      await deschide(page, '/parcele')
      const parcela = ((await page.getByRole('listbox', { name: 'Parcelele' }).getByRole('option').first().locator('span').first().textContent()) ?? '').trim()

      await page.locator('body').click({ position: { x: 5, y: 300 } })
      await page.keyboard.press('Control+k')
      const camp = page.getByRole('combobox', { name: /Caută comandă/ })
      await expect(camp).toBeVisible()
      await camp.fill(client.slice(0, 6))
      await expect(page.getByRole('group', { name: 'Comenzi' })).toBeVisible()
      await page.getByRole('group', { name: 'Comenzi' }).getByRole('option').first().click()
      await expect(page).toHaveURL(/\/comenzi\?id=/)

      await page.getByRole('button', { name: /Caută comandă, client, parcelă/ }).click()
      await page.getByRole('combobox', { name: /Caută comandă/ }).fill(parcela.slice(0, 6))
      await expect(page.getByRole('group', { name: 'Parcele' })).toBeVisible()
      await page.keyboard.press('ArrowDown')
      const grupuri = await page.getByRole('listbox', { name: 'Rezultate' }).getByRole('group').evaluateAll((el) => el.map((g) => g.getAttribute('aria-label')))
      // Enter pe primul rezultat din grupul Parcele.
      await page.getByRole('group', { name: 'Parcele' }).getByRole('option').first().click()
      expect(grupuri).toContain('Parcele')
      await expect(page).toHaveURL(/\/parcele\/[0-9a-f-]{36}/)
      await ctx.close()
    })

    test('panoul de formular se deschide în dreapta și se închide (Esc, X) fără să salveze', async ({ browser }) => {
      const { ctx, page } = await paginaLa(browser, latime)
      await deschide(page, '/comenzi?filter=toate')
      const inainte = await page.getByRole('listbox', { name: 'Comenzile' }).getByRole('option').count()
      await page.getByRole('button', { name: 'Comandă nouă', exact: true }).click()
      const panou = page.locator('[data-panou-formular]').first()
      await expect(panou).toBeVisible()
      await page.waitForTimeout(400)
      const cutie = await panou.boundingBox()
      expect(Math.abs((cutie?.x ?? 0) + (cutie?.width ?? 0) - latime)).toBeLessThan(2)
      expect(Math.abs((cutie?.width ?? 0) - 480)).toBeLessThan(4)
      await page.keyboard.press('Escape')
      await expect(panou).toBeHidden()
      await page.getByRole('button', { name: 'Comandă nouă', exact: true }).click()
      await expect(panou).toBeVisible()
      await panou.getByRole('button', { name: 'Închide' }).click()
      await expect(panou).toBeHidden()
      await expect(page.getByRole('listbox', { name: 'Comenzile' }).getByRole('option')).toHaveCount(inainte)
      await ctx.close()
    })
  })
}

test('la 900 px se schimbă doar gruparea barei laterale; Comenzile rămân ca pe telefon', async ({ browser }) => {
  const { ctx, page } = await paginaLa(browser, 900)
  await deschide(page, '/comenzi')
  const bara = page.getByRole('complementary', { name: 'Navigare desktop' })
  await expect(bara).toBeVisible()
  const nume = (await bara.getByRole('navigation', { name: 'Module' }).getByRole('link').evaluateAll((el) => el.map((a) => a.getAttribute('aria-label') ?? ''))).filter(Boolean)
  // Promptul 45: „Notează dintr-o frază” stă după Acasă.
  expect(nume.slice(0, 4)).toEqual(['Acasă', 'Notează dintr-o frază', 'Comenzi și livrări', 'Clienți'])
  // Fără listă + fișă, fără căutare în antet, fără tabloul Acasă: pagina de telefon, ca în producție.
  await expect(page.getByRole('listbox', { name: 'Comenzile' })).toBeHidden()
  await expect(page.getByRole('tablist', { name: 'Ce zi arăt' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Caută comandă, client, parcelă/ })).toBeHidden()
  await deschide(page, '/dashboard')
  await expect(page.getByRole('region', { name: 'Cifrele sezonului' })).toHaveCount(0)
  await ctx.close()
})
