import { devices, expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'

import { descrieIncalcari, masoaraDensitate } from './densitate'
import { aziRo, iesiDinCont, pornesteDemoNou } from './demo'
import { FINANCIAR_SIMULAT, simuleazaFinanciar } from './simulare-financiar'
import { cautaTextIesit, descrieProbleme } from './text-in-chenar'

/**
 * Promptul 40, §3: ecranele financiare pe desktopul compact.
 *
 * 1. Pe baza așa cum e: Raportul anual (an și sezon), Cheltuieli, Vânzări „Fără bani”, Rapoarte la 360, 1280, 1440 și
 *    1920 px: niciun text tăiat sau ieșit din chenar; la 1440 × 900 cele 12 cifre ale raportului se văd fără derulare.
 * 2. Doar cu `FINANCIAR_SIMULAT=1` (răspunsuri simulate în browserul testului, `simulare-financiar.ts`; nicio scriere
 *    nu ajunge la bază): „Recurente” cu regula, ștergerea și formularul ei, „Pune prețul”, „Ce tarif are X?”,
 *    pragurile „Sigur?” din Setări. Densitatea la 1440 și 1280, textul și la 360.
 *
 * Un singur demo nou; nu se salvează nimic. Capturi doar la cerere: `CAPTURI_FINANCIAR=<dosar>`.
 */

test.describe.configure({ mode: 'serial' })
test.use({ trace: 'off' })

const DIR = process.env.CAPTURI_FINANCIAR || null
const AN = Number(aziRo().slice(0, 4))
const LATIMI = [
  [360, 800],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
] as const

let stare: Awaited<ReturnType<BrowserContext['storageState']>>
let contextDemo: BrowserContext

test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000)
  contextDemo = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ro-RO', timezoneId: 'Europe/Bucharest', serviceWorkers: 'block' })
  const page = await contextDemo.newPage()
  await pornesteDemoNou(page)
  stare = await contextDemo.storageState()
  await page.close()
})

test.afterAll(async ({ baseURL }) => {
  if (!contextDemo) return
  const page = await contextDemo.newPage()
  await iesiDinCont(page, baseURL ?? 'http://localhost:3000')
  await contextDemo.close()
})

async function paginaLa(browser: Browser, latime: number, inaltime: number, simulat: boolean) {
  const ctx = await browser.newContext({
    ...(latime < 1024 ? devices['Pixel 7'] : {}),
    viewport: { width: latime, height: inaltime },
    locale: 'ro-RO',
    timezoneId: 'Europe/Bucharest',
    storageState: stare,
    serviceWorkers: 'block',
  })
  const jurnal = simulat ? await simuleazaFinanciar(ctx, AN) : null
  return { ctx, page: await ctx.newPage(), jurnal }
}

async function mergiLa(page: Page, cale: string) {
  await page.goto(cale, { waitUntil: 'load' })
  await page.locator('h1').first().waitFor({ state: 'visible' })
  await page.waitForFunction(() => !document.querySelector('main .animate-pulse, main [aria-busy="true"]'), undefined, { timeout: 8_000 }).catch(() => undefined)
  await page.waitForTimeout(400)
}

const probleme: string[] = []
async function verifica(page: Page, latime: number, nume: string, zona: 'pagina' | 'fereastra') {
  if (DIR) await page.screenshot({ path: `${DIR}/${latime}-${nume.replace(/[^\p{L}\d]+/gu, '-')}.jpg`, type: 'jpeg', quality: 70, scale: 'css', fullPage: latime < 1024 && zona === 'pagina' })
  const text = await cautaTextIesit(page)
  if (text.length) probleme.push(descrieProbleme(`${latime} · ${nume}`, text))
  if (latime < 1024) return
  const dense = await masoaraDensitate(page, zona)
  if (dense.length) probleme.push(descrieIncalcari(`${latime} · ${nume}`, zona === 'fereastra' ? nume : null, dense))
}

for (const [latime, inaltime] of LATIMI) {
  test(`ecranele financiare la ${latime} px, pe baza așa cum e`, async ({ browser }) => {
    probleme.length = 0
    const { ctx, page } = await paginaLa(browser, latime, inaltime, false)
    for (const [cale, nume] of [
      [`/rapoarte/anual?an=${AN}`, 'Raport anual'],
      [`/rapoarte/anual?de=${AN}-03-01&pana=${AN}-11-30`, 'Raport sezon'],
      ['/rapoarte', 'Rapoarte'],
      ['/cheltuieli', 'Cheltuieli'],
      ['/vanzari?fara-pret=1', 'Vânzări fără bani'],
    ] as const) {
      await mergiLa(page, cale)
      if (nume === 'Raport anual' && latime >= 1280) {
        const cifre = page.getByRole('region', { name: /^Indicatorii/ })
        await expect(cifre).toBeVisible()
        const caseta = (await cifre.boundingBox())!
        expect(caseta.y, 'cifrele încep în ecran').toBeGreaterThan(0)
        expect(caseta.y + caseta.height, 'cele 12 cifre se văd fără derulare').toBeLessThan(inaltime)
      }
      await verifica(page, latime, nume, 'pagina')
    }
    await ctx.close()
    expect(probleme, probleme.join('\n')).toEqual([])
  })
}

