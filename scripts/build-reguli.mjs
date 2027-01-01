/**
 * Paza codului care merge local și cade pe Vercel (promptul 56, §1).
 *
 * Pe 1 ianuarie 2027, `/start` și ecranele din cont au răspuns 500: `next/dist/server/require-hook.js` trimite orice
 * `require` terminat în `.shared-runtime` spre alt fișier, care nu ajunsese în urma (`*.nft.json`) funcției. Local,
 * `next start` are tot `node_modules`, deci testele și build-ul au trecut.
 */
import { existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs'
import { createRequire, isBuiltin } from 'node:module'
import path from 'node:path'

const toateFisierele = (dosar) =>
  readdirSync(dosar, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? toateFisierele(path.join(dosar, e.name)) : [path.join(dosar, e.name)],
  )

const cuSlash = (cale) => cale.replace(/\\/g, '/')

// ─── Regula simplă: nimic din `next/dist` în `src/` ───────────────────────────

const IMPORT_NEXT_DIST = /(?:\bfrom\s*|\brequire\s*\(\s*|\bimport\s*\(\s*|\bimport\s+)(['"`])next\/dist(?:\/[^'"`]*)?\1/

export function importuriNextDist(radacina) {
  const src = path.join(radacina, 'src')
  return toateFisierele(src)
    .filter((f) => /\.(tsx?|jsx?|mjs|cjs)$/.test(f) && !/(__tests__|\.test\.|\.spec\.|[\\/]src[\\/]test[\\/])/.test(f))
    .flatMap((fisier) =>
      readFileSync(fisier, 'utf8')
        .split(/\r?\n/)
        .flatMap((linie, i) => (IMPORT_NEXT_DIST.test(linie) ? [`${cuSlash(path.relative(radacina, fisier))}:${i + 1}`] : [])),
    )
}

// ─── Verificarea urmelor ──────────────────────────────────────────────────────

/** Aceeași redirecționare ca `next/dist/server/require-hook.js` (testul verifică să nu se fi schimbat). */
export function cererePeRulare(cerere) {
  if (!cerere.endsWith('.shared-runtime')) return cerere
  return `next/dist/server/route-modules/pages/vendored/contexts/${path.posix.basename(cerere, '.shared-runtime')}`
}

const REQUIRE = /\brequire\((["'])([^"'\n]+)\1\)/g

/**
 * Pentru fiecare urmă din `.next/server`: ce `require` fac fișierele ei și lipsește din aceeași urmă. Nu se ține cont
 * de urmele serverului Next: modulul de pe 1 ianuarie era în ele, dar pe Vercel tot a lipsit.
 *
 * - `lipsa`: modulul există local, dar nu e în urmă (pe Vercel: 500).
 * - `nerezolvate`: nu există nici local (opționale, `sharp` pentru alte sisteme); doar se listează.
 * - `erori`: scriptul nu a putut verifica (urmă necitibilă, format nou).
 */
export function verificaUrme(radacina) {
  const server = path.join(radacina, '.next', 'server')
  const lipsa = new Map()
  const nerezolvate = new Set()
  const erori = []
  if (!existsSync(server)) return { urme: 0, lipsa, nerezolvate, erori: ['Nu există .next/server: rulează întâi `next build`.'] }

  // Aceleași fișiere apar în sute de urme: calea reală, existența și rezolvarea se cer o singură dată.
  const real = new Map()
  const caleReala = (f) => {
    if (!real.has(f)) real.set(f, existsSync(f) ? realpathSync(f) : null)
    return real.get(f) ?? f
  }
  const exista = (f) => (caleReala(f), real.get(f) !== null)
  const rezolvari = new Map()
  const rezolva = (fisier, tinta) => {
    const cheie = `${path.dirname(fisier)}\n${tinta}`
    if (!rezolvari.has(cheie)) {
      try {
        rezolvari.set(cheie, caleReala(createRequire(fisier).resolve(tinta)))
      } catch {
        rezolvari.set(cheie, null)
      }
    }
    return rezolvari.get(cheie)
  }
  const cereri = new Map()
  const cererileDin = (fisier) => {
    if (!cereri.has(fisier)) cereri.set(fisier, [...new Set([...readFileSync(fisier, 'utf8').matchAll(REQUIRE)].map((m) => m[2]))])
    return cereri.get(fisier)
  }

  const urme = toateFisierele(server).filter((f) => f.endsWith('.nft.json'))
  let gasite = 0
  for (const urma of urme) {
    const pagina = urma.slice(0, -'.nft.json'.length)
    const numePagina = cuSlash(path.relative(server, pagina))
    try {
      const continut = JSON.parse(readFileSync(urma, 'utf8'))
      if (continut.version !== 1 || !Array.isArray(continut.files)) throw new Error('format de urmă necunoscut')
      const fisiere = [pagina, ...continut.files.map((f) => path.resolve(path.dirname(urma), f))]
      const inUrma = new Set(fisiere.map(caleReala))
      for (const fisier of fisiere) {
        if (!/\.c?js$/.test(fisier) || !exista(fisier)) continue
        for (const cerere of cererileDin(fisier)) {
          gasite += 1
          const tinta = cererePeRulare(cerere)
          if (isBuiltin(tinta)) continue
          const rezolvat = rezolva(fisier, tinta)
          if (rezolvat === null) {
            nerezolvate.add(cerere)
            continue
          }
          if (inUrma.has(rezolvat)) continue
          const modul = cuSlash(path.relative(caleReala(radacina), rezolvat))
          if (!lipsa.has(modul)) lipsa.set(modul, { cerere, pagini: new Set() })
          lipsa.get(modul).pagini.add(numePagina)
        }
      }
    } catch (eroare) {
      erori.push(`${numePagina}: ${eroare.message}`)
    }
  }
  if (urme.length === 0) erori.push('Nicio urmă *.nft.json în .next/server: formatul build-ului s-a schimbat?')
  else if (gasite === 0) erori.push('Niciun `require` găsit în fișierele din urme: formatul build-ului s-a schimbat?')
  return { urme: urme.length, lipsa, nerezolvate, erori }
}

const PAGINI_AFISATE = 5

export function mesajLipsa(lipsa) {
  const blocuri = [...lipsa].map(([modul, { cerere, pagini }]) => {
    const toate = [...pagini].sort()
    const rest = toate.length - PAGINI_AFISATE
    return [
      `Modul: ${modul}`,
      `  cerut ca: ${cerere}`,
      `  pagini: ${toate.slice(0, PAGINI_AFISATE).join(', ')}${rest > 0 ? ` și încă ${rest}` : ''}`,
    ].join('\n')
  })
  return [
    '✖ Un modul cerut la rulare lipsește din urmele build-ului. Pe Vercel, paginile de mai jos ar răspunde 500.',
    ...blocuri,
    'Ce e de făcut: caută în src/ importul care aduce modulul (de obicei din `next/dist` sau altă cale internă a unui pachet)',
    'și folosește API-ul public. Dacă importul e necesar, adaugă fișierul în `outputFileTracingIncludes` din next.config.js.',
  ].join('\n')
}

/** Codul de ieșire. Un modul lipsă oprește build-ul oriunde; o eroare a verificării nu blochează publicarea pe Vercel. */
export function codIesire({ lipsa, erori }, peVercel) {
  if (lipsa.size > 0) return 1
  if (erori.length > 0) return peVercel ? 0 : 2
  return 0
}
