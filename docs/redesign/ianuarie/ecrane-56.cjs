/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Promptul 56, §4: ecranele neprivite, cu ceasul mutat. Se scrie doar în demo-ul nou creat aici.
 *   CEAS_ZI=2026-10-20 node docs/redesign/ianuarie/ecrane-56.cjs creeaza <dosar de lucru>
 *   CEAS_ZI=2027-01-05 node docs/redesign/ianuarie/ecrane-56.cjs pas <dosar de lucru> <pas> [dosar capturi]
 * Pașii, în ordine: recoltare-decembrie, intrebare, plan, capcane-multe, extrasezon-stoc, extrasezon-butasi-stoc, extrasezon-butasi,
 * extrasezon-gol, capcane-una. Cere `npm run build`.
 */
const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { chromium, devices } = require('@playwright/test')
const { scriptBrowser } = require('./ceas.cjs')

const [, , fel, dosar, pas, capturi = path.join(__dirname, '../capturi-56')] = process.argv
const RADACINA = path.join(__dirname, '../../..')
const PORT = Number(process.env.CEAS_PORT ?? 3071)
const BAZA = `http://localhost:${PORT}`
const FERMA_PROTEJATA = '99485d6b-f186-49db-a379-bb9a12d34968'
const STARE = path.join(dosar, 'stare.json')
const OPTIUNI = { locale: 'ro-RO', timezoneId: 'Europe/Bucharest', serviceWorkers: 'block' }
const TELEFON = { viewport: { width: 360, height: 780 }, userAgent: devices['Pixel 7'].userAgent, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }
const DESKTOP = { viewport: { width: 1440, height: 900 } }

async function porneste() {
  const server = spawn(process.execPath, ['--require', path.join(__dirname, 'ceas.cjs'), 'node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], {
    cwd: RADACINA,
    env: { ...process.env, AI_FERMA_SIMULATA: '1' },
    stdio: 'ignore',
  })
  for (let i = 0; i < 60; i += 1) {
    if (await fetch(`${BAZA}/login`).then((r) => r.ok, () => false)) return server
    await new Promise((r) => setTimeout(r, 1000))
  }
  server.kill()
  throw new Error('Serverul n-a pornit.')
}

async function context(browser, optiuni, tema = 'light') {
  const ctx = await browser.newContext({ ...optiuni, ...OPTIUNI, colorScheme: tema, storageState: fs.existsSync(STARE) ? STARE : undefined })
  await ctx.addInitScript(scriptBrowser)
  await ctx.addInitScript((t) => {
    window.localStorage.setItem('caiet_nu_numara', '1')
    window.localStorage.setItem('theme', t)
  }, tema)
  return ctx
}

/** Sesiunea demo-ului, prinsă din cererile paginii; refuză orice altceva decât un cont demo și ferma lui. */
async function sesiuneDemo(page) {
  let rest = null
  page.on('request', (r) => {
    const antete = r.headers()
    if (r.url().includes('/rest/v1/') && /^Bearer ey/.test(antete.authorization ?? '')) rest = { baza: r.url().split('/rest/v1/')[0], apikey: antete.apikey, authorization: antete.authorization }
  })
  return async () => {
    if (!rest) throw new Error('Fără sesiune.')
    const cere = async (metoda, cale, corp) => {
      const r = await fetch(`${rest.baza}/rest/v1/${cale}`, {
        method: metoda,
        headers: { apikey: rest.apikey, authorization: rest.authorization, 'content-type': 'application/json', prefer: 'return=representation' },
        body: corp ? JSON.stringify(corp) : undefined,
      })
      const text = await r.text()
      if (!r.ok) console.log('REFUZAT', metoda, cale, text.slice(0, 300))
      return r.ok && text ? JSON.parse(text) : []
    }
    const jeton = JSON.parse(Buffer.from(rest.authorization.split('.')[1], 'base64url').toString('utf8'))
    if (!/@demo\.caietulfermei\.local$/.test(jeton.email)) throw new Error('Nu e demo: opresc.')
    const [{ tenant_id: ferma }] = await cere('GET', `profiles?select=tenant_id&id=eq.${jeton.sub}`)
    if (!ferma || ferma === FERMA_PROTEJATA) throw new Error('Nu e demo-ul nou: opresc.')
    return { cere, ferma }
  }
}

async function asezat(page) {
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => undefined)
  await page.waitForTimeout(600)
}

