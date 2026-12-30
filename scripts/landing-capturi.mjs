/**
 * Capturile reale pentru prima pagină (promptul 31, refăcute la 52): un demo NOU „Fructe de pădure”, creat din
 * `/start` (ca un om), la lățime de telefon (390 px, 2×), zi, arătat ca într-o zi de sezon.
 *
 * Cum arată o zi de vară în orice lună: ceasul browserului stă pe 14 iulie, ora 10, iar datele din răspunsurile bazei
 * sunt mutate cu tot atâtea zile. Baza și serverul rămân pe azi, iar nimic mutat nu se scrie înapoi. În demo-ul lui
 * scriptul adaugă doar câteva recoltări de azi. Cifrele (kg, lei) sunt cele calculate de aplicație.
 *
 * Rulare (serverul local pornit, de preferat `npm run build` + `npx next start -p 3000`):
 *   node scripts/landing-capturi.mjs            # http://localhost:3000
 *   BASE_URL=http://localhost:3001 node scripts/landing-capturi.mjs
 *
 * Ieșire: `public/landing/captura-<pagina>.webp` (Acasă, Recoltări, Comenzi, Tratamente, Stocuri, Parcele).
 * Atenție: serverul local folosește baza de producție; scriptul nu atinge nimic în afara demo-ului creat.
 */
import { chromium } from '@playwright/test'
import sharp from 'sharp'

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000'
const PAGINI = [
  ['acasa', '/dashboard'],
  ['recoltari', '/recoltari'],
  ['comenzi', '/comenzi'],
  ['tratamente', '/tratamente'],
  ['stocuri', '/stocuri'],
  ['parcele', '/parcele'],
]

/** Ferma lui Andrei: nu se atinge niciodată. */
const FERMA_PROTEJATA = '99485d6b-f186-49db-a379-bb9a12d34968'
const DOMENII_DEMO = ['@demo.caietulfermei.local']

const AZI = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest' }).format(new Date())
const AN = AZI.slice(0, 4)
const ZIUA = `${AN}-07-14`

const laPranz = (zi) => Date.parse(`${zi}T12:00:00Z`)
const zileIntre = (de, pana) => Math.round((laPranz(pana) - laPranz(de)) / 86_400_000)
const adauga = (zi, zile) => new Date(laPranz(zi) + zile * 86_400_000).toISOString().slice(0, 10)
const DECALAJ = zileIntre(ZIUA, AZI)
const ZI_ISO = /^(\d{4}-\d{2}-\d{2})(?=$|[T ])/

/** Se mută doar zilele din jurul zilei reale; cele puse de demo vara (culesul, analizele) rămân unde sunt. */
const inJurul = (zi, centru) => {
  const zile = zileIntre(centru, zi)
  return zile >= -150 && zile <= 60
}
const spreVara = (zi) => (inJurul(zi, AZI) ? adauga(zi, -DECALAJ) : zi)

function muta(valoare) {
  if (typeof valoare === 'string') return valoare.replace(ZI_ISO, (zi) => spreVara(zi))
  if (Array.isArray(valoare)) return valoare.map(muta)
  if (valoare && typeof valoare === 'object') {
    return Object.fromEntries(Object.entries(valoare).map(([cheie, v]) => [cheie, muta(v)]))
  }
  return valoare
}

/** Recoltările din demo sunt pe 58 de zile: se strâng între 22 iunie și 13 iulie. Cele de azi rămân „azi”. */
function ziRecoltare(zi) {
  const inUrma = zileIntre(AZI, zi)
  if (inUrma >= 0) return ZIUA
  const strans = Math.round(((inUrma + 58) / 56) * 21)
  return adauga(`${AN}-06-22`, Math.min(21, Math.max(0, strans)))
}

/** Ce se schimbă în plus față de mutarea datelor, pe tabel. `brute` = rândurile cu datele reale. */
const POTRIVIRI = {
  recoltari: (rand, brut) => (brut.data ? { ...rand, data: ziRecoltare(brut.data) } : rand),
  comenzi: (rand, brut) => {
    // Comenzile deschise din demo au livrarea trecută: azi, mâine, poimâine.
    if (!['noua', 'confirmata'].includes(brut.status)) return rand
    const pas = zileIntre(AZI, brut.data_livrare) % 3
    const livrare = adauga(ZIUA, (pas + 3) % 3)
    return { ...rand, data_livrare: livrare, data_comanda: adauga(livrare, -2) }
  },
  // „Recoltare” pe lăstarii de anul 2, „Înflorit” pe cei de anul 1; stadiul fără cohortă trece la anul 2.
  stadii_fenologice_parcela: (rand) =>
    rand.cohort === 'primocane' ? { ...rand, stadiu: 'inflorit' } : { ...rand, stadiu: 'maturitate', cohort: 'floricane' },
  capcane_montate: (rand) => ({
    ...rand,
    data_urmatoarea_verificare: rand.data_urmatoarea_verificare <= ZIUA ? adauga(ZIUA, 1) : rand.data_urmatoarea_verificare,
    data_schimb_atractant: rand.data_schimb_atractant ? adauga(ZIUA, -2) : rand.data_schimb_atractant,
  }),
}

