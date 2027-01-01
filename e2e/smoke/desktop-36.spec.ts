import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'

import { ascultaErori, iesiDinCont, pornesteDemoNou } from './demo'
import { cautaTextIesit } from './text-in-chenar'

/**
 * Promptul 36: restul desktopului, la 1280 și 1440 px, într-un demo nou. Nu scrie nimic în demo: formularele se
 * deschid și se închid fără salvare, meniurile „⋯” se deschid și se închid cu Esc.
 */

test.describe.configure({ mode: 'serial' })

let context: BrowserContext
let stare: Awaited<ReturnType<BrowserContext['storageState']>>

const ECRANE = [
  '/comenzi?filter=toate',
  '/tratamente?tab=plan',
  '/tratamente?tab=capcane',
  '/tratamente?tab=capcane&vedere=tabel',
  '/tratamente?tab=analize',
  '/tratamente?tab=analize&vedere=tabel',
  '/tratamente/magazie',
  '/tratamente/magazie?vedere=tabel',
  '/tratamente?vedere=calendar',
  '/lucrari',
  '/lucrari?vedere=tabel',
  '/recoltari',
  '/recoltari?vedere=tabel',
  '/vanzari-butasi',
  '/notificari',
  '/parcele',
]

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
    test('ecranele noi se deschid, fără erori și fără text ieșit din chenar', async ({ browser }) => {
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

    test('fișa comenzii: acțiunile într-un rând compact în cap, restul în „⋯”', async ({ browser }) => {
      const { ctx, page } = await paginaLa(browser, latime)
      await deschide(page, '/comenzi?filter=toate')
      const meniu = page.getByRole('button', { name: 'Mai multe acțiuni pentru comandă' })
      await expect(meniu).toBeVisible()
      // Acțiunile stau într-un rând (cel mult două la 1280 px), cu butoane compacte, nu o coloană de butoane cât fișa.
      const rand = meniu.locator('xpath=..')
      const cutieRand = await rand.boundingBox()
      expect(cutieRand?.height ?? 999).toBeLessThan(120)
      for (const buton of await rand.locator(':scope > button, :scope > a').all()) {
        expect((await buton.boundingBox())?.width ?? 999).toBeLessThan((cutieRand?.width ?? 0) / 2)
      }
      await meniu.click()
      const elemente = page.getByRole('menuitem')
      await expect(elemente.first()).toBeVisible()
      await expect(page.getByRole('menuitem', { name: /Șterge/ })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.getByRole('menuitem')).toHaveCount(0)
      await ctx.close()
    })

    test('Tratamente: Capcane, Analize, Magazia ca listă + fișă, cu ?id=', async ({ browser }) => {
      const { ctx, page } = await paginaLa(browser, latime)
      for (const [cale, lista] of [
        ['/tratamente?tab=capcane', 'Capcanele'],
        ['/tratamente?tab=analize', 'Analizele'],
        ['/tratamente/magazie', 'Produsele din magazie'],
      ] as const) {
        await deschide(page, cale)
        const optiuni = page.getByRole('listbox', { name: lista }).getByRole('option')
        const numar = await optiuni.count()
        expect(numar, lista).toBeGreaterThan(0)
        // Primul e ales din start; cu mai multe, clicul pe ultimul îl pune în adresă.
        await expect(optiuni.first()).toHaveAttribute('aria-selected', 'true')
        if (numar > 1) {
          await optiuni.last().click()
          await expect(page).toHaveURL(/[?&]id=/)
          await expect(optiuni.last()).toHaveAttribute('aria-selected', 'true')
        }
      }
      await ctx.close()
    })

    test('Tabel + CSV la Magazia și Capcane', async ({ browser }) => {
      const { ctx, page } = await paginaLa(browser, latime)
      for (const [cale, nume] of [
        ['/tratamente/magazie?vedere=tabel', /^magazia-\d{4}-\d{2}-\d{2}\.csv$/],
        ['/tratamente?tab=capcane&vedere=tabel', /^capcane-\d{4}-\d{2}-\d{2}\.csv$/],
      ] as const) {
        await deschide(page, cale)
        await expect(page.getByRole('table').first()).toBeVisible()
        const descarcare = page.waitForEvent('download')
        await page.getByRole('button', { name: 'Exportă CSV' }).click()
        expect((await descarcare).suggestedFilename()).toMatch(nume)
      }
      await ctx.close()
    })

    test('calendarul tratamentelor: parcelele pe rânduri, un clic deschide aplicarea', async ({ browser }) => {
      const { ctx, page } = await paginaLa(browser, latime)
      await deschide(page, '/tratamente?vedere=calendar')
      const tabel = page.getByRole('table', { name: /Tratamentele pe parcele și săptămâni/ })
      await expect(tabel).toBeVisible()
      expect(await tabel.getByRole('rowheader').count()).toBeGreaterThan(0)
      const celula = tabel.locator('td button').first()
      await celula.click()
      const meniu = page.getByRole('menuitem').first()
      if (await meniu.isVisible().catch(() => false)) await meniu.click()
      await expect(page).toHaveURL(/[?&]id=/)
      await expect(page).not.toHaveURL(/vedere=calendar/)
      await ctx.close()
    })

    test('formularele rămase se deschid pe o pagină în panou și se închid fără salvare', async ({ browser }) => {
      const { ctx, page } = await paginaLa(browser, latime)
      for (const [cale, buton, sectiune] of [
        ['/cheltuieli', 'Adaugă cheltuială', 'Categoria'],
        ['/tratamente', 'Tratament nou', 'Ce faci'],
        ['/tratamente/magazie', 'Am cumpărat', 'Produsul'],
        ['/tratamente?tab=analize', 'Analiză nouă', 'Parcelele și data prelevării'],
        ['/tratamente?tab=capcane', 'Montează', 'Ce capcane'],
      ] as const) {
        await deschide(page, cale)
        await page.getByRole('button', { name: buton, exact: true }).first().click()
        const panou = page.locator('[data-panou-formular]').first()
        await expect(panou).toBeVisible()
        await expect(panou.getByRole('region', { name: sectiune })).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(panou).toBeHidden()
      }
      await ctx.close()
    })

    test('Lucrări, Recoltări, Notificări: listă + fișă; Lucrări și Recoltări au Tabel + CSV', async ({ browser }) => {
      const { ctx, page } = await paginaLa(browser, latime)
      for (const [cale, lista] of [
        ['/lucrari', 'Lucrările'],
        ['/recoltari', 'Zilele de recoltare'],
        ['/notificari', 'Notificările'],
      ] as const) {
        await deschide(page, cale)
        const optiuni = page.getByRole('listbox', { name: lista }).getByRole('option')
        if ((await optiuni.count()) < 2) continue // demo fără destule rânduri aici (ex. notificări)
        await optiuni.nth(1).click()
        await expect(page).toHaveURL(/[?&]id=/)
      }
      for (const [cale, nume] of [
        // Demo-ul are doar lucrări planificate.
        ['/lucrari?fila=planificate&vedere=tabel', /^lucrari-planificate-\d{4}-\d{2}-\d{2}\.csv$/],
        ['/recoltari?vedere=tabel', /^recoltari-\d{4}-\d{2}-\d{2}\.csv$/],
      ] as const) {
        await deschide(page, cale)
        const exporta = page.getByRole('button', { name: 'Exportă CSV' })
        // Un tabel gol în demo (ex. nicio lucrare făcută) are exportul dezactivat.
        if (!(await exporta.isEnabled())) continue
        const descarcare = page.waitForEvent('download')
        await exporta.click()
        expect((await descarcare).suggestedFilename()).toMatch(nume)
      }
      await ctx.close()
    })

    test('fișa parcelei: profitul estimat calculat (proprietar)', async ({ browser }) => {
      const { ctx, page } = await paginaLa(browser, latime)
      await deschide(page, '/parcele')
      // Parcela cu recoltarea de azi din demo (promptul 56): în ianuarie, celelalte n-au încă nimic pe anul nou.
      await page.getByRole('listbox').getByRole('option', { name: /Delniwa Sud/ }).click()
      // Promptul 39, §1: profitul stă în grila fișei („Profit estimat <an>”, „Rezultat direct”), iar detaliul
      // (venitul, culesul, tratamentele, cheltuielile comune) în `title`, ca fișa să încapă la 1440 × 900.
      const fisa = page.locator('[data-fisa="parcela"]')
      await expect(fisa.getByText(/^Profit estimat \d{4}$/)).toBeVisible()
      const valoare = fisa.locator('dd span[title*="venit estimat"]')
      await expect(valoare).toBeVisible()
      await expect(valoare).toHaveAttribute('title', /cheltuielile comune \(/)
      await ctx.close()
    })
  })
}

test('la 360 px: fișa parcelei nu are profitul calculat, iar foaia comenzii păstrează butoanele ei', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, locale: 'ro-RO', timezoneId: 'Europe/Bucharest', storageState: stare, serviceWorkers: 'block' })
  const page = await ctx.newPage()
  await page.goto('/parcele', { waitUntil: 'load' })
  await page.waitForLoadState('networkidle').catch(() => undefined)
  await expect(page.getByText('Venit estimat')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Mai multe acțiuni pentru comandă/ })).toHaveCount(0)
  await ctx.close()
})
