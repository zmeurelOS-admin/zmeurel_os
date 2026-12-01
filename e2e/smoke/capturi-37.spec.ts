import { test, type Browser, type BrowserContext, type Page } from '@playwright/test'

import { iesiDinCont, pornesteDemoNou } from './demo'

/**
 * Capturile raportului 37 (`docs/redesign/capturi-37/`): fiecare ecran de desktop la 1440 × 900 și 1920 × 1080, zi și
 * noapte la 3 ecrane, și ecranele din 36 la 360 px ca dovadă pentru telefon. Nu scrie nimic în demo.
 * Rulează doar la cerere: `CAPTURI_37=1 npx playwright test -c playwright.smoke.config.ts capturi-37`.
 */

test.skip(!process.env.CAPTURI_37, 'doar la cerere (CAPTURI_37=1)')
test.describe.configure({ mode: 'serial' })

const DIR = 'docs/redesign/capturi-37'

const DESKTOP = [
  '/dashboard',
  '/comenzi?filter=toate',
  '/comenzi?filter=toate&vedere=tabel',
  '/livrari',
  '/clienti',
  '/stocuri',
  '/vanzari',
  '/produse',
  '/vanzari-butasi',
  '/parcele',
  '/tratamente',
  '/tratamente?vedere=tabel',
  '/tratamente?vedere=calendar',
  '/tratamente?tab=plan',
  '/tratamente?tab=capcane',
  '/tratamente?tab=analize',
  '/tratamente/magazie',
  '/recoltari',
  '/lucrari',
  '/culegatori',
  '/rapoarte',
  '/cheltuieli',
  '/notificari',
  '/settings',
  '/settings/ferma',
  '/asociatie',
  '/admin',
]

const TELEFON = [
  '/comenzi?filter=toate',
  '/lucrari',
  '/notificari',
  '/parcele',
  '/recoltari',
  '/tratamente/magazie',
  '/tratamente?tab=analize',
  '/tratamente?tab=capcane',
  '/tratamente?tab=plan',
  '/vanzari-butasi',
  '/dashboard',
]

const ZI_NOAPTE = ['/vanzari-butasi', '/comenzi?filter=toate', '/dashboard']

let context: BrowserContext
let stare: Awaited<ReturnType<BrowserContext['storageState']>>

const nume = (cale: string) => cale.replace(/^\//, '').replace(/[?&=/]/g, '_') || 'acasa'

async function captura(page: Page, cale: string, fisier: string) {
  await page.goto(cale, { waitUntil: 'load' })
  await page.waitForLoadState('networkidle').catch(() => undefined)
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${DIR}/${fisier}.png` })
}

async function context2(browser: Browser, latime: number, inaltime: number, tema: 'light' | 'dark', mobil = false) {
  const ctx = await browser.newContext({
    viewport: { width: latime, height: inaltime },
    locale: 'ro-RO',
    timezoneId: 'Europe/Bucharest',
    storageState: stare,
    serviceWorkers: 'block',
    colorScheme: tema,
    isMobile: mobil,
    hasTouch: mobil,
    deviceScaleFactor: mobil ? 2 : 1,
  })
  const page = await ctx.newPage()
  // Tema aplicației (next-themes) se ține în localStorage.
  await page.addInitScript((valoare) => window.localStorage.setItem('theme', valoare), tema)
  return { ctx, page }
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

for (const [latime, inaltime] of [
  [1440, 900],
  [1920, 1080],
] as const) {
  test(`desktop ${latime}`, async ({ browser }) => {
    test.setTimeout(600_000)
    const { ctx, page } = await context2(browser, latime, inaltime, 'dark')
    for (const cale of DESKTOP) await captura(page, cale, `${latime}-${nume(cale)}`)
    await ctx.close()
  })
}

test('zi și noapte la 3 ecrane (1440)', async ({ browser }) => {
  test.setTimeout(300_000)
  for (const tema of ['light', 'dark'] as const) {
    const { ctx, page } = await context2(browser, 1440, 900, tema)
    for (const cale of ZI_NOAPTE) await captura(page, cale, `1440-${tema === 'light' ? 'zi' : 'noapte'}-${nume(cale)}`)
    await ctx.close()
  }
})

test('telefon 360', async ({ browser }) => {
  test.setTimeout(300_000)
  const { ctx, page } = await context2(browser, 360, 800, 'dark', true)
  for (const cale of TELEFON) await captura(page, cale, `360-${nume(cale)}`)
  await ctx.close()
})