async function creeaza(browser) {
  fs.rmSync(STARE, { force: true })
  const ctx = await context(browser, TELEFON)
  const page = await ctx.newPage()
  await page.goto(`${BAZA}/start`, { waitUntil: 'load' })
  await page.getByRole('button', { name: /Încearcă o fermă demo/ }).click()
  await page.getByRole('button', { name: 'Pornește demo-ul' }).click()
  await page.waitForURL(/\/dashboard/, { timeout: 90_000 })
  await asezat(page)
  await ctx.storageState({ path: STARE })
  console.log('Demo creat.')
}

/** Capturile unui ecran: 360 și 1440 px, zi și noapte. `dupa` deschide ce e de deschis (fără să salveze). */
async function capteaza(browser, nume, cale, { dupa, latimi = [360, 1440] } = {}) {
  for (const latime of latimi) {
    for (const [tema, sufix] of [['light', 'zi'], ['dark', 'noapte']]) {
      const ctx = await context(browser, latime === 360 ? TELEFON : DESKTOP, tema)
      const page = await ctx.newPage()
      await page.goto(BAZA + cale, { waitUntil: 'load' })
      await asezat(page)
      if (dupa) {
        await dupa(page, latime)
        await asezat(page)
      }
      // La telefon, fereastra se înalță cât pagina, ca bara de jos să rămână jos în captură.
      if (latime === 360) {
        const inalt = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, ...[...document.querySelectorAll('main')].map((m) => m.scrollHeight + 190)))
        await page.setViewportSize({ width: 360, height: Math.min(Math.max(inalt, 780), 2000) })
        await page.waitForTimeout(400)
      }
      await page.screenshot({ path: path.join(capturi, `${nume}-${latime}-${sufix}.jpg`), type: 'jpeg', quality: 70 })
      const lat = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      if (lat > 0) console.log(`DEPĂȘEȘTE ${nume} ${latime} ${sufix}: ${lat} px`)
      await ctx.storageState({ path: STARE })
      await ctx.close()
    }
  }
}

/** O acțiune o singură dată (la 360 px), cu sesiunea pentru cereri. */
async function fa(browser, cale, actiune) {
  const ctx = await context(browser, TELEFON)
  const page = await ctx.newPage()
  const demo = await sesiuneDemo(page)
  await page.goto(BAZA + cale, { waitUntil: 'load' })
  await asezat(page)
  await actiune(page, demo)
  await asezat(page)
  await ctx.storageState({ path: STARE })
  await ctx.close()
}

