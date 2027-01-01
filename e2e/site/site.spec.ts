import { devices, expect, test, type BrowserContext, type Page } from '@playwright/test'

import { ascultaErori, iesiDinCont, pornesteDemoNou } from '../smoke/demo'

/**
 * Ecranele principale se deschid pe site (promptul 56, §2): fără 5xx, fără ecranul de eroare al aplicației, fără erori
 * de consolă, cu titlul paginii vizibil. Nu salvează nimic; singura scriere e demo-ul creat din `/start`.
 */
type Ecran = { nume: string; cale: string }

const PUBLICE: Ecran[] = [
  { nume: 'Prima pagină', cale: '/' },
  { nume: 'Începe (/start)', cale: '/start' },
  { nume: 'Autentificare', cale: '/login' },
  { nume: 'Termeni', cale: '/termeni' },
  { nume: 'Confidențialitate', cale: '/confidentialitate' },
]

const TELEFON: Ecran[] = [
  { nume: 'Acasă', cale: '/dashboard' },
  { nume: 'Recoltări', cale: '/recoltari' },
  { nume: 'Comenzi', cale: '/comenzi' },
  { nume: 'Livrări', cale: '/livrari' },
  { nume: 'Tratamente, Aplicări', cale: '/tratamente' },
  { nume: 'Tratamente, Plan', cale: '/tratamente?tab=plan' },
  { nume: 'Tratamente, Capcane', cale: '/tratamente?tab=capcane' },
  { nume: 'Tratamente, Analize', cale: '/tratamente?tab=analize' },
  { nume: 'Parcele', cale: '/parcele' },
  { nume: 'Rapoarte', cale: '/rapoarte' },
  { nume: 'Raportul anual', cale: '/rapoarte/anual' },
  { nume: 'Mai mult', cale: '/mai-mult' },
  { nume: 'Setări', cale: '/settings' },
]

const DESKTOP = TELEFON.filter((ecran) => ['/dashboard', '/comenzi', '/parcele', '/tratamente', '/rapoarte'].includes(ecran.cale))

/** Titlurile ecranelor de eroare ale aplicației: o eroare la randare poate veni cu 200. */
const EROARE_APLICATIE = /Ceva nu a funcționat corect|Ceva n-a mers|A apărut o eroare neașteptată|Pagina nu există|Application error/
const DE_RETEA = /net::ERR_(CONNECTION|NETWORK|NAME|TIMED_OUT|INTERNET)|ECONNRESET|ECONNREFUSED|Timeout .*exceeded/i

type Ascultator = { erori: string[]; cereri: string[] }

function asculta(page: Page): Ascultator {
  const cereri: string[] = []
  page.on('response', (raspuns) => {
    if (raspuns.status() >= 500) cereri.push(`răspuns ${raspuns.status()} la ${new URL(raspuns.url()).pathname}`)
  })
  page.on('request', (cerere) => {
    if (new URL(cerere.url()).pathname === '/api/masurare') cereri.push('s-a trimis un eveniment de vizitator (/api/masurare)')
  })
  return { erori: ascultaErori(page), cereri }
}

async function nuMaNumara(context: BrowserContext) {
  await context.addInitScript(() => window.localStorage.setItem('caiet_nu_numara', '1'))
}

async function deschide(page: Page, cale: string) {
  const incearca = async () => {
    const raspuns = await page.goto(cale, { waitUntil: 'load', timeout: 60_000 })
    expect(raspuns?.status() ?? 200, 'statusul paginii').toBeLessThan(400)
  }
  try {
    await incearca()
  } catch (eroare) {
    // O singură reîncercare, doar pentru rețea.
    if (!DE_RETEA.test(String(eroare))) throw eroare
    await page.waitForTimeout(5_000)
    await incearca()
  }
}

