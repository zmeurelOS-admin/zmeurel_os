import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'

import { ascultaErori, iesiDinCont, pornesteDemoNou } from './demo'
import { cautaTextIesit } from './text-in-chenar'

/**
 * Promptul 37: desktopul compact, într-un demo nou. Nu scrie nimic în demo (doar deschide pagini, meniuri și panouri).
 *
 * - la 1440 × 900 și 1920 × 1080: pe ecranele cu listă + fișă, fișa primului element încape fără derulare
 *   (`scrollHeight <= clientHeight`), primul rând din listă e vizibil, pagina nu derulează;
 * - la 1280 × 800: bara de unelte rămâne pe un rând (46 px);
 * - „text în chenar” la 1280, 1440 și 1920 pe toate ecranele de desktop.
 */


let context: BrowserContext
let stare: Awaited<ReturnType<BrowserContext['storageState']>>

/** Ecranele cu listă + fișă din prompt (verificarea „încape întreagă”). */
const LISTA_FISA = [
  '/vanzari-butasi?sezon=toate&vedere=lista',
  '/comenzi?filter=toate',
  '/livrari',
  '/parcele',
  '/tratamente',
  '/vanzari',
  '/cheltuieli',
  '/clienti',
  '/lucrari',
]

/** Toate ecranele de desktop (text în chenar, bara pe un rând). */
const TOATE = [
  '/dashboard',
  ...LISTA_FISA,
  '/comenzi?filter=toate&vedere=tabel',
  '/stocuri',
  '/produse',
  '/tratamente?tab=plan',
  '/tratamente?tab=capcane',
  '/tratamente?tab=analize',
  '/tratamente?vedere=calendar',
  '/tratamente/magazie',
  '/recoltari',
  '/recoltari?vedere=tabel',
  '/culegatori',
  '/rapoarte',
  '/notificari',
  '/settings',
  '/settings/ferma',
]

async function paginaLa(browser: Browser, latime: number, inaltime: number): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({ viewport: { width: latime, height: inaltime }, locale: 'ro-RO', timezoneId: 'Europe/Bucharest', storageState: stare, serviceWorkers: 'block' })
  return { ctx, page: await ctx.newPage() }
}

async function deschide(page: Page, cale: string) {
  await page.goto(cale, { waitUntil: 'load' })
  await page.waitForLoadState('networkidle').catch(() => undefined)
  await expect(page.locator('h1').first()).toBeVisible()
  await page.waitForTimeout(300)
}

/** Măsurătorile paginii: derularea paginii, fișa, primul rând, bara de unelte. */
async function masoara(page: Page) {
  return page.evaluate(() => {
    const pagina = document.scrollingElement as HTMLElement
    const fisa = document.querySelector<HTMLElement>('[data-fisa]')
    const primul = document.querySelector<HTMLElement>('[data-lista] [role="option"]')
    const bara = document.querySelector<HTMLElement>('[data-bara-unelte]')
    const vizibil = (el: HTMLElement | null) => {
      if (!el) return null
      const r = el.getBoundingClientRect()
      return r.top >= 0 && r.bottom <= window.innerHeight && r.height > 0
    }
    return {
      paginaDeruleaza: pagina.scrollHeight > pagina.clientHeight + 1,
      fisa: fisa ? { scroll: fisa.scrollHeight, client: fisa.clientHeight } : null,
      primulVizibil: vizibil(primul),
      bara: bara ? { inaltime: Math.round(bara.getBoundingClientRect().height), latimeContinut: bara.scrollWidth, latime: bara.clientWidth } : null,
      antet: Math.round(document.querySelector<HTMLElement>('[data-antet-pagina]')?.getBoundingClientRect().height ?? 0),
    }
  })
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
  test(`la ${latime} × ${inaltime}: fișa încape întreagă, primul rând e vizibil, pagina nu derulează`, async ({ browser }) => {
    const { ctx, page } = await paginaLa(browser, latime, inaltime)
    const erori = ascultaErori(page)
    const probleme: string[] = []
    for (const cale of LISTA_FISA) {
      await deschide(page, cale)
      const m = await masoara(page)
      if (m.antet !== 52) probleme.push(`${cale}: antetul are ${m.antet} px`)
      if (m.paginaDeruleaza) probleme.push(`${cale}: pagina derulează`)
      if (m.fisa && m.fisa.scroll > m.fisa.client + 1) probleme.push(`${cale}: fișa derulează (${m.fisa.scroll} > ${m.fisa.client})`)
      if (m.primulVizibil === false) probleme.push(`${cale}: primul rând nu e vizibil`)
    }
    expect(probleme).toEqual([])
    expect(erori, 'erori în consolă').toEqual([])
    await ctx.close()
  })
}

test('la 1280 × 800: bara de unelte rămâne pe un rând (46 px), pagina nu derulează pe ecranele cu listă', async ({ browser }) => {
  test.setTimeout(600_000)
  const { ctx, page } = await paginaLa(browser, 1280, 800)
  const probleme: string[] = []
  for (const cale of TOATE) {
    await deschide(page, cale)
    const m = await masoara(page)
    if (m.bara && (m.bara.inaltime !== 46 || m.bara.latimeContinut > m.bara.latime + 1)) probleme.push(`${cale}: bara are ${m.bara.inaltime} px, conținut ${m.bara.latimeContinut}/${m.bara.latime}`)
    if (LISTA_FISA.includes(cale) && m.paginaDeruleaza) probleme.push(`${cale}: pagina derulează`)
  }
  expect(probleme).toEqual([])
  await ctx.close()
})

for (const latime of [1280, 1440, 1920]) {
  test(`text în chenar la ${latime} px, pe toate ecranele de desktop`, async ({ browser }) => {
    test.setTimeout(600_000)
    const { ctx, page } = await paginaLa(browser, latime, latime === 1920 ? 1080 : 900)
    const toate: Array<{ cale: string; element: string; tip: string; depasire: number }> = []
    for (const cale of TOATE) {
      await deschide(page, cale)
      for (const problema of await cautaTextIesit(page)) toate.push({ cale, element: problema.element, tip: problema.tip, depasire: problema.depasire })
    }
    expect(toate, `text ieșit din chenar la ${latime} px`).toEqual([])
    await ctx.close()
  })
}

test('Material săditor: selectorul de sezon, fără rândul „Din sezonul trecut” când nu rămâne nimic', async ({ browser }) => {
  const { ctx, page } = await paginaLa(browser, 1440, 900)
  await deschide(page, '/vanzari-butasi')
  const selector = page.getByRole('button', { name: /^Sezonul de butași: Sezonul \d{4}–\d{4}/ })
  await expect(selector).toBeVisible()
  await selector.click()
  await expect(page.getByRole('menuitemcheckbox', { name: 'Toate sezoanele' })).toBeVisible()
  await page.keyboard.press('Escape')
  // Demo-ul nu are comenzi de butași din sezoanele trecute.
  await expect(page.getByText(/^Din sezonul trecut:/)).toHaveCount(0)
  await ctx.close()
})
