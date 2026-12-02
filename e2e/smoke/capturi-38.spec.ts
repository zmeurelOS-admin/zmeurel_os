import { test, type BrowserContext, type Page } from '@playwright/test'

import { iesiDinCont, pornesteDemoNou } from './demo'

/**
 * Capturile de telefon ale raportului 38: aceleași ecrane și formulare la 360 px, pe codul de dinainte și pe cel de
 * după, ca dovadă că sub 1024 px nu s-a schimbat nimic. Nu scrie nimic în demo (formularele se deschid din adresă sau
 * din butonul paginii și se închid fără salvare).
 * Doar la cerere: `CAPTURI_38=<dosar> npx playwright test -c playwright.smoke.config.ts capturi-38`.
 */

const DIR = process.env.CAPTURI_38
test.skip(!DIR, 'doar la cerere (CAPTURI_38=<dosar>)')
test.describe.configure({ mode: 'serial' })

const PAGINI = [
  '/dashboard',
  '/comenzi',
  '/livrari',
  '/clienti',
  '/stocuri',
  '/vanzari',
  '/vanzari-butasi',
  '/parcele',
  '/tratamente',
  '/tratamente?tab=plan',
  '/tratamente?tab=capcane',
  '/tratamente?tab=analize',
  '/tratamente/magazie',
  '/recoltari',
  '/lucrari',
  '/culegatori',
  '/cheltuieli',
  '/notificari',
  '/settings',
  '/settings/cont',
  '/settings/ferma',
  '/mai-mult',
]

/** Formularele deschise din adresă (fără niciun clic care să salveze ceva). */
const DIN_ADRESA = ['/tratamente?tab=analize&noua=1', '/tratamente?tab=capcane&verifica=1', '/parcele?nou=1']

/** Formularele deschise din butonul principal al paginii („+”). */
const DIN_BUTON = ['/recoltari', '/comenzi', '/cheltuieli', '/lucrari', '/tratamente', '/vanzari-butasi']

let context: BrowserContext
let page: Page

const nume = (cale: string) => cale.replace(/^\//, '').replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '') || 'acasa'

async function captura(fisier: string) {
  await page.waitForLoadState('networkidle').catch(() => undefined)
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${DIR}/${fisier}.jpg`, type: 'jpeg', quality: 70, scale: 'css' })
}

test.beforeAll(async ({ browser }) => {
  context = await browser.newContext({
    viewport: { width: 360, height: 800 },
    locale: 'ro-RO',
    timezoneId: 'Europe/Bucharest',
    serviceWorkers: 'block',
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  })
  page = await context.newPage()
  page.on('dialog', (dialog) => void dialog.accept().catch(() => undefined))
  await pornesteDemoNou(page)
})

test.afterAll(async ({ baseURL }) => {
  if (page) await iesiDinCont(page, baseURL ?? 'http://localhost:3000').catch(() => undefined)
  await context?.close()
})

test('telefon 360: pagini și formulare', async () => {
  test.setTimeout(15 * 60_000)
  for (const cale of PAGINI) {
    await page.goto(cale, { waitUntil: 'load' })
    await captura(`360-${nume(cale)}`)
  }
  for (const cale of DIN_ADRESA) {
    await page.goto(cale, { waitUntil: 'load' })
    await captura(`360-${nume(cale)}`)
  }
  for (const cale of DIN_BUTON) {
    await page.goto(cale, { waitUntil: 'load' })
    await page.waitForTimeout(800)
    const buton = page.locator('[data-mobile-fab="true"]').first()
    if (!(await buton.isVisible().catch(() => false))) continue
    await buton.click({ timeout: 5_000 }).catch(() => undefined)
    await captura(`360-${nume(cale)}--formular`)
    await page.keyboard.press('Escape').catch(() => undefined)
  }
})
