/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Promptul 55, §2: ce vede în ianuarie o fermă cu date doar din 2026. Se scrie doar în demo-ul nou creat aici.
 *   CEAS_ZI=2026-10-20 node docs/redesign/ianuarie/ferma-2026.cjs creeaza <dosar>   demo nou + rânduri din toamna 2026
 *   CEAS_ZI=2027-01-15 node docs/redesign/ianuarie/ferma-2026.cjs vezi <dosar>      textele și capturile ecranelor
 * Cere `npm run build`. Serverul pornește și se oprește singur (CEAS_PORT, implicit 3070).
 */
const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { chromium, devices } = require('@playwright/test')
const { scriptBrowser } = require('./ceas.cjs')

const [, , fel, dosar] = process.argv
const RADACINA = path.join(__dirname, '../../..')
const PORT = Number(process.env.CEAS_PORT ?? 3070)
const BAZA = `http://localhost:${PORT}`
const FERMA_PROTEJATA = '99485d6b-f186-49db-a379-bb9a12d34968'
const STARE = path.join(dosar, 'stare.json')
const OPTIUNI = { locale: 'ro-RO', timezoneId: 'Europe/Bucharest', serviceWorkers: 'block' }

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

async function creeaza(browser) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], ...OPTIUNI })
  await ctx.addInitScript(scriptBrowser)
  const page = await ctx.newPage()
  let rest = null
  page.on('request', (r) => {
    const antete = r.headers()
    if (r.url().includes('/rest/v1/') && /^Bearer ey/.test(antete.authorization ?? '')) rest = { baza: r.url().split('/rest/v1/')[0], apikey: antete.apikey, authorization: antete.authorization }
  })
  await page.goto(`${BAZA}/start`, { waitUntil: 'load' })
  await page.getByRole('button', { name: /Încearcă o fermă demo/ }).click()
  await page.getByRole('button', { name: 'Pornește demo-ul' }).click()
  await page.waitForURL(/\/dashboard/, { timeout: 90_000 })
  await page.waitForLoadState('networkidle').catch(() => undefined)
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
  const parcele = Object.fromEntries((await cere('GET', `parcele?select=id,nume_parcela&tenant_id=eq.${ferma}`)).map((p) => [p.nume_parcela, p.id]))
  const clienti = await cere('GET', `clienti?select=id,nume_client&tenant_id=eq.${ferma}&order=id_client`)
  const t = { tenant_id: ferma }
  await cere('PATCH', `configurari_parcela_sezon?tenant_id=eq.${ferma}&parcela_id=eq.${parcele.Maravilla}&an=eq.2026`, { estimare_kg: 400 })
  await cere('PATCH', `configurari_parcela_sezon?tenant_id=eq.${ferma}&parcela_id=eq.${parcele['Delniwa Nord']}&an=eq.2026`, { estimare_kg: 600 })
  await cere('POST', 'stadii_fenologice_parcela', [{ ...t, parcela_id: parcele['Delniwa Nord'], an: 2026, stadiu: 'repaus_vegetativ', data_observata: '2026-11-24', sursa: 'manual' }])
  const butasi = (id, comanda, livrare, status, buc, avans) => ({ ...t, id_vanzare_butasi: id, data: comanda, data_comanda: comanda, data_livrare_estimata: livrare, client_id: clienti[0].id, soi_butasi: 'Delniwa', cantitate_butasi: buc, pret_unitar_lei: 5, total_lei: buc * 5, avans_suma: avans, status })
  await cere('POST', 'vanzari_butasi', [butasi('B55-1', '2026-11-10', '2027-03-01', 'noua', 200, 300), butasi('B55-2', '2026-11-15', '2026-12-05', 'livrata', 100, 500), butasi('B55-3', '2026-03-10', '2026-04-10', 'noua', 50, 0)])
  const vanzare = (id, data, kg, status, incasare) => ({ ...t, id_vanzare: id, data, client_id: clienti[1].id, cantitate_kg: kg, pret_lei_kg: 30, status_plata: status, data_incasare: incasare })
  await cere('POST', 'vanzari', [vanzare('V55-1', '2026-12-10', 10, 'neplatit', null), vanzare('V55-2', '2026-12-20', 5, 'platit', '2026-12-20')])
  const comanda = (comandata, livrare, kg) => ({ ...t, client_id: clienti[2].id, data_comanda: comandata, data_livrare: livrare, cantitate_kg: kg, pret_per_kg: 30, total: kg * 30, status: 'confirmata' })
  await cere('POST', 'comenzi', [comanda('2026-12-28', '2026-12-30', 4), comanda('2026-12-29', '2027-01-20', 6)])
  const [aplicare] = await cere('POST', 'aplicari_tratament', [{ ...t, parcela_id: parcele.Maravilla, status: 'aplicata', data_aplicata: '2026-12-30T07:00:00Z', metoda_aplicare: 'foliar', tip_interventie: 'protectie', sursa: 'manuala', produs_nume_manual: 'Cupru (exemplu)' }])
  if (aplicare) await cere('POST', 'aplicari_tratament_produse', [{ ...t, aplicare_id: aplicare.id, ordine: 1, produs_nume_manual: 'Cupru (exemplu)', produs_nume_snapshot: 'Cupru (exemplu)', tip_snapshot: 'fungicid', phi_zile_snapshot: 21 }])
  await ctx.storageState({ path: STARE })
  fs.writeFileSync(path.join(dosar, 'parcele.json'), JSON.stringify(parcele))
  console.log('Demo creat.')
}