for (const [latime, inaltime] of LATIMI.filter(([l]) => l < 1920)) {
  test(`SIMULAT: ferestrele financiare la ${latime} px`, async ({ browser }) => {
    test.skip(!FINANCIAR_SIMULAT, 'Cere FINANCIAR_SIMULAT=1 (răspunsuri simulate în browser, până se aplică migrările)')
    test.setTimeout(240_000)
    probleme.length = 0
    const telefon = latime < 1024
    const { ctx, page, jurnal } = await paginaLa(browser, latime, inaltime, true)
    page.setDefaultTimeout(15_000)
    const dialog = page.getByRole('dialog').last()
    const recurente = () => page.getByRole('button', { name: telefon ? /Cheltuieli recurente/ : /^Recurente$/ }).filter({ visible: true }).first()

    // „Recurente”: lista, regula, ștergerea (doar ecranul), formularul.
    await mergiLa(page, '/cheltuieli')
    await recurente().click()
    await expect(dialog.getByText('Motorină pentru livrări')).toBeVisible()
    await verifica(page, latime, 'sim Recurente lista', 'fereastra')
    await dialog.getByText('Motorină pentru livrări').click()
    await expect(dialog.getByRole('button', { name: 'Modifică' })).toBeVisible()
    await verifica(page, latime, 'sim Recurente regula', 'fereastra')
    await dialog.getByRole('button', { name: 'Șterge' }).click()
    await expect(dialog.getByRole('button', { name: 'Înapoi' })).toBeVisible()
    await verifica(page, latime, 'sim Recurente stergere', 'fereastra')
    await dialog.getByRole('button', { name: 'Înapoi' }).click()
    await dialog.getByRole('button', { name: 'Înapoi la listă' }).click()
    await dialog.getByRole('button', { name: 'Cheltuială recurentă nouă' }).click()
    await page.getByRole('radio', { name: /Combustibil/ }).click()
    await verifica(page, latime, 'sim Recurenta categoria', 'fereastra')
    await dialog.getByRole('textbox', { name: 'Descriere', exact: true }).fill('Motorină')
    await verifica(page, latime, 'sim Recurenta noua', 'fereastra')
    if (telefon) await page.getByRole('button', { name: 'Mai departe' }).click()
    await page.getByLabel('Ianuarie (lei)').fill('700')
    await verifica(page, latime, 'sim Recurenta sume', 'fereastra')

    // Vânzări fără bani → „Pune prețul”.
    await mergiLa(page, '/vanzari?fara-pret=1')
    await verifica(page, latime, 'sim Vânzări fără bani', 'pagina')
    if (telefon) await page.locator('main').getByRole('listitem').filter({ hasText: 'Fără preț' }).getByRole('button').first().click()
    await page.getByRole('button', { name: /Pune prețul/ }).filter({ visible: true }).first().click()
    await page.waitForTimeout(400)
    await verifica(page, latime, 'sim Pune prețul', 'fereastra')

    // „Ce tarif are X?”: culegătorul fără tarif, la recoltare.
    await mergiLa(page, '/recoltari')
    await page.getByRole('button', { name: /Adaugă kg|Recoltare/ }).filter({ visible: true }).first().click()
    await page.getByRole('radio', { name: /fără tarif/ }).or(page.getByRole('button', { name: /fără tarif/ })).first().click()
    await expect(page.getByLabel('Tarif (lei pe kilogram)')).toBeVisible()
    await verifica(page, latime, 'sim Ce tarif are', 'fereastra')

    // Pragurile „Sigur?” din Setări și cardul din Acasă.
    await mergiLa(page, '/settings/pret-standard')
    await expect(page.getByLabel(/prea mic|minim/i).first()).toBeVisible()
    await verifica(page, latime, 'sim Preț standard cu praguri', 'pagina')
    await mergiLa(page, '/dashboard')
    await verifica(page, latime, 'sim Acasă', 'pagina')

    await ctx.unrouteAll({ behavior: 'ignoreErrors' })
    await ctx.close()
    test.info().annotations.push({ type: 'simulat', description: `răspunsuri simulate; scrieri oprite în browser: ${jurnal?.oprite.join(', ') || 'niciuna'}` })
    expect(probleme, probleme.join('\n')).toEqual([])
  })
}
