/**
 * Promptul 53, §8: drumul din prima zi, pe un telefon îngust (320 px) cu textul telefonului mărit la 130%, zi și noapte.
 * Nimic tăiat, ieșit din chenar sau derulat în lateral; „Salvează” se ajunge și cu tastatura telefonului deschisă;
 * sfârșitul paginii nu rămâne sub bara de jos; butoanele și câmpurile au nume pentru cititorul de ecran, iar textul are
 * contrast destul (regulile `axe-core`, venit cu eslint, nu un pachet nou). Doar citire, într-un demo nou.
 */
import { createRequire } from 'node:module'

import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'

import { iesiDinCont, pornesteDemoNou } from './demo'
import { cautaTextIesit, descrieProbleme } from './text-in-chenar'

test.describe.configure({ mode: 'serial' })

const AXE = createRequire(__filename).resolve('axe-core/axe.min.js')
const REGULI = ['color-contrast', 'button-name', 'link-name', 'label', 'image-alt', 'aria-input-field-name', 'aria-toggle-field-name', 'aria-dialog-name', 'select-name']
/** Cât rămâne din ecran când tastatura telefonului e deschisă. */
const CU_TASTATURA = { width: 320, height: 330 }
const ECRAN = { width: 320, height: 640 }

type Rezultat = { id: string; noduri: string[] }

async function verifica(page: Page, nume: string): Promise<string[]> {
  // Mărimea textului din setările telefonului (Android): browserul înmulțește fiecare literă, inclusiv cele în px.
  await page.addStyleTag({ content: 'html{-webkit-text-size-adjust:130%!important;text-size-adjust:130%!important}' })
  const probleme: string[] = []
  for (const tema of ['zi', 'noapte'] as const) {
    await page.evaluate((noapte) => document.documentElement.classList.toggle('dark', noapte), tema === 'noapte')
    await page.waitForTimeout(400)
    if (tema === 'zi') {
      const text = await cautaTextIesit(page)
      if (text.length) probleme.push(descrieProbleme(nume, text))
    }
    if (!(await page.evaluate(() => 'axe' in window))) await page.addScriptTag({ path: AXE })
    const gasite = await page.evaluate(async (reguli) => {
      const axe = (window as unknown as { axe: { run: (c: Document, o: object) => Promise<{ violations: Array<{ id: string; nodes: Array<{ html: string; failureSummary?: string }> }> }> } }).axe
      const { violations } = await axe.run(document, { runOnly: { type: 'rule', values: reguli } })
      return violations.map((v): Rezultat => ({ id: v.id, noduri: v.nodes.map((n) => `${n.html.slice(0, 160)} ${(n.failureSummary ?? '').match(/contrast of [^.]*\.\d+[^)]*\)/)?.[0] ?? ''}`) }))
    }, REGULI)
    for (const r of gasite) probleme.push(`[${nume} · ${tema}] ${r.id}: ${r.noduri.join(' | ')}`)
  }
  await page.evaluate(() => document.documentElement.classList.remove('dark'))
  return probleme
}

/** Cu pagina derulată până la capăt, ultimul lucru apăsabil din ea nu stă sub bara de jos. */
async function subBara(page: Page, nume: string): Promise<string[]> {
  return page.evaluate(async (ecran) => {
    const fix = (el: Element | null): boolean => Boolean(el && el !== document.body && (/fixed|sticky/.test(getComputedStyle(el).position) || fix(el.parentElement)))
    const apasabile = [...document.querySelectorAll('main a, main button')].filter((el) => el.getBoundingClientRect().height > 0 && !el.closest('nav') && !fix(el))
    const ultimul = apasabile.reduce<Element | null>((jos, el) => (!jos || el.getBoundingClientRect().bottom > jos.getBoundingClientRect().bottom ? el : jos), null)
    const bara = [...document.querySelectorAll('nav')].find((n) => getComputedStyle(n).position === 'fixed' || getComputedStyle(n.parentElement!).position === 'fixed')
    if (!ultimul || !bara) return [`[${ecran}] nu găsesc bara de jos sau ceva apăsabil`]
    for (let el: Element | null = ultimul.parentElement; el; el = el.parentElement) el.scrollTo({ top: el.scrollHeight, behavior: 'instant' })
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })
    await new Promise((gata) => setTimeout(gata, 300))
    const peste = ultimul.getBoundingClientRect().bottom - bara.getBoundingClientRect().top
    return peste > 1 ? [`[${ecran}] sub bara de jos (+${Math.round(peste)}px): ${(ultimul.getAttribute('aria-label') ?? ultimul.textContent ?? '').trim().slice(0, 50)}`] : []
  }, nume)
}