function rescrie(tabel, brut) {
  const potrivire = POTRIVIRI[tabel]
  if (!potrivire) return muta(brut)
  const unul = (rand) => potrivire(muta(rand), rand)
  return Array.isArray(brut) ? brut.map(unul) : unul(brut)
}

/** Ce nu are voie să apară în capturi: firme reale și forma greșită „Zmeure” (demo-urile create înainte le au). */
const INTERZISE = [/Mega Image/, /Selgros/, /Zmeure(?![a-zăâîșț])/]

/** Prognoza e fixă: o zi bună de stropit, trei zile fără ploaie. */
const METEO = {
  available: true,
  source: 'cache',
  current: { temp: 24, icon: '01d', description: 'cer senin', windSpeed: 2, humidity: 55 },
  forecastTomorrow: { tempMin: 15, tempMax: 27, icon: '01d', pop: 0, furtuni: [] },
  spray: { canSpray: true },
  forecastZile: [1, 2, 3].map((n) => ({ zi: adauga(ZIUA, n), tempMin: 14 + n, tempMax: 25 + n, ploaieMm: 0, vantMaxKmh: 8 + n, icon: '01d' })),
}

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 390, height: 780 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ro-RO',
  timezoneId: 'Europe/Bucharest',
  colorScheme: 'light',
  // Service workerul reîncarcă pagina la prima instalare: îl oprim, ca navigările să nu se calce.
  serviceWorkers: 'block',
})
// Capturile nu se numără ca vizite, iar bannerul de notificări nu apare peste ele.
await context.addInitScript(() => {
  try {
    window.localStorage.setItem('caiet_nu_numara', '1')
    window.localStorage.setItem('caiet_push_prompt_dismissed_at', String(Date.now()))
  } catch {}
})
const page = await context.newPage()

/** Sesiunea din cookie-ul Supabase, ca să se verifice că e un cont demo. */
async function sesiune() {
  const bucati = (await context.cookies())
    .filter((c) => /^sb-.*-auth-token(\.\d+)?$/.test(c.name))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))
  let valoare = bucati.map((c) => decodeURIComponent(c.value)).join('')
  if (valoare.startsWith('base64-')) valoare = Buffer.from(valoare.slice(7), 'base64').toString('utf8')
  const citit = JSON.parse(valoare)
  return { id: citit.user.id, email: String(citit.user.email).toLowerCase() }
}

