import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test'

import { intrariMeniuDesktop, meniuDesktop } from '../../src/lib/navigatie/meniu'
import { aziRo, iesiDinCont, pornesteDemoNou } from './demo'
import { SELECTOR_SUPRAPUNERI, descrieIncalcari, masoaraDensitate, type IncalcareDensitate } from './densitate'
import { FINANCIAR_SIMULAT, simuleazaFinanciar } from './simulare-financiar'

/**
 * Promptul 38, §1 — paznicul densității de desktop: pe desktop (≥ 1024 px) nu rămâne nimic la mărimea de telefon.
 *
 * Într-un demo nou, la 1440 × 900 și 1280 × 800:
 * - deschide toate rutele barei laterale de desktop (`meniuDesktop` din `src/lib/navigatie/meniu.ts`), vederile lor
 *   (Tabel, Calendar, filele) și sub-paginile (fișa parcelei, planul întreg, fișa grupului de capcane, fișa produsului
 *   din magazie, Setări cu toate paginile, Notificări, Planul tău);
 * - pe fiecare pagină deschide fiecare fereastră pornită din antet, din bara de unelte, din fișă și din meniurile „⋯”
 *   (formularele noi, editarea, „Încasează”, „Mută”, „Marchează livrată”, „Stadiul”, „Verifică acum”, „Am cumpărat”,
 *   filtrele, selectorul de sezon …), o măsoară și o închide fără salvare (Esc, apoi pagina se reîncarcă);
 * - măsoară cu `masoaraDensitate` (`densitate.ts`); excepțiile, cu motiv, în `densitate-exceptii.ts`.
 * - pe fiecare pagină măsoară și carcasa (promptul 39, §2): bara laterală (rânduri de cel mult 32 px) și bannerele
 *   (demo 32 px, celelalte cel mult 36 px), zona `carcasa`.
 *
 * Cu `FINANCIAR_SIMULAT=1` (implicit oprit), ecranele care apar abia după migrările promptului 40 („Recurente”, „Pune
 * prețul”, pragurile de preț) primesc răspunsuri simulate, doar în browserul testului (`simulare-financiar.ts`), iar
 * raportul JSON poartă `simulat: true`.
 *
 * Nu scrie nimic în demo: butoanele care salvează, șterg, trimit sau bifează nu se apasă (lista `NU_APASA`), iar
 * ferestrele se închid fără salvare. Raportul complet (JSON) se scrie în `test-results/densitate-desktop/`.
 *
 * Din finalul promptului 38 testul e paznic în `test:e2e:smoke`: pică la orice încălcare care nu e în
 * `densitate-exceptii.ts` (singur: `npx playwright test --config=playwright.smoke.config.ts densitate-desktop`).
 */

/**
 * La lucru: `DENSITATE_STARE=<fișier .json în afara repo-ului>` păstrează sesiunea demo-ului între rulări (prima rulare
 * îl creează și îl salvează, următoarele îl refolosesc și nu ies din cont). Fără ea: demo nou, ieșire din cont la final.
 */
const STARE_SALVATA = process.env.DENSITATE_STARE || null
/** `DENSITATE_JURNAL=1`: scrie în consolă ce butoane apasă pe fiecare pagină. */
const JURNAL = process.env.DENSITATE_JURNAL === '1'

/** `DENSITATE_LATIMI='1440'` restrânge rularea la o lățime (la lucru). */
const DIMENSIUNI = (
  [
    [1440, 900],
    [1280, 800],
  ] as const
).filter(([latime]) => !process.env.DENSITATE_LATIMI || process.env.DENSITATE_LATIMI.split(',').includes(String(latime)))

/** Rutele barei laterale a proprietarului (fără linkurile externe și fără „Mai mult”, care e doar al operatorului). */
const RUTE_MENIU = intrariMeniuDesktop(meniuDesktop({}))
  .map((intrare) => intrare.href)
  .filter((href) => href.startsWith('/') && href !== '/mai-mult')

const AN = Number(aziRo().slice(0, 4))

