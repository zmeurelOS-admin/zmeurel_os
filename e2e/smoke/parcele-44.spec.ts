import { loadEnvConfig } from '@next/env'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'

import { esteEmailDemo } from '../../src/lib/auth/domenii-ascunse'
import { descrieIncalcari, masoaraDensitate } from './densitate'
import { ascultaErori, aziRo, iesiDinCont, pornesteDemoNou, sesiuneDinContext } from './demo'
import { simuleazaParcele } from './simulare-parcele'
import { cautaTextIesit, descrieProbleme } from './text-in-chenar'

/**
 * Promptul 44: producția estimată și profitul pe parcelă, pe ani, într-un demo nou.
 *
 * Fără variabile: ce se vede înainte de migrarea `20261215100000` (estimarea și „Pe parcelă” lipsesc; tabelul pe ani
 * merge). `PARCELE_SIMULAT=1`: coloanele noi simulate în browser (`simulare-parcele.ts`). `PARCELE_MIGRAT=1`: după
 * migrare, aceleași scenarii cu scrieri reale, doar în demo. `CAPTURI_44=<dosar>` face capturile.
 */
test.describe.configure({ mode: 'serial' })
test.use({ trace: 'off' })

/** Ferma lui Andrei: nu se atinge niciodată. */
const FERMA_PROTEJATA = '99485d6b-f186-49db-a379-bb9a12d34968'
const SIMULAT = process.env.PARCELE_SIMULAT === '1'
const CU_COLOANE = SIMULAT || process.env.PARCELE_MIGRAT === '1'
const DIR = process.env.CAPTURI_44 || null

const AN = Number(aziRo().slice(0, 4))
const TELEFON = { width: 412, height: 839 }
const TELEFON_MIC = { width: 360, height: 800 }
const DESKTOP = { width: 1440, height: 900 }
const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

let ctx: BrowserContext
let page: Page
let erori: string[] = []
let parcela: { id: string; nume: string }

async function mergi(cale: string) {
  await page.goto(cale, { waitUntil: 'load' })
  await page.waitForLoadState('networkidle').catch(() => undefined)
  await page.waitForTimeout(500)
}

async function captura(nume: string) {
  if (!DIR) return
  const latime = page.viewportSize()?.width ?? 0
  await page.screenshot({ path: `${DIR}/${latime}-${nume}.png` })
}

async function inChenar(nume: string) {
  const iesit = await cautaTextIesit(page)
  expect(iesit, descrieProbleme(nume, iesit)).toEqual([])
}

