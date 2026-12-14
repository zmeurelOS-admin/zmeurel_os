/**
 * Cele 5 exemple ale raportului 45: 2 facturi inventate și cele 3 fraze din prompt, prin rutele aplicației, dintr-un
 * demo nou. Nu apasă „Salvează”: scrie în demo doar contorul de limită.
 *
 *   node scripts/ai-45-exemple.mjs [adresa]             apeluri reale (serverul are nevoie de cheia Anthropic; local, și de AI_FERMA_SIMULATA=1)
 *   node scripts/ai-45-exemple.mjs [adresa] --simulat   fără apel la model, doar pentru capturi
 *
 * Capturile (360 și 1440 × 900) și răspunsurile reale ajung în `docs/redesign/capturi-45/`. Un răspuns real reușit nu
 * se mai cere o dată: la rulările următoare se redă din fișier.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { chromium } from '@playwright/test'

const argumente = process.argv.slice(2)
const SIMULAT = argumente.includes('--simulat')
const BASE = argumente.find((a) => !a.startsWith('--')) ?? 'http://localhost:3000'
const DOSAR = path.join(process.cwd(), 'docs', 'redesign', 'capturi-45')
const STARE = path.join(os.tmpdir(), 'caiet-ai-45-stare.json')
fs.mkdirSync(DOSAR, { recursive: true })

const doc = (continut) => `<!doctype html><meta charset="utf-8"><style>
body{font:15px Arial,sans-serif;margin:24px;width:780px;background:#fff;color:#111}
table{border-collapse:collapse;width:100%;margin-top:12px}td,th{border:1px solid #555;padding:5px 7px;text-align:right}
td:nth-child(2),th:nth-child(2){text-align:left}.r{text-align:right}.filigran{color:#b00;font-weight:bold;border:2px solid #b00;display:inline-block;padding:2px 8px}
</style><div class="filigran">EXEMPLU INVENTAT PENTRU TEST · FĂRĂ VALOARE</div>${continut}`

const FACTURI = {
  'factura-1': doc(`<h2>FACTURĂ seria AGX nr. 0451</h2><p><b>Furnizor:</b> AGRO EXEMPLU SRL, Suceava<br><b>Data:</b> 12.12.2026<br><b>Cumpărător:</b> Fermă demo</p>
<table><tr><th>Nr.</th><th>Denumirea produsului</th><th>U.M.</th><th>Cant.</th><th>Preț unitar fără TVA</th><th>Valoare fără TVA</th><th>TVA 21%</th></tr>
<tr><td>1</td><td>Fungicid Switch 62,5 WG 1 kg</td><td>buc</td><td>1</td><td>400,00</td><td>400,00</td><td>84,00</td></tr>
<tr><td>2</td><td>Îngr. NPK 20-20-20 sac 25 kg</td><td>sac</td><td>3</td><td>150,00</td><td>450,00</td><td>94,50</td></tr>
<tr><td>3</td><td>Insecticid Mospilan 20 SG 100 g</td><td>buc</td><td>5</td><td>30,00</td><td>150,00</td><td>31,50</td></tr></table>
<p class="r">Total fără TVA: 1.000,00 lei<br>Total TVA: 210,00 lei<br><b>TOTAL DE PLATĂ: 1.210,00 lei</b></p>`),
  'factura-2': doc(`<div style="font-family:'Courier New',monospace;width:420px;margin-top:12px">
<p style="text-align:center"><b>MAGAZIN EXEMPLU SRL</b><br>Str. Probei nr. 1, Fălticeni<br>BON FISCAL</p>
<p>2,000 BUC X 520,00<br><b>TOPAS 100 EC 5x1L</b> ..................... 1040,00<br>
2,000 BUC X 65,00<br><b>MERPAN 80 WDG 1KG</b> ..................... 130,00<br>
1,000 BUC X 35,00<br><b>TRANSPORT</b> ............................. 35,00<br>
<b>REDUCERE</b> ............................. -25,00</p>
<p><b>TOTAL LEI ............................. 1180,00</b><br>CARD ................................. 1180,00</p>
<p>BON NR. 1287 &nbsp; DATA 14.12.2026 &nbsp; ORA 10:42</p></div>`),
}

const FRAZE = {
  'fraza-1': 'azi Alex 40 kg, Paula 35 și Maria 28 la Maravilla',
  'fraza-2': 'ieri am stropit parcela 2 cu Switch 1 kg/ha și am cumpărat 3 saci de îngrășământ cu 450 lei',
  'fraza-3': 'am vândut 20 kg lui Ion cu 30 lei, a plătit cash, și 10 kg la poartă',
}

// ─── Răspunsurile simulate (`--simulat`) ───

const rand = (denumire, cantitate, unitate, faraTva, tva, cuTva) => ({
  denumire, cantitate, unitate, pret_unitar: null, valoare_fara_tva: faraTva, valoare_tva: tva, valoare_cu_tva: cuTva, neclar: false,
})
const factura = (furnizor, data, numar, fel, randuri, totaluri) => ({
  ok: true,
  factura: { fel, furnizor, data, numar, moneda: 'RON', randuri, total_fara_tva: null, total_tva: null, total: null, ...totaluri },
})
const propunere = (fel, text, peste) => ({
  fel, text, data: null, persoana: null, parcele: [], produse: [], cantitate: null, unitate: null, calitate: null,
  suma: null, suma_fel: null, plata: null, lucrare: null, nota: null, neclare: [], ...peste,
})
const fraza = (...propuneri) => ({ ok: true, taiate: false, propuneri })
const kg = (persoana, cantitate) => propunere('recoltare', `${persoana} ${cantitate}`, { persoana, cantitate, unitate: 'kg', parcele: ['Maravilla'] })
const IERI = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest' }).format(new Date(Date.now() - 86_400_000))

const SIMULATE = {
  'factura-1': factura('AGRO EXEMPLU SRL', '2026-12-12', 'AGX 0451', 'factura', [
    rand('Fungicid Switch 62,5 WG 1 kg', 1, 'buc', 400, 84, null),
    rand('Îngr. NPK 20-20-20 sac 25 kg', 3, 'sac', 450, 94.5, null),
    rand('Insecticid Mospilan 20 SG 100 g', 5, 'buc', 150, 31.5, null),
  ], { total_fara_tva: 1000, total_tva: 210, total: 1210 }),
  'factura-2': factura('MAGAZIN EXEMPLU SRL', '2026-12-14', '1287', 'bon', [
    rand('TOPAS 100 EC 5x1L', 2, 'buc', null, null, 1040),
    rand('MERPAN 80 WDG 1KG', 2, 'buc', null, null, 130),
    rand('TRANSPORT', 1, 'buc', null, null, 35),
    rand('REDUCERE', null, null, null, null, -25),
  ], { total: 1180 }),
  'fraza-1': fraza(kg('Alex', 40), kg('Paula', 35), kg('Maria', 28)),
  'fraza-2': fraza(
    propunere('tratament', 'ieri am stropit parcela 2 cu Switch 1 kg/ha', { data: IERI, parcele: ['parcela 2'], produse: [{ nume: 'Switch', doza: 1, doza_unitate: 'kg/ha' }] }),
    propunere('cheltuiala', 'am cumpărat 3 saci de îngrășământ cu 450 lei', { data: IERI, cantitate: 3, unitate: 'saci', suma: 450, suma_fel: 'neclar' }),
  ),
  'fraza-3': fraza(
    propunere('vanzare', 'am vândut 20 kg lui Ion cu 30 lei, a plătit cash', { persoana: 'Ion', cantitate: 20, unitate: 'kg', suma: 30, suma_fel: 'neclar', plata: 'cash' }),
    propunere('vanzare', '10 kg la poartă', { cantitate: 10, unitate: 'kg' }),
  ),
}

// ─── Fluxurile ───

const cale = (nume) => path.join(DOSAR, nume)
const salvat = (nume) => (fs.existsSync(cale(`${nume}.json`)) ? JSON.parse(fs.readFileSync(cale(`${nume}.json`), 'utf8')) : null)

async function demoNou(page) {
  await page.goto('/start', { waitUntil: 'load' })
  await page.getByRole('button', { name: /Încearcă o fermă demo/ }).click()
  await page.getByRole('button', { name: 'Pornește demo-ul' }).click()
  await page.waitForURL(/\/dashboard/, { timeout: 120_000 })
}

/** Simulat sau deja salvat: se redă. Altfel cererea merge la server (apel real) și se salvează dacă reușește. */
async function ruta(page, tipar, nume) {
  await page.unroute(tipar)
  const redat = SIMULAT ? { status: 200, corp: SIMULATE[nume] } : salvat(nume)
  if (redat) return page.route(tipar, (route) => route.fulfill({ status: redat.status, json: redat.corp }))
  await page.route(tipar, async (route) => {
    const start = Date.now()
    const raspuns = await route.fetch({ timeout: 60_000 })
    const corp = await raspuns.json().catch(() => null)
    console.log(nume, 'APEL REAL', raspuns.status(), `${Date.now() - start} ms`, JSON.stringify(corp))
    if (raspuns.status() === 200) fs.writeFileSync(cale(`${nume}.json`), `${JSON.stringify({ status: 200, ms: Date.now() - start, corp }, null, 2)}\n`)
    else process.exitCode = 1
    await route.fulfill({ response: raspuns, json: corp })
  })
}

