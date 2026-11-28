#!/usr/bin/env node
/**
 * `npm run check:brand` (promptul 33, rescris în promptul 36, §B5): pică la orice „zmeurel” (fără diferență de
 * majuscule) în fișierele urmărite de git din `src/`, `scripts/`, `e2e/`, `public/` (fără `sw.js`) și
 * `supabase/functions/` — cod, teste și comentarii —, în afara excepțiilor explicite din `scripts/check-brand-reguli.mjs`
 * (fiecare cu motivul ei).
 *
 * `node scripts/check-brand.mjs --lista` scrie toate aparițiile rămase, cu motivul (pentru raport).
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

import { RADACINI, verificaFisiere } from './check-brand-reguli.mjs'

const lista = process.argv.includes('--lista')

function fisiereUrmarite() {
  const iesire = execFileSync('git', ['ls-files', '-z', '--', ...RADACINI], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  return iesire.split('\0').filter(Boolean)
}

const fisiere = []
for (const cale of fisiereUrmarite()) {
  try {
    fisiere.push({ cale, continut: readFileSync(cale, 'utf8') })
  } catch {
    // Șters din copia de lucru, dar încă urmărit: nu e nimic de citit.
  }
}

const { abateri, ramase } = verificaFisiere(fisiere)

if (lista) {
  for (const { loc, motiv } of ramase) console.log(`${loc}\t${motiv}`)
  console.log(`\n${ramase.length} apariții rămase intenționat.`)
}

if (abateri.length > 0) {
  console.error(`\n❌ check:brand: ${abateri.length} „Zmeurel” în afara excepțiilor. Folosește APP_NAME / APP_URL din src/lib/brand.ts,`)
  console.error('   cheile `caiet_*` (src/lib/storage/chei.ts), antetele `x-caiet-*`, domeniile din src/lib/auth/domenii-ascunse.ts;')
  console.error('   dacă e intenționat (magazinul lui Andrei, compatibilitate), adaugă excepția cu motiv în scripts/check-brand-reguli.mjs.\n')
  for (const { loc, text } of abateri) console.error(`  ${loc}  ${text}`)
  process.exit(1)
}

if (!lista) console.log(`✅ check:brand: niciun „Zmeurel” în afara excepțiilor (${ramase.length} apariții rămase intenționat).`)