/** Vederile și filele care nu sunt în bara laterală. */
const RUTE_VEDERI = [
  '/livrari',
  '/comenzi?filter=toate',
  '/comenzi?filter=toate&vedere=tabel',
  '/recoltari?vedere=tabel',
  '/lucrari?vedere=tabel',
  '/tratamente?vedere=tabel',
  '/tratamente?vedere=calendar',
  '/tratamente?tab=plan',
  '/tratamente?tab=capcane',
  '/tratamente?tab=capcane&vedere=tabel',
  '/tratamente?tab=analize',
  '/tratamente?tab=analize&vedere=tabel',
  '/tratamente/magazie',
  '/tratamente/magazie?vedere=tabel',
  // „Notează dintr-o frază” (promptul 45); lista și verificarea facturii se măsoară în `ai-45.spec.ts`.
  '/propuneri',
  '/vanzari-butasi?sezon=toate&vedere=lista',
  '/vanzari?fara-pret=1',
  // Profitul pe parcele, pe ani (promptul 44).
  '/rapoarte/parcele',
  // Raportul anual (promptul 40): anul și sezonul.
  '/rapoarte/anual',
  `/rapoarte/anual?de=${AN}-03-01&pana=${AN}-11-30`,
  // Registrul de încasări și plăți (promptul 43): luna de acum și anul.
  '/rapoarte/registru',
  `/rapoarte/registru?an=${AN}`,
  '/notificari',
  '/notificari/setari',
]

const RUTE_SETARI = [
  '/settings',
  '/settings/ferma',
  '/settings/ferma/acte',
  '/settings/echipa',
  '/settings/cont',
  '/settings/aspect',
  '/settings/acasa',
  '/settings/pret-standard',
  '/settings/demo',
  '/planuri',
]

interface Ecran {
  nume: string
  /** Adresa, sau cum se găsește (sub-paginile: id-ul primului element din listă). `null` = nu există în demo. */
  cale: string | ((page: Page) => Promise<string | null>)
}

/**
 * Adresa după alegerea primului element dintr-o listă de desktop (clic pe primul rând, sau pe `buton` dacă lista nu
 * are rânduri): `?id=` în adresă sau, la Parcele, chiar fișa (`/parcele/<id>`). `null` = lista e goală în demo.
 */
async function dupaAlegere(page: Page, cale: string, buton?: RegExp): Promise<URL | null> {
  await deschide(page, cale)
  const inainte = page.url()
  const optiune = page.locator('[data-lista] [role="option"]').first()
  if (await optiune.isVisible().catch(() => false)) {
    await optiune.click()
  } else if (buton) {
    const tinta = page.getByRole('button', { name: buton }).first()
    if (!(await tinta.isVisible().catch(() => false))) return null
    await tinta.click()
  } else {
    return null
  }
  await page.waitForURL((url) => url.toString() !== inainte, { timeout: 5_000 }).catch(() => undefined)
  return new URL(page.url())
}

const cuId = (prefix: string, sufix = '') => (url: URL | null) => {
  const id = url?.searchParams.get('id')
  return id ? `${prefix}${encodeURIComponent(id)}${sufix.replaceAll('{id}', encodeURIComponent(id))}` : null
}

const SUBPAGINI: Ecran[] = [
  {
    nume: 'Fișa parcelei',
    cale: async (page) => {
      const url = await dupaAlegere(page, '/parcele')
      return url && /^\/parcele\/[^/]+$/.test(url.pathname) ? url.pathname : cuId('/parcele/')(url)
    },
  },
  { nume: 'Planul întreg', cale: async (page) => cuId('/tratamente/plan/')(await dupaAlegere(page, '/tratamente?tab=plan', /planul întreg/i)) },
  { nume: 'Fișa grupului de capcane', cale: async (page) => cuId('/tratamente/capcane/')(await dupaAlegere(page, '/tratamente?tab=capcane')) },
  { nume: 'Fișa produsului din magazie', cale: async (page) => cuId('/tratamente/magazie/')(await dupaAlegere(page, '/tratamente/magazie')) },
  { nume: 'Raportul analizei', cale: async (page) => cuId('/tratamente?tab=analize&id=', '&raport={id}')(await dupaAlegere(page, '/tratamente?tab=analize')) },
]

/** `DENSITATE_ECRANE='/comenzi,Fișa parcelei'` restrânge rularea (la lucru); fără ea, toate ecranele. */
const FILTRU_ECRANE = (process.env.DENSITATE_ECRANE ?? '').split(',').map((s) => s.trim()).filter(Boolean)

const ECRANE: Ecran[] = [...[...new Set([...RUTE_MENIU, ...RUTE_VEDERI, ...RUTE_SETARI])].map((cale): Ecran => ({ nume: cale, cale })), ...SUBPAGINI].filter(
  (ecran) => FILTRU_ECRANE.length === 0 || FILTRU_ECRANE.includes(ecran.nume),
)