async function vezi(browser) {
  const parcele = JSON.parse(fs.readFileSync(path.join(dosar, 'parcele.json'), 'utf8'))
  const ecrane = {
    acasa: '/dashboard', rapoarte: '/rapoarte', anual: '/rapoarte/anual', 'anual-2026': '/rapoarte/anual?an=2026', registru: '/rapoarte/registru', 'profit-parcele': '/rapoarte/parcele',
    parcele: '/parcele', 'fisa-maravilla': `/parcele/${parcele.Maravilla}`, 'fisa-nord': `/parcele/${parcele['Delniwa Nord']}`,
    aplicari: '/tratamente', plan: '/tratamente?tab=plan', capcane: '/tratamente?tab=capcane', analize: '/tratamente?tab=analize', magazie: '/tratamente/magazie',
    stocuri: '/stocuri', butasi: '/vanzari-butasi', recoltari: '/recoltari', comenzi: '/comenzi', vanzari: '/vanzari', culegatori: '/culegatori', clienti: '/clienti', cheltuieli: '/cheltuieli', lucrari: '/lucrari',
  }
  for (const [nume, ecran] of [['telefon', devices['Pixel 7']], ['desktop', { viewport: { width: 1440, height: 900 } }]]) {
    const ctx = await browser.newContext({ ...ecran, ...OPTIUNI, storageState: STARE })
    await ctx.addInitScript(scriptBrowser)
    const page = await ctx.newPage()
    const texte = []
    for (const [cheie, cale] of Object.entries(ecrane)) {
      await page.goto(BAZA + cale, { waitUntil: 'load' })
      await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => undefined)
      await page.waitForTimeout(500)
      const ia = async (eticheta) => {
        await page.screenshot({ path: path.join(dosar, `${nume}-${eticheta}.png`), fullPage: nume === 'telefon' })
        texte.push(`\n##### ${eticheta} (${cale})\n${(await page.locator('main').first().innerText().catch(() => page.locator('body').innerText())).replace(/\n{2,}/g, '\n')}`)
      }
      await ia(cheie)
      if (cheie.startsWith('fisa') && nume === 'telefon') {
        const fila = page.getByRole('tab', { name: 'Sezon' }).or(page.getByRole('radio', { name: 'Sezon' }))
        if (await fila.count()) {
          await fila.first().click()
          await page.waitForTimeout(1500)
          await ia(`${cheie}-sezon`)
        }
      }
    }
    fs.writeFileSync(path.join(dosar, `${nume}.txt`), texte.join('\n'))
    await ctx.storageState({ path: STARE })
    await ctx.close()
  }
}

async function main() {
  fs.mkdirSync(dosar, { recursive: true })
  const server = await porneste()
  const browser = await chromium.launch()
  try {
    await (fel === 'creeaza' ? creeaza(browser) : vezi(browser))
  } finally {
    await browser.close()
    server.kill()
  }
}

main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