try {
  // Adresa bazei și cheia publică se iau din cererile aplicației.
  let baza = null
  let antete = null
  page.on('request', (cerere) => {
    const url = new URL(cerere.url())
    const h = cerere.headers()
    if (url.pathname.startsWith('/rest/v1/') && h.apikey && h.authorization) {
      baza = url.origin
      antete = { 'content-type': 'application/json', apikey: h.apikey, authorization: h.authorization }
    }
  })

  await page.goto(`${BASE_URL}/start`, { waitUntil: 'load' })
  await page.getByRole('button', { name: /Încearcă o fermă demo/ }).click()
  await page.getByRole('button', { name: 'Pornește demo-ul' }).click()
  await page.waitForURL(/\/dashboard/, { timeout: 120_000, waitUntil: 'load' })
  await page.waitForLoadState('networkidle').catch(() => undefined)
  await page.waitForTimeout(2000)

  const cont = await sesiune()
  if (!DOMENII_DEMO.some((domeniu) => cont.email.endsWith(domeniu))) throw new Error('Nu e un cont demo: opresc.')
  if (!baza) throw new Error('Nu am prins cererile la bază: opresc.')
  const citeste = async (cale) => {
    const raspuns = await page.request.get(`${baza}/rest/v1/${cale}`, { headers: antete })
    if (!raspuns.ok()) throw new Error(`Citire eșuată (${raspuns.status()}): ${cale}`)
    return raspuns.json()
  }
  const [profil] = await citeste(`profiles?select=tenant_id&id=eq.${cont.id}`)
  const ferma = profil?.tenant_id
  if (!ferma || ferma === FERMA_PROTEJATA) throw new Error('Ferma nu e a demo-ului: opresc.')
  const [randFerma] = await citeste(`tenants?select=created_at&id=eq.${ferma}`)
  if (!randFerma || Date.now() - Date.parse(randFerma.created_at) > 15 * 60_000) throw new Error('Demo-ul nu e nou: opresc.')

  console.log(`Demo nou. Simulez ${ZIUA}, ora 10 (azi e ${AZI}; datele se mută cu ${DECALAJ} zile, doar în browser):`)
  console.log('  recoltările între 22 iunie și 13 iulie · comenzile deschise azi, mâine, poimâine · stadiile „Recoltare” / „Înflorit”')
  console.log('  următoarea verificare a capcanelor mâine · prognoza fixă · fără bannere și fără rândul de cont nou')

  const culegatori = await citeste(`culegatori?select=id&tenant_id=eq.${ferma}&order=id&limit=3`)
  const parcele = await citeste(`parcele?select=id,nume_parcela,rol&tenant_id=eq.${ferma}&rol=eq.comercial&order=nume_parcela`)
  const azi = [
    ['Delniwa Nord', 22, 2],
    ['Delniwa Sud', 18, 1],
    ['Maravilla', 14, 1],
  ]
  for (const [i, [nume, cal1, cal2]] of azi.entries()) {
    const parcela = parcele.find((rand) => rand.nume_parcela === nume)
    if (!parcela || !culegatori[i]) throw new Error(`Demo-ul nu are parcela „${nume}” sau destui culegători.`)
    const raspuns = await page.request.post(`${baza}/rest/v1/rpc/create_recoltare_idempotent`, {
      headers: antete,
      data: {
        p_client_sync_id: crypto.randomUUID(), p_data: AZI, p_parcela_id: parcela.id, p_culegator_id: culegatori[i].id,
        p_kg_cal1: cal1, p_kg_cal2: cal2, p_observatii: null, p_tenant_id: ferma,
      },
    })
    if (!raspuns.ok()) throw new Error(`Recoltarea de azi nu s-a salvat: ${await raspuns.text()}`)
  }

  await context.route(`${baza}/functions/v1/**`, async (route) => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: JSON.stringify(METEO) })
  })
  await context.route(`${baza}/rest/v1/**`, async (route) => {
    const cerere = route.request()
    // Dacă aplicația cere sau trimite o zi „de vară”, baza primește ziua reală.
    const inapoi = (text) => text.replace(/\d{4}-\d{2}-\d{2}/g, (zi) => (inJurul(zi, ZIUA) ? adauga(zi, DECALAJ) : zi))
    const raspuns = await route.fetch({ url: inapoi(cerere.url()), postData: cerere.postData() ? inapoi(cerere.postData()) : undefined })
    const text = await raspuns.text()
    if (!text || !String(raspuns.headers()['content-type']).includes('json')) return route.fulfill({ response: raspuns, body: text })
    const tabel = new URL(cerere.url()).pathname.split('/rest/v1/')[1]
    return route.fulfill({ response: raspuns, body: JSON.stringify(rescrie(tabel, JSON.parse(text))) })
  })
  await context.clock.setFixedTime(new Date(`${ZIUA}T10:00:00+03:00`))

  for (const [nume, ruta] of PAGINI) {
    await page.goto(`${BASE_URL}${ruta}`, { waitUntil: 'load' })
    await page.waitForLoadState('networkidle').catch(() => undefined)
    await page.waitForTimeout(2500)
    await page.addStyleTag({ content: '[data-banner], [data-sonner-toaster] { display: none !important }' })
    await page.evaluate(() => {
      const rand = [...document.querySelectorAll('button, a')].find((nod) => nod.textContent?.includes('Fă-ți contul tău'))
      if (rand) rand.style.display = 'none'
    })
    await page.waitForTimeout(300)
    const vizibil = await page.locator('body').innerText()
    const gresit = INTERZISE.find((model) => model.test(vizibil))
    if (gresit) throw new Error(`Pe „${nume}” apare ${gresit}: opresc.`)
    const png = await page.screenshot({ type: 'png' })
    await sharp(png).webp({ quality: 78 }).toFile(`public/landing/captura-${nume}.webp`)
    console.log(`✓ ${nume}`)
    if (process.env.ARATA_TEXT) console.log((await page.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 900))
  }
} finally {
  await context.unrouteAll({ behavior: 'ignoreErrors' }).catch(() => undefined)
  await page.request.post(`${BASE_URL}/api/auth/sign-out`, { headers: { origin: BASE_URL, referer: `${BASE_URL}/dashboard` }, maxRedirects: 0 }).catch(() => undefined)
  await browser.close()
}
