/**
 * Ceasul mutat (promptul 55), doar pentru probe locale. Se încarcă cu `NODE_OPTIONS=--require <acest fișier>` și
 * `CEAS_ZI=AAAA-LL-ZZ`: în procesul Node (serverul `next start`, testele), „acum” cade în ziua cerută, la ora reală.
 *
 *  - Mutat: `new Date()` și `Date.now()` din server, din teste și din browser (`scriptBrowser`), deci și datele demo-ului
 *    (seed-ul rulează pe server).
 *  - Nemutat: baza (`now()`, `current_date`, `created_at`), tokenurile. Expirarea sesiunii primite de la Supabase se
 *    mută cu același decalaj, altfel aplicația ar crede mereu că a expirat.
 *  - Evenimentele de statistică nu pleacă: ar ajunge în producție cu zile din alt an.
 */
const ZI = process.env.CEAS_ZI || ''
const MS_ZI = 86_400_000

function decalajMs(zi = ZI) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(zi)) return 0
  const azi = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest' }).format(new Date())
  return Math.round((Date.parse(`${zi}T12:00:00Z`) - Date.parse(`${azi}T12:00:00Z`)) / MS_ZI) * MS_ZI
}

/** Rulează și în Node, și în browser (trimisă ca text): fără nimic din afara ei. */
function mutaCeasul(decalaj) {
  const g = globalThis
  if (g.__ceasMutat || !decalaj) return
  g.__ceasMutat = decalaj
  const Real = g.Date
  const acum = () => Real.now() + decalaj
  g.Date = new Proxy(Real, {
    construct: (tinta, args, nou) => Reflect.construct(tinta, args.length === 0 ? [acum()] : args, nou),
    apply: () => new Real(acum()).toString(),
    get: (tinta, cheie, receptor) => (cheie === 'now' ? acum : Reflect.get(tinta, cheie, receptor)),
  })
  const fetchReal = g.fetch
  if (!fetchReal) return
  g.fetch = async function (intrare, optiuni) {
    const url = String(typeof intrare === 'string' ? intrare : (intrare && intrare.url) || intrare)
    if (/\/rest\/v1\/analytics_events|\/api\/masurare|\/api\/erori-client/.test(url)) return new Response(null, { status: 204 })
    const raspuns = await fetchReal.call(g, intrare, optiuni)
    if (!/\/auth\/v1\/(token|signup|verify)/.test(url) || !raspuns.ok) return raspuns
    const corp = await raspuns.clone().json().catch(() => null)
    if (!corp || typeof corp.expires_at !== 'number') return raspuns
    corp.expires_at += Math.round(decalaj / 1000)
    const antete = new Headers(raspuns.headers)
    antete.delete('content-encoding')
    antete.delete('content-length')
    return new Response(JSON.stringify(corp), { status: raspuns.status, headers: antete })
  }
}

const decalaj = decalajMs()
module.exports = { decalaj, scriptBrowser: `(${mutaCeasul.toString()})(${decalaj})` }
mutaCeasul(decalaj)