let context: BrowserContext
let page: Page
let inDemo = false

test.beforeAll(async ({ browser }: { browser: Browser }) => {
  context = await browser.newContext({ viewport: ECRAN, bypassCSP: true, serviceWorkers: 'block' })
  page = await context.newPage()
})

test.afterAll(async ({ baseURL }) => {
  if (inDemo) await iesiDinCont(page, baseURL ?? 'http://localhost:3000')
  await context?.close()
})

test('înainte de cont: prima pagină, contul, parola uitată, demo-ul', async () => {
  const probleme: string[] = []
  for (const [nume, cale] of [['prima pagină', '/'], ['cont nou', '/login?mode=register'], ['intrare', '/login'], ['parola uitată', '/reset-password-request'], ['demo', '/start']]) {
    await page.goto(cale, { waitUntil: 'load' })
    await page.waitForTimeout(800)
    probleme.push(...(await verifica(page, nume)))
  }
  expect(probleme.join('\n')).toBe('')
})

test('paginile din prima zi', async () => {
  test.setTimeout(240_000)
  await pornesteDemoNou(page)
  inDemo = true
  const probleme: string[] = []
  for (const [nume, cale] of [
    ['acasă', '/dashboard'], ['parcele', '/parcele'], ['recoltări', '/recoltari'], ['comenzi', '/comenzi'], ['cheltuieli', '/cheltuieli'],
    ['rapoarte', '/rapoarte'], ['raportul anual', '/rapoarte/anual'], ['mai mult', '/mai-mult'], ['setări', '/settings'],
  ]) {
    await page.goto(cale, { waitUntil: 'load' })
    await expect(page.getByRole('main')).toBeVisible()
    await page.waitForTimeout(2500)
    probleme.push(...(await verifica(page, nume)), ...(await subBara(page, nume)))
  }
  expect(probleme.join('\n')).toBe('')
})

test('formularele, și cu tastatura telefonului deschisă', async () => {
  test.setTimeout(180_000)
  const probleme: string[] = []
  const formulare: Array<[string, string, (() => Promise<void>) | null, RegExp]> = [
    ['parcelă nouă', '/parcele?nou=1', null, /^Salvează$/],
    ['adaugă kg', '/recoltari', () => page.getByRole('button', { name: 'Adaugă kg' }).first().click(), /./],
    ['comandă nouă', '/comenzi', () => page.getByRole('button', { name: 'Comandă nouă' }).click(), /./],
    ['cheltuială nouă', '/cheltuieli?add=1', null, /./],
  ]
  for (const [nume, cale, deschide, salveaza] of formulare) {
    await page.setViewportSize(ECRAN)
    await page.goto(cale, { waitUntil: 'load' })
    await page.waitForTimeout(1500)
    if (deschide) await deschide()
    const foaie = page.getByRole('dialog').last()
    await expect(foaie).toBeVisible()
    await page.waitForTimeout(600)
    probleme.push(...(await verifica(page, nume)))
    await page.setViewportSize(CU_TASTATURA)
    await page.waitForTimeout(300)
    const buton = foaie.getByRole('button', { name: salveaza }).last()
    await buton.scrollIntoViewIfNeeded()
    const chenar = await buton.boundingBox()
    if (!chenar || chenar.y < 0 || chenar.y + chenar.height > CU_TASTATURA.height + 1) probleme.push(`[${nume}] ultimul buton nu se ajunge cu tastatura deschisă`)
    const camp = foaie.locator('input:visible, textarea:visible').first()
    if (await camp.count()) {
      await camp.focus()
      await camp.scrollIntoViewIfNeeded()
      const c = await camp.boundingBox()
      if (!c || c.y < 0 || c.y + c.height > CU_TASTATURA.height + 1) probleme.push(`[${nume}] câmpul în care scrii nu se vede cu tastatura deschisă`)
    }
  }
  await page.setViewportSize(ECRAN)
  expect(probleme.join('\n')).toBe('')
})