async function verifica(page: Page, ascultat: Ascultator, ecran: Ecran, latime: number, picate: string[]) {
  const nume = `${ecran.nume}, ${latime} px`
  await test.step(nume, async () => {
    ascultat.erori.length = 0
    ascultat.cereri.length = 0
    let motiv = ''
    try {
      await deschide(page, ecran.cale)
      await expect(page.locator('h1, h2').filter({ visible: true }).first(), 'conținutul paginii').toBeVisible()
      // Datele vin după titlu: lăsăm cererile să se termine, apoi căutăm ecranul de eroare.
      await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {})
      await expect(page.getByText(EROARE_APLICATIE), 'ecranul de eroare al aplicației').toHaveCount(0, { timeout: 1_000 })
      await expect(page.locator('[data-kit-nume="ErrorState"]'), 'caseta de eroare').toHaveCount(0, { timeout: 1_000 })
      expect(new URL(page.url()).pathname, 'adresa ecranului').toBe(new URL(ecran.cale, page.url()).pathname)
    } catch (eroare) {
      motiv = String(eroare).replace(/\u001b\[[0-9;]*m/g, '').split('\n').filter(Boolean).slice(0, 3).join(' ')
    }
    const probleme = [motiv, ...ascultat.cereri, ...ascultat.erori.map((e) => `consolă: ${e.slice(0, 200)}`)].filter(Boolean)
    if (probleme.length === 0) return
    const text = `${nume}: ${probleme.join(' | ')}`
    picate.push(text)
    if (process.env.GITHUB_ACTIONS) console.log(`::error title=${nume}::${text.replace(/\r?\n/g, ' ')}`)
    const fisier = `test-results/site/${nume.replace(/[^\p{L}\d]+/gu, '-')}.png`
    await page.screenshot({ path: fisier }).catch(() => {})
  })
}

test('ecranele principale se deschid, fără erori', async ({ browser, baseURL }) => {
  const picate: string[] = []
  const pixel = devices['Pixel 7']
  const telefon = await browser.newContext({
    baseURL,
    locale: 'ro-RO',
    timezoneId: 'Europe/Bucharest',
    viewport: { width: 360, height: 780 },
    userAgent: pixel.userAgent,
    isMobile: true,
    hasTouch: true,
  })
  await nuMaNumara(telefon)
  const page = await telefon.newPage()
  const ascultat = asculta(page)
  let inCont = false

  try {
    for (const ecran of PUBLICE) await verifica(page, ascultat, ecran, 360, picate)

    ascultat.erori.length = 0
    ascultat.cereri.length = 0
    try {
      await pornesteDemoNou(page)
      inCont = true
      expect(ascultat.cereri, 'la pornirea demo-ului').toEqual([])
      expect(ascultat.erori, 'la pornirea demo-ului').toEqual([])
    } catch (eroare) {
      await page.screenshot({ path: 'test-results/site/demo-nou.png' }).catch(() => {})
      picate.push(`Demo nou din /start: ${String(eroare).split('\n').slice(0, 3).join(' ')}`)
      if (process.env.GITHUB_ACTIONS) console.log(`::error title=Demo nou::${picate.at(-1)!.replace(/\r?\n/g, ' ')}`)
    }

    if (inCont) {
      for (const ecran of TELEFON) await verifica(page, ascultat, ecran, 360, picate)

      const desktop = await browser.newContext({
        baseURL,
        locale: 'ro-RO',
        timezoneId: 'Europe/Bucharest',
        viewport: { width: 1440, height: 900 },
        storageState: await telefon.storageState(),
      })
      await nuMaNumara(desktop)
      const pagina = await desktop.newPage()
      const ascultatDesktop = asculta(pagina)
      for (const ecran of DESKTOP) await verifica(pagina, ascultatDesktop, ecran, 1440, picate)
      await desktop.close()
    }
  } finally {
    if (inCont) await iesiDinCont(page, new URL(baseURL!).origin)
    await telefon.close()
  }

  expect(picate, picate.join('\n')).toEqual([])
})