const deschideGrup = async (page) => {
  await page.getByRole('button', { name: /Mai sunt montate\?/ }).first().click()
  await page.waitForURL(/\/tratamente\/capcane\//)
}

const PASI = {
  /** O recoltare din 30 decembrie, ca întrebarea de sezon să apară peste Anul Nou. */
  async 'recoltare-decembrie'(browser) {
    await fa(browser, '/dashboard', async (_page, demo) => {
      const { cere, ferma } = await demo()
      const [parcela] = await cere('GET', `parcele?select=id&tenant_id=eq.${ferma}&nume_parcela=eq.Delniwa%20Sud`)
      const [culegator] = await cere('GET', `culegatori?select=id&tenant_id=eq.${ferma}&limit=1`)
      const randuri = await cere('POST', 'recoltari', [
        { tenant_id: ferma, id_recoltare: 'R56-1', data: '2026-12-30', parcela_id: parcela.id, culegator_id: culegator.id, kg_cal1: 12, kg_cal2: 3, pret_lei_pe_kg_snapshot: 5, valoare_munca_lei: 75 },
      ])
      if (randuri.length !== 1) throw new Error('Recoltarea nu s-a scris.')
    })
  },
  async intrebare(browser) {
    await capteaza(browser, 'intrebare-extrasezon', '/dashboard')
  },
  async plan(browser) {
    await capteaza(browser, 'plan-tab', '/tratamente?tab=plan', { dupa: async (page) => page.getByText('Zmeură 2026').first().waitFor({ timeout: 60_000 }) })
    await capteaza(browser, 'plan-nou-din-anul-trecut', '/tratamente?tab=plan', {
      dupa: async (page) => {
        await page.getByRole('button', { name: /Fă planul pe/ }).first().click()
        await page.waitForTimeout(800)
      },
    })
  },
  async 'capcane-multe'(browser) {
    await capteaza(browser, 'capcane-multe-acasa', '/dashboard')
    await capteaza(browser, 'capcane-multe-tab', '/tratamente?tab=capcane')
    await capteaza(browser, 'capcane-grup', '/tratamente?tab=capcane', { dupa: deschideGrup })
  },
  async 'extrasezon-stoc'(browser) {
    await fa(browser, '/dashboard', async (page) => {
      await page.getByRole('button', { name: 'Da, începem' }).click()
      await page.getByText(/Rest de încasat/).first().waitFor()
    })
    await capteaza(browser, 'extrasezon-stoc', '/dashboard')
  },
  async 'extrasezon-butasi-stoc'(browser) {
    await fa(browser, '/dashboard', async (_page, demo) => {
      const { cere, ferma } = await demo()
      const [client] = await cere('GET', `clienti?select=id&tenant_id=eq.${ferma}&limit=1`)
      await cere('POST', 'vanzari_butasi', [
        { tenant_id: ferma, id_vanzare_butasi: 'B56-1', data: '2026-11-10', data_comanda: '2026-11-10', data_livrare_estimata: '2027-03-01', client_id: client.id, soi_butasi: 'Delniwa', cantitate_butasi: 200, pret_unitar_lei: 5, total_lei: 1000, avans_suma: 300, status: 'noua' },
      ])
    })
    await capteaza(browser, 'extrasezon-butasi-stoc', '/dashboard')
  },
  async 'extrasezon-butasi'(browser) {
    await fa(browser, '/dashboard', async (_page, demo) => {
      const { cere, ferma } = await demo()
      const randuri = await cere('POST', 'rpc/stoc_cal1_pe_cultura', { p_tenant_id: ferma })
      const peCultura = new Map()
      for (const r of randuri) peCultura.set(r.cultura, (peCultura.get(r.cultura) ?? 0) + (/recolt|ajust/.test(r.sursa) ? 1 : -1) * Number(r.kg))
      const [sumar] = await cere('POST', 'rpc/get_sellable_cal1_stock_summary', { p_tenant_id: ferma })
      console.log('stoc:', sumar?.disponibil_cal1_kg, JSON.stringify(randuri))
      if (Number(sumar?.disponibil_cal1_kg) > 0) {
        await cere('POST', 'rpc/create_ajustare_stoc', { p_tip: 'procesat', p_delta_kg: -Number(sumar.disponibil_cal1_kg), p_data: '2026-12-31', p_motiv: 'procesat (probă)' })
      }
    })
    await capteaza(browser, 'extrasezon-butasi', '/dashboard')
  },
  /** Pe alt demo, fără butași și cu stocul zero: „Rest de încasat” rămâne singura placă din rând. */
  async 'extrasezon-o-placa'(browser) {
    await fa(browser, '/dashboard', async (_page, demo) => {
      const { cere, ferma } = await demo()
      const [sumar] = await cere('POST', 'rpc/get_sellable_cal1_stock_summary', { p_tenant_id: ferma })
      await cere('POST', 'rpc/create_ajustare_stoc', { p_tip: 'procesat', p_delta_kg: -Number(sumar.disponibil_cal1_kg), p_data: '2026-12-31', p_motiv: 'procesat (probă)' })
    })
    await capteaza(browser, 'extrasezon-o-placa', '/dashboard')
  },
  async 'extrasezon-gol'(browser) {
    await fa(browser, '/dashboard', async (_page, demo) => {
      const { cere, ferma } = await demo()
      await cere('PATCH', `vanzari_butasi?tenant_id=eq.${ferma}&id_vanzare_butasi=eq.B56-1`, { status: 'anulata' })
    })
    await capteaza(browser, 'extrasezon-gol', '/dashboard')
  },
  async 'capcane-una'(browser) {
    for (let i = 0; i < 2; i += 1) {
      await fa(browser, '/tratamente?tab=capcane', async (page) => {
        // Pe un demo unde pasul a mai rulat, rămâne un singur grup și nu mai e nimic de scos.
        await page.getByRole('button', { name: /Mai sunt montate\?/ }).first().waitFor()
        if ((await page.getByRole('button', { name: /Mai sunt montate\?/ }).count()) < 2) return
        await deschideGrup(page)
        await asezat(page)
        await page.getByRole('button', { name: 'Scoate capcanele' }).first().click()
        await page.getByRole('button', { name: 'Da, le-am scos' }).click()
        await page.waitForTimeout(1500)
      })
    }
    await capteaza(browser, 'capcane-una-acasa', '/dashboard')
    await capteaza(browser, 'capcane-una-tab', '/tratamente?tab=capcane')
    await capteaza(browser, 'capcane-una-grup', '/tratamente?tab=capcane', { dupa: deschideGrup })
  },
}

async function main() {
  fs.mkdirSync(dosar, { recursive: true })
  fs.mkdirSync(capturi, { recursive: true })
  const server = await porneste()
  const browser = await chromium.launch()
  try {
    if (fel === 'creeaza') await creeaza(browser)
    else for (const nume of pas.split(',')) {
      console.log('—', nume)
      await PASI[nume](browser)
    }
  } finally {
    await browser.close()
    server.kill()
  }
}

main().catch((e) => {
  console.error(e.message.slice(0, 600))
  process.exitCode = 1
})
