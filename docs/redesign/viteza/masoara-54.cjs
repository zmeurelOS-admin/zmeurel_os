// Măsurătoarea promptului 54 (§3): un demo nou, o singură pagină deschisă, pe build local; doar citește ecranele.
//   npm run build ; npx next start            (într-un terminal)
//   node docs/redesign/viteza/masoara-54.cjs <iesire.json> [runde]
// Cu RECE=1: doar Magazia, Capcane și Analize, fiecare după 45 s de liniște.
// „proxy” = cererile către aplicație care trec prin `src/proxy.ts` (paginile, preîncărcările RSC și rutele /api).
// „date” = cererile de la browser la Supabase și la /api, fără statistică; „ultima” = când se termină ultima.
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('fs')
const { chromium } = require('@playwright/test')
const OUT = process.argv[2], RUNDE = Number(process.argv[3] || 2), RECE = process.env.RECE === '1'
const BASE = 'http://localhost:3000'
const TOATE = [
  ['Magazia', '/tratamente/magazie'],
  ['Capcane', '/tratamente?tab=capcane'],
  ['Analize', '/tratamente?tab=analize'],
  ['Aplicari', '/tratamente'],
  ['Acasa', '/dashboard'],
  ['Comenzi', '/comenzi'],
  ['Recoltari', '/recoltari'],
]
const ECRANE = RECE ? TOATE.slice(0, 3) : TOATE
// Aceeași excepție ca `config.matcher` din proxy.
const FARA_PROXY = /^\/(_next\/(static|image)|favicon\.ico|apple-icon|manifest\.(webmanifest|json)|sw\.js|push-handlers\.js|service-worker\.js|workbox-.*\.js|icons\/)|\.(js|map|svg|png|jpg|jpeg|gif|webp)$/
const local = (u) => new URL(u).host.startsWith('localhost')
const scurt = (u, m) => {
  const x = new URL(u)
  if (local(u)) return `${m} app ${x.pathname}${x.searchParams.has('_rsc') ? ' (rsc)' : ''}`
  return `${m} ${x.pathname.replace('/rest/v1/', '')}`
}
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 412, height: 839 }, locale: 'ro-RO', timezoneId: 'Europe/Bucharest', isMobile: true, hasTouch: true, serviceWorkers: 'block' })
  const page = await ctx.newPage()
  const rez = []
  try {
    await page.goto(BASE + '/start', { waitUntil: 'load' })
    await page.getByRole('button', { name: /Încearcă o fermă demo/ }).click()
    await page.getByRole('button', { name: 'Pornește demo-ul' }).click()
    await page.waitForURL(/\/dashboard/, { timeout: 90000 })
    await page.waitForTimeout(8000)
    let reqs = []
    let t0 = 0
    page.on('request', (r) => {
      const u = r.url()
      const alApp = local(u) && !FARA_PROXY.test(new URL(u).pathname)
      if (alApp || /supabase\.co/.test(u)) reqs.push({ r, n: scurt(u, r.method()), q: u, s: Date.now() - t0, proxy: alApp })
    })
    const gata = (r) => { const x = reqs.find((y) => y.r === r); if (x) x.e = Date.now() - t0 }
    page.on('requestfinished', gata)
    page.on('requestfailed', gata)
    for (let k = 0; k < RUNDE; k++) for (const [nume, cale] of ECRANE) {
      await page.mouse.move(0, 0) // pe telefon nu există cursor; rămas peste un link, l-ar preîncărca
      await page.goto('about:blank')
      if (RECE) await page.waitForTimeout(45000)
      reqs = []; t0 = Date.now()
      const resp = await page.goto(BASE + cale, { waitUntil: 'commit' })
      const html = Date.now() - t0
      // liniște = nicio cerere în zbor 1,5 s, dar cel puțin 6 s, ca să se vadă și preîncărcările
      let linie = Date.now()
      while (Date.now() - t0 < 30000) {
        await page.waitForTimeout(50)
        if (reqs.some((x) => x.e === undefined)) linie = Date.now()
        if (Date.now() - linie > 1500 && Date.now() - t0 > 6000) break
      }
      const date = reqs.filter((x) => (!x.proxy || x.n.includes('app /api/')) && !/analytics_events|app \/api\/(erori|masurare|analytics)/.test(x.n))
      const ultima = Math.max(0, ...date.map((x) => x.e ?? 0))
      const proxy = reqs.filter((x) => x.proxy).length
      const d = {}
      for (const x of date) d[x.q] = (d[x.q] || 0) + 1
      rez.push({
        k, nume, cod: resp && resp.status(), html, ultima, date: date.length, proxy,
        dubluri: Object.entries(d).filter(([, n]) => n > 1).map(([u, n]) => `${n}x ${scurt(u, '')}`),
        lista: reqs.map((x) => `${String(x.s).padStart(5)}-${String(x.e ?? '?').padStart(5)} ${x.n}`),
      })
      console.log(k, nume, 'html', html, 'date', date.length, 'proxy', proxy, 'ultima', ultima)
    }
  } finally {
    fs.writeFileSync(OUT, JSON.stringify(rez, null, 1))
    const r = await page.request.post(BASE + '/api/auth/sign-out', { headers: { origin: BASE, referer: BASE + '/dashboard' }, maxRedirects: 0 }).catch((e) => ({ status: () => String(e) }))
    console.log('iesire', r.status())
    await b.close()
  }
})().catch((e) => { console.error(e); process.exit(1) })