const sufix = (latime) => `${SIMULAT ? '-simulat' : ''}-${latime}`

async function capturaFactura(page, nume, latime) {
  await ruta(page, '**/api/factura-din-poza', nume)
  await page.goto('/tratamente/magazie', { waitUntil: 'load' })
  await page.getByRole('button', { name: 'Am cumpărat' }).first().click()
  await page.getByRole('button', { name: /Din poză/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Factura din poză' })
  await dialog.locator('input[type="file"]').nth(1).setInputFiles(cale(`${nume}-document.jpg`))
  await dialog.getByRole('list', { name: 'Rândurile documentului' }).waitFor({ timeout: 60_000 })
  await page.waitForTimeout(800)
  await page.screenshot({ path: cale(`${nume}${sufix(latime)}.jpg`), type: 'jpeg', quality: 70 })
  console.log(nume, latime, (await dialog.innerText()).replace(/\n+/g, ' | '))
}

async function capturaFraza(page, nume, latime) {
  await ruta(page, '**/api/propuneri', nume)
  await page.goto('/propuneri', { waitUntil: 'load' })
  await page.evaluate(() => sessionStorage.clear())
  await page.reload({ waitUntil: 'load' })
  await page.getByLabel('Ce vrei să notezi?').fill(FRAZE[nume])
  await page.getByRole('button', { name: 'Citește' }).click()
  await page.locator('[data-propunere]').first().waitFor({ timeout: 60_000 })
  await page.waitForTimeout(800)
  await page.screenshot({ path: cale(`${nume}${sufix(latime)}.jpg`), type: 'jpeg', quality: 70, fullPage: true })
  console.log(nume, latime, (await page.locator('main').last().innerText()).replace(/\n+/g, ' | '))
}

const browser = await chromium.launch()
const comun = { baseURL: BASE, locale: 'ro-RO', timezoneId: 'Europe/Bucharest', serviceWorkers: 'block' }

const desen = await browser.newPage({ viewport: { width: 828, height: 100 } })
for (const [nume, html] of Object.entries(FACTURI)) {
  await desen.setContent(html)
  await desen.screenshot({ path: cale(`${nume}-document.jpg`), type: 'jpeg', quality: 85, fullPage: true })
}
await desen.close()

const telefon = await browser.newContext({ ...comun, viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, ...(fs.existsSync(STARE) ? { storageState: STARE } : {}) })
const page = await telefon.newPage()
await page.goto('/dashboard', { waitUntil: 'load' })
if (!new URL(page.url()).pathname.startsWith('/dashboard')) {
  await telefon.clearCookies()
  await demoNou(page)
}
await telefon.storageState({ path: STARE })

try {
  // Proba modelului implicit e primul apel: dacă nu răspunde, celelalte nu se mai fac.
  for (const nume of Object.keys(FACTURI)) await capturaFactura(page, nume, 360)
  for (const nume of Object.keys(FRAZE)) await capturaFraza(page, nume, 360)

  const desktop = await browser.newContext({ ...comun, viewport: { width: 1440, height: 900 }, storageState: STARE })
  const mare = await desktop.newPage()
  for (const nume of Object.keys(FACTURI)) await capturaFactura(mare, nume, 1440)
  for (const nume of Object.keys(FRAZE)) await capturaFraza(mare, nume, 1440)
} catch (error) {
  console.error(error.message.split('\n')[0])
  process.exitCode = 1
}
await browser.close()