test.beforeAll(async ({ browser, baseURL }) => {
  test.setTimeout(180_000)
  loadEnvConfig(process.cwd(), false, { info: () => undefined, error: console.error })
  ctx = await browser.newContext({ baseURL, viewport: TELEFON, serviceWorkers: 'block', locale: 'ro-RO', timezoneId: 'Europe/Bucharest' })
  page = await ctx.newPage()
  erori = ascultaErori(page)
  await pornesteDemoNou(page)
  const sesiune = await sesiuneDinContext(ctx)
  if (!sesiune || !esteEmailDemo(sesiune.email)) throw new Error('Nu e demo: opresc.')
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${sesiune.accessToken}` } },
  })
  const profil = await db.from('profiles').select('tenant_id').eq('id', sesiune.userId).single()
  const tenantId = (profil.data as { tenant_id?: string } | null)?.tenant_id
  if (!tenantId || tenantId === FERMA_PROTEJATA) throw new Error('Ferma nu e demo-ul nou: opresc.')
  const parcele = await db.from('parcele').select('id,nume_parcela,rol,nr_plante').eq('tenant_id', tenantId).order('nume_parcela')
  const aleasa = (parcele.data ?? []).find((rand) => rand.rol === 'comercial' && Number(rand.nr_plante) > 0)
  if (!aleasa) throw new Error('Demo-ul nu are o parcelă de vânzare cu plante.')
  parcela = { id: aleasa.id as string, nume: String(aleasa.nume_parcela) }
  if (SIMULAT) await simuleazaParcele(ctx)
})

test.afterAll(async ({ baseURL }) => {
  if (page) await iesiDinCont(page, baseURL ?? 'http://localhost:3000').catch(() => undefined)
  await ctx?.close()
})

test('o recoltare de anul trecut, notată din aplicație', async () => {
  await mergi('/recoltari')
  await page.getByRole('button', { name: /^Ziua afișată/ }).click()
  const calendar = page.getByRole('dialog', { name: 'Ce zi vrei să vezi?' })
  // Zilele nu au anul în etichetă: se merge înapoi până la titlul lunii, apoi se apasă ziua.
  const luna = calendar.getByText(`septembrie ${AN - 1}`)
  for (let i = 0; i < 30 && !(await luna.isVisible()); i += 1) await calendar.getByRole('button', { name: 'Luna anterioară' }).click()
  await calendar.getByRole('button', { name: /, 10 septembrie$/ }).click()
  await page.getByRole('button', { name: 'Adaugă kg' }).first().click()
  const foaie = page.getByRole('dialog', { name: 'Adaugă kilograme' })
  await foaie.getByRole('radio').first().click()
  await foaie.getByRole('button', { name: /^Parcela: .* — schimbă$/ }).click()
  await foaie.getByRole('radio', { name: new RegExp(literal(parcela.nume)) }).click()
  const taste = foaie.getByRole('group', { name: 'Tastatură numerică' })
  for (const cifra of '40') await taste.getByRole('button', { name: cifra, exact: true }).click()
  await foaie.getByRole('button', { name: 'Salvează', exact: true }).click()
  await expect(foaie.getByRole('heading', { name: 'Salvat' })).toBeVisible()
  await foaie.getByRole('button', { name: 'Gata' }).click()
})

test('fără migrare: estimarea și „Pe parcelă” lipsesc', async () => {
  test.skip(CU_COLOANE, 'Coloanele migrării sunt prezente sau simulate.')
  erori.length = 0
  await mergi(`/parcele/${parcela.id}`)
  await expect(page.getByText(parcela.nume).first()).toBeVisible()
  await expect(page.getByText(/Cât estimezi/)).toHaveCount(0)
  await expect(page.locator('[data-estimare]')).toHaveCount(0)
  await captura('fisa-fara-migrare')
  for (const cale of ['/dashboard', '/recoltari']) {
    await mergi(cale)
    await expect(page.locator('[data-estimare]')).toHaveCount(0)
  }
  await mergi(`/cheltuieli?openForm=1&suma=120&data=${aziRo()}&categorie=Electricitate`)
  const foaie = page.getByRole('dialog').first()
  await expect(foaie.getByRole('button', { name: /furnizorul/ })).toBeVisible()
  await expect(foaie.getByRole('button', { name: 'Pe parcelă (opțional)' })).toHaveCount(0)
  expect(erori, erori.join('\n')).toEqual([])
})

test('estimarea: pe fișă, pe Recoltări, pe Acasă și în Rapoarte', async () => {
  test.skip(!CU_COLOANE, 'Cere PARCELE_SIMULAT=1 sau PARCELE_MIGRAT=1.')
  erori.length = 0
  await page.setViewportSize(TELEFON_MIC)
  await mergi(`/parcele/${parcela.id}`)
  await page.getByRole('button', { name: `Cât estimezi în ${AN}?` }).click()
  const foaie = page.getByRole('dialog', { name: `Cât estimezi în ${AN}?` })
  await foaie.getByRole('textbox', { name: 'total kg' }).fill('500')
  await captura('foaie-estimare')
  await inChenar('360 · foaia estimării')
  await foaie.getByRole('button', { name: 'Salvează', exact: true }).click()
  const card = page.locator('[data-estimare]')
  await expect(card).toContainText('din ~500 kg')
  await card.scrollIntoViewIfNeeded()
  await captura('fisa-cu-estimare')
  await inChenar('360 · fișa cu estimare')

  await mergi('/recoltari')
  await expect(page.locator('[data-estimare]')).toContainText('din ~500 kg')
  await captura('recoltari-estimare')
  await inChenar('360 · Recoltări cu estimare')

  await mergi('/dashboard')
  if (await page.getByRole('heading', { name: 'De făcut azi' }).isVisible()) {
    await expect(page.locator('[data-estimare]')).toContainText('din ~500 kg')
    await page.locator('[data-estimare]').scrollIntoViewIfNeeded()
    await captura('acasa-estimare')
  } else {
    console.log('[parcele-44] Acasă e în extrasezon în acest demo: rândul estimării nu se arată (cum cere planul).')
  }

  await mergi('/rapoarte')
  await expect(page.getByText(/din ~500 kg/).first()).toBeVisible()
  await page.setViewportSize(TELEFON)
  expect(erori, erori.join('\n')).toEqual([])
})

test('parcela pe cheltuială', async () => {
  test.skip(!CU_COLOANE, 'Cere PARCELE_SIMULAT=1 sau PARCELE_MIGRAT=1.')
  erori.length = 0
  await page.setViewportSize(TELEFON_MIC)
  await mergi(`/cheltuieli?openForm=1&suma=120&data=${aziRo()}&categorie=Electricitate`)
  const foaie = page.getByRole('dialog').first()
  await foaie.getByRole('button', { name: 'Pe parcelă (opțional)' }).click()
  await foaie.getByRole('radio', { name: new RegExp(literal(parcela.nume)) }).click()
  await expect(foaie.getByRole('button', { name: new RegExp(`Parcela: ${literal(parcela.nume)}`) })).toBeVisible()
  await captura('cheltuiala-pe-parcela')
  await inChenar('360 · cheltuiala pe parcelă')
  await foaie.getByRole('button', { name: /^Salvează 120/ }).click()
  await expect(foaie.getByRole('heading', { name: /Salvat|Notat|Gata/ }).first()).toBeVisible()
  await page.setViewportSize(TELEFON)
  expect(erori, erori.join('\n')).toEqual([])
})

test('profit pe parcele, pe ani: comutatorul nu schimbă totalul', async () => {
  erori.length = 0
  await mergi('/rapoarte')
  await page.getByRole('button', { name: /Profit pe parcele, pe ani/ }).click()
  await page.waitForURL(/\/rapoarte\/parcele/)
  const ani = page.getByRole('group', { name: 'Anul' })
  await expect(ani.getByRole('button', { name: String(AN - 1) })).toBeVisible()
  const comutator = page.getByRole('tablist', { name: 'Împarte comunele după' })
  await expect(comutator.getByRole('tab', { name: 'Nu' })).toHaveAttribute('aria-selected', 'true')

  const total = page.getByText(`Total ${AN}`, { exact: true }).locator('xpath=..')
  const inainte = (await total.textContent())?.trim()
  await captura('rapoarte-parcele')
  for (const dupa of ['Suprafață', 'Plante']) {
    await comutator.getByRole('tab', { name: dupa }).click()
    await expect(page.getByText('Comune, neîmpărțite pe parcele')).toHaveCount(0)
    expect((await total.textContent())?.trim(), `totalul cu comunele după ${dupa}`).toBe(inainte)
  }
  await captura('rapoarte-parcele-impartite')
  await comutator.getByRole('tab', { name: 'Nu' }).click()

  if (CU_COLOANE) {
    await page.getByRole('button', { name: new RegExp(`^${literal(parcela.nume)}: rezultat`) }).click()
    const calcul = page.getByRole('dialog')
    await expect(calcul.getByText('Alte cheltuieli pe parcelă').locator('xpath=..')).toContainText('120')
    await captura('calcul-parcela')
    await page.keyboard.press('Escape')
  }

  await ani.getByRole('button', { name: String(AN - 1) }).click()
  const rand = page.getByRole('button', { name: new RegExp(`^${literal(parcela.nume)}: rezultat`) })
  await expect(rand).toContainText('40 kg')

  await page.setViewportSize(TELEFON_MIC)
  await rand.click()
  await expect(page.getByRole('dialog').getByText('Recoltat', { exact: true }).locator('xpath=..')).toContainText('40 kg')
  await inChenar('360 · calculul parcelei')
  await page.keyboard.press('Escape')
  await inChenar('360 · profit pe parcele')
  await captura('rapoarte-parcele-an-trecut')
  await page.setViewportSize(TELEFON)
  expect(erori, erori.join('\n')).toEqual([])
})

test('„Anii” pe fișă și „Pe parcele” în raportul anual', async () => {
  erori.length = 0
  await page.setViewportSize(TELEFON_MIC)
  await mergi(`/parcele/${parcela.id}`)
  await page.getByRole('radio', { name: 'Sezon' }).or(page.getByRole('tab', { name: 'Sezon' })).click()
  const anii = page.locator('[data-anii]')
  await expect(anii).toContainText(String(AN - 1))
  await anii.scrollIntoViewIfNeeded()
  await captura('fisa-anii')
  await inChenar('360 · fișa, anii')

  await mergi('/rapoarte/anual')
  const sectiune = page.getByRole('region', { name: 'Pe parcele' })
  await expect(sectiune).toBeVisible()
  await sectiune.scrollIntoViewIfNeeded()
  await captura('anual-pe-parcele')
  await inChenar('360 · raport anual')
  await page.setViewportSize(TELEFON)
  expect(erori, erori.join('\n')).toEqual([])
})

test('desktop 1440 × 900: pagina pe ani, fișa, Recoltări și raportul', async () => {
  erori.length = 0
  await page.setViewportSize(DESKTOP)
  const probleme: string[] = []
  const masoara = async (nume: string) => {
    await captura(nume)
    const iesit = await cautaTextIesit(page)
    if (iesit.length) probleme.push(descrieProbleme(`1440 · ${nume}`, iesit))
    const dense = await masoaraDensitate(page, 'pagina')
    if (dense.length) probleme.push(descrieIncalcari(`1440 · ${nume}`, null, dense))
  }

  await mergi('/rapoarte/parcele')
  await expect(page.getByRole('table', { name: `Profit pe parcele în ${AN}` })).toBeVisible()
  await expect(page.getByRole('table', { name: `Profit pe parcele în ${AN - 1}` })).toBeVisible()
  await masoara('rapoarte-parcele')

  await mergi(`/parcele/${parcela.id}`)
  const fisa = page.locator('[data-fisa="parcela"]')
  await expect(fisa.locator('[data-anii]')).toBeVisible()
  const panou = await fisa.evaluate((nod) => {
    let gazda: HTMLElement | null = nod.parentElement
    while (gazda && !['auto', 'scroll'].includes(getComputedStyle(gazda).overflowY)) gazda = gazda.parentElement
    return gazda ? { scroll: gazda.scrollHeight, client: gazda.clientHeight } : null
  })
  if (panou && panou.scroll > panou.client + 1) probleme.push(`fișa parcelei derulează: ${panou.scroll} > ${panou.client}`)
  await masoara('fisa-parcela')

  await mergi('/recoltari')
  await masoara('recoltari')
  await mergi('/rapoarte')
  await masoara('bani')
  await mergi('/rapoarte/anual')
  await page.getByRole('table', { name: /^Profit pe parcele/ }).scrollIntoViewIfNeeded()
  await masoara('anual-pe-parcele')

  expect(probleme, probleme.join('\n')).toEqual([])
  expect(erori, erori.join('\n')).toEqual([])
})