/** `DENSITATE_PARTE='1/2'` rulează doar o parte din ecrane (rulări în paralel); ferestrele globale, doar în prima. */
const [PARTE, PARTI] = (process.env.DENSITATE_PARTE ?? '1/1').split('/').map(Number)
const ECRANE_PARTE = ECRANE.filter((_, index) => index % PARTI === PARTE - 1)

// ─── Ferestrele ─────────────────────────────────────────────────────────────────────────────────────────────────

/** Butoanele care deschid ceva (fereastră, foaie, panou, meniu, alt pas în fișă). */
const DESCHIDE =
  /^(\+|adaug|nou|nouă|editeaz|modific|încaseaz|mută|marchează livrat|am livrat|stadiu|actualizeaz|verifică|am cumpărat|filtr|sortare|sezon|mai multe|alege|schimbă|monteaz|programeaz|planific|ajusteaz|pierdere|corecteaz|invită|noteaz|din mesaj|vânzare|înregistreaz|cântăr|perioad|redeschide|tratament|analiz|plan nou|linie|recoltare|comand|cheltuial|investiți|client|culegător|parcel|lucrare|produs|aplicare|capcan|intrare|ieșire|vezi|detalii|livrare|ofert|preț|setează|contul|parola|fotografi|poz|atestat|act|document|exportă|raport|recurent|pune preț)/i

/** Ce nu se apasă niciodată: scrie în demo, iese din cont, navighează în afară sau descarcă. */
const NU_APASA =
  /(șterge|sterge|elimin|ieși|ieșire din|deconect|citite|marchează toate|încasat azi|anulează|trimite|salvează|confirm|resetează|golește|descarcă|csv|pdf|excel|tipăr|print|copiază|sună|whatsapp|distribuie|reîncearcă|^da\b|încă nu|amână|făcut|gata|bifează|pornește|oprește|activează|dezactivează|arhivează|duplică|retrimite|generează|scoate|sar peste|închide|înapoi|următor|precedent|anterior|caută|ctrl|google|conectează|instalează|delogare|deloghează|schimbă ferma|treci la|creează contul|cont real)/i

interface Candidat {
  nume: string
  index: number
}

const etichetaButon = (locator: Locator) =>
  locator.evaluate((el) => (el.getAttribute('aria-label') || (el as HTMLElement).innerText || el.textContent || '').replace(/\s+/g, ' ').trim())

/** Butoanele din pagină (în afara rândurilor de listă și a barei laterale) care deschid ceva și nu scriu nimic. */
async function candidati(page: Page): Promise<Candidat[]> {
  const toate = page.locator('main').locator('button, a[role="button"], [role="combobox"], [aria-haspopup]')
  const numar = await toate.count()
  const gasiti: Candidat[] = []
  const nume = new Set<string>()
  for (let i = 0; i < numar && gasiti.length < 14; i += 1) {
    const buton = toate.nth(i)
    if (!(await buton.isVisible().catch(() => false))) continue
    const info = await buton.evaluate((el) => ({
      inRand: Boolean(el.closest('[role="option"], [data-lista] li, tr')),
      deschide: el.hasAttribute('aria-haspopup') || el.hasAttribute('aria-expanded'),
      dezactivat: (el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true',
      alegere: ['tab', 'radio', 'checkbox', 'switch', 'option'].includes(el.getAttribute('role') ?? '') || el.hasAttribute('aria-pressed'),
    }))
    if (info.inRand || info.dezactivat || info.alegere) continue
    const eticheta = await etichetaButon(buton)
    if (!eticheta || nume.has(eticheta) || NU_APASA.test(eticheta)) continue
    if (!info.deschide && !DESCHIDE.test(eticheta)) continue
    nume.add(eticheta)
    gasiti.push({ nume: eticheta, index: i })
  }
  return gasiti
}

/** Așteaptă să dispară schelele de încărcare (cel mult `ms`). `networkidle` nu vine niciodată pe unele pagini. */
async function asteaptaIncarcarea(page: Page, ms: number) {
  await page
    .waitForFunction(() => !document.querySelector('main .animate-pulse, main [aria-busy="true"], [role="dialog"] .animate-pulse'), undefined, { timeout: ms })
    .catch(() => undefined)
}

async function deschide(page: Page, cale: string) {
  await page.goto(cale, { waitUntil: 'load' })
  await page.locator('h1').first().waitFor({ state: 'visible', timeout: 20_000 }).catch(() => undefined)
  await asteaptaIncarcarea(page, 6_000)
  // Pe ecranele cu listă + fișă, fișa (cu acțiunile ei) vine după listă.
  if (await page.locator('[data-lista] [role="option"]').first().isVisible().catch(() => false)) {
    await page.locator('[data-fisa] [data-antet-fisa]').first().waitFor({ state: 'visible', timeout: 6_000 }).catch(() => undefined)
    await asteaptaIncarcarea(page, 3_000)
  }
  await page.waitForTimeout(250)
}

const suprapuneriVizibile = (page: Page) =>
  page.evaluate((selector) => [...document.querySelectorAll(selector)].some((el) => {
    const r = el.getBoundingClientRect()
    return r.width > 4 && r.height > 4 && getComputedStyle(el).visibility !== 'hidden'
  }), SELECTOR_SUPRAPUNERI)

const cheieIncalcare = (i: IncalcareDensitate) => `${i.regula}|${i.selector}|${i.marime}|${i.element}`

/**
 * Apasă butonul și măsoară ce s-a deschis: fereastra / meniul (dacă a apărut), altfel ce s-a schimbat în pagină (un
 * pas nou în fișă), fără încălcările deja văzute pe pagină. `null` = a navigat în altă pagină (măsurată separat).
 */
async function masoaraDupaClic(page: Page, cale: string, buton: Locator, inainte: Set<string>): Promise<{ incalcari: IncalcareDensitate[]; meniu: boolean } | null> {
  const adresa = new URL(page.url())
  await buton.click({ timeout: 3_000 })
  await page.waitForTimeout(600)
  await asteaptaIncarcarea(page, 3_000)
  const acum = new URL(page.url())
  if (acum.pathname !== adresa.pathname) return null
  if (await suprapuneriVizibile(page)) {
    const meniu = await page.locator('[role="menu"]').first().isVisible().catch(() => false)
    return { incalcari: await masoaraDensitate(page, 'fereastra'), meniu }
  }
  const pagina = await masoaraDensitate(page, 'pagina')
  return { incalcari: pagina.filter((i) => !inainte.has(cheieIncalcare(i))), meniu: false }
}

async function inchide(page: Page) {
  await page.keyboard.press('Escape').catch(() => undefined)
  await page.waitForTimeout(150)
}

// ─── Raportul ───────────────────────────────────────────────────────────────────────────────────────────────────

interface IntrareRaport {
  latime: number
  ecran: string
  cale: string | null
  fereastra: string | null
  incalcari: IncalcareDensitate[]
  /** Măsurat cu răspunsuri simulate (`FINANCIAR_SIMULAT=1`). */
  simulat?: true
}

const RAPORT: IntrareRaport[] = []
/** `DENSITATE_RAPORT=<dosar>` mută raportul (două rulări în paralel, câte una pe lățime). */
const DOSAR_RAPORT = process.env.DENSITATE_RAPORT || path.join(process.cwd(), 'test-results', 'densitate-desktop')

/**
 * `DENSITATE_CAPTURI=<dosar>`: pe lângă măsurare, o captură a ecranului la fiecare pagină / fereastră măsurată
 * (capturile raportului 38, înainte și după; doar la cerere).
 */
const DOSAR_CAPTURI = process.env.DENSITATE_CAPTURI || null
const capturiFacute = new Set<string>()

async function captureaza(page: Page, latime: number, cale: string, fereastra: string | null) {
  if (!DOSAR_CAPTURI) return
  const curat = (text: string) => text.replace(/^\//, '').replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, 'id').replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '').slice(0, 70)
  const nume = `${latime}-${curat(cale) || 'acasa'}${fereastra ? `--${curat(fereastra)}` : ''}`
  if (capturiFacute.has(nume)) return
  capturiFacute.add(nume)
  mkdirSync(DOSAR_CAPTURI, { recursive: true })
  await page.screenshot({ path: path.join(DOSAR_CAPTURI, `${nume}.jpg`), type: 'jpeg', quality: 70, scale: 'css' }).catch(() => undefined)
}

function scrieRaport() {
  mkdirSync(DOSAR_RAPORT, { recursive: true })
  writeFileSync(path.join(DOSAR_RAPORT, 'raport.json'), JSON.stringify(FINANCIAR_SIMULAT ? RAPORT.map((rand) => ({ ...rand, simulat: true as const })) : RAPORT, null, 2))
}

// ─── Testele ────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Fără trace: o rulare deschide peste 140 de ferestre, iar oprirea trace-ului (`retain-on-failure` din configurare)
 * la închiderea contextului rămânea agățată. Raportul JSON spune oricum ce a picat și unde.
 */
test.use({ trace: 'off' })

/** Plasă de siguranță: închiderea contextului nu ține testul pe loc mai mult de 10 secunde. */
async function inchideContext(ctx: BrowserContext | undefined) {
  if (!ctx) return
  await Promise.race([ctx.close().catch(() => undefined), new Promise((gata) => setTimeout(gata, 10_000))])
}

let context: BrowserContext
let stare: Awaited<ReturnType<BrowserContext['storageState']>>

test.describe('densitatea de desktop (promptul 38; carcasa din promptul 39)', () => {
  test.beforeAll(async ({ browser }) => {
    if (STARE_SALVATA && existsSync(STARE_SALVATA)) {
      stare = JSON.parse(readFileSync(STARE_SALVATA, 'utf8')) as typeof stare
      return
    }
    context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ro-RO', timezoneId: 'Europe/Bucharest', serviceWorkers: 'block' })
    const page = await context.newPage()
    await pornesteDemoNou(page)
    stare = await context.storageState()
    if (STARE_SALVATA) writeFileSync(STARE_SALVATA, JSON.stringify(stare))
  })

  test.afterAll(async ({ baseURL }) => {
    scrieRaport()
    // Cu `DENSITATE_STARE`, demo-ul rămâne pentru rularea următoare (iese din cont doar rularea fără ea).
    if (STARE_SALVATA) return
    const page = context ? await context.newPage() : null
    if (page) await iesiDinCont(page, baseURL ?? 'http://localhost:3000')
    await inchideContext(context)
  })

  async function paginaLa(browser: Browser, latime: number, inaltime: number): Promise<{ ctx: BrowserContext; page: Page }> {
    const ctx = await browser.newContext({ viewport: { width: latime, height: inaltime }, locale: 'ro-RO', timezoneId: 'Europe/Bucharest', storageState: stare, serviceWorkers: 'block' })
    if (FINANCIAR_SIMULAT) await simuleazaFinanciar(ctx, AN)
    const page = await ctx.newPage()
    // Un `beforeunload` (formular deschis) nu oprește reîncărcarea.
    page.on('dialog', (dialog) => void dialog.accept().catch(() => undefined))
    return { ctx, page }
  }

  for (const [latime, inaltime] of DIMENSIUNI) {
    test(`la ${latime} × ${inaltime}: paginile, sub-paginile și ferestrele lor au densitate de desktop`, async ({ browser }) => {
      test.setTimeout(90 * 60_000)
      const { ctx, page } = await paginaLa(browser, latime, inaltime)
      const mesaje: string[] = []

      for (const ecran of ECRANE_PARTE) {
        const cale = typeof ecran.cale === 'string' ? ecran.cale : await ecran.cale(page).catch(() => null)
        if (!cale) {
          RAPORT.push({ latime, ecran: ecran.nume, cale: null, fereastra: null, incalcari: [] })
          mesaje.push(`[${ecran.nume}] nu există în demo (sărit)`)
          continue
        }

        // 1. Pagina.
        await deschide(page, cale)
        // Carcasa (bara laterală, bannerele) se măsoară o dată cu pagina (promptul 39, §2).
        const pagina = [...(await masoaraDensitate(page, 'pagina')), ...(await masoaraDensitate(page, 'carcasa'))]
        RAPORT.push({ latime, ecran: ecran.nume, cale, fereastra: null, incalcari: pagina })
        await captureaza(page, latime, cale, null)
        if (pagina.length) expect.soft(pagina, descrieIncalcari(cale, null, pagina)).toEqual([])
        const inainte = new Set(pagina.map(cheieIncalcare))
        // O fereastră deschisă chiar din adresă (`&raport=`, `&noua=1`).
        if (await suprapuneriVizibile(page)) {
          const dinAdresa = await masoaraDensitate(page, 'fereastra')
          RAPORT.push({ latime, ecran: ecran.nume, cale, fereastra: '(deschisă din adresă)', incalcari: dinAdresa })
          await captureaza(page, latime, cale, 'din adresă')
          if (dinAdresa.length) expect.soft(dinAdresa, descrieIncalcari(cale, '(deschisă din adresă)', dinAdresa)).toEqual([])
        }

        // 2. Ferestrele pornite din pagină (și elementele meniurilor „⋯” care deschid ceva).
        const deApasat = await candidati(page)
        if (JURNAL) console.log(`[densitate] ${latime} ${cale}: ${pagina.length} pe pagină; butoane: ${deApasat.map((c) => c.nume).join(' | ')}`)
        for (const candidat of deApasat) {
          await deschide(page, cale)
          const buton = page.locator('main').locator('button, a[role="button"], [role="combobox"], [aria-haspopup]').nth(candidat.index)
          if ((await etichetaButon(buton).catch(() => '')) !== candidat.nume) continue
          const masurat = await masoaraDupaClic(page, cale, buton, inainte).catch(() => null)
          if (!masurat) continue
          RAPORT.push({ latime, ecran: ecran.nume, cale, fereastra: candidat.nume, incalcari: masurat.incalcari })
          await captureaza(page, latime, cale, candidat.nume)
          if (masurat.incalcari.length) expect.soft(masurat.incalcari, descrieIncalcari(cale, candidat.nume, masurat.incalcari)).toEqual([])

          if (masurat.meniu) {
            const elemente = await page.getByRole('menuitem').evaluateAll((noduri) => noduri.map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').trim()))
            await inchide(page)
            for (const element of elemente) {
              if (!element || NU_APASA.test(element) || !DESCHIDE.test(element)) continue
              await deschide(page, cale)
              const declansator = page.locator('main').locator('button, a[role="button"], [role="combobox"], [aria-haspopup]').nth(candidat.index)
              await declansator.click({ timeout: 5_000 }).catch(() => undefined)
              const item = page.getByRole('menuitem', { name: element, exact: true }).first()
              if (!(await item.isVisible().catch(() => false))) continue
              const dinMeniu = await masoaraDupaClic(page, cale, item, inainte).catch(() => null)
              if (!dinMeniu) continue
              const fereastra = `${candidat.nume} › ${element}`
              RAPORT.push({ latime, ecran: ecran.nume, cale, fereastra, incalcari: dinMeniu.incalcari })
              await captureaza(page, latime, cale, fereastra)
              if (dinMeniu.incalcari.length) expect.soft(dinMeniu.incalcari, descrieIncalcari(cale, fereastra, dinMeniu.incalcari)).toEqual([])
              await inchide(page)
            }
          } else {
            await inchide(page)
          }
        }
        scrieRaport()
      }

      // 3. Ferestrele din afara paginii: clopoțelul și contul din bara laterală, căutarea globală (Ctrl K).
      if (PARTE === 1 && (FILTRU_ECRANE.length === 0 || FILTRU_ECRANE.includes('Bara laterală'))) {
        const globale: Array<{ nume: string; deschide: (p: Page) => Promise<void> }> = [
          { nume: 'Clopoțelul', deschide: (p) => p.locator('aside[aria-label="Navigare desktop"] button[aria-label^="Notificări"]').first().click({ timeout: 5_000 }) },
          { nume: 'Contul', deschide: (p) => p.locator('aside[aria-label="Navigare desktop"] [aria-label^="Contul:"]').first().click({ timeout: 5_000 }) },
          { nume: 'Căutarea (Ctrl K)', deschide: (p) => p.keyboard.press('Control+K') },
        ]
        for (const fereastra of globale) {
          await deschide(page, '/dashboard')
          const ok = await fereastra.deschide(page).then(
            () => true,
            () => false,
          )
          await page.waitForTimeout(600)
          if (!ok || !(await suprapuneriVizibile(page))) {
            mesaje.push(`[Bara laterală] ${fereastra.nume} nu s-a deschis`)
            continue
          }
          const incalcari = await masoaraDensitate(page, 'fereastra')
          RAPORT.push({ latime, ecran: 'Bara laterală', cale: '/dashboard', fereastra: fereastra.nume, incalcari })
          await captureaza(page, latime, '/dashboard', fereastra.nume)
          if (incalcari.length) expect.soft(incalcari, descrieIncalcari('/dashboard', fereastra.nume, incalcari)).toEqual([])
          await inchide(page)
        }
        scrieRaport()
      }

      if (mesaje.length) test.info().annotations.push({ type: 'sarite', description: mesaje.join('\n') })
      await inchideContext(ctx)
    })
  }
})
