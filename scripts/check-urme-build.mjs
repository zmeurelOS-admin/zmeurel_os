/** `postbuild` și `npm run check:urme`: modulele cerute la rulare sunt în urmele paginilor (regulile în `build-reguli.mjs`). */
import { codIesire, mesajLipsa, verificaUrme } from './build-reguli.mjs'

const peVercel = Boolean(process.env.VERCEL)
const inceput = Date.now()
let rezultat
try {
  rezultat = verificaUrme(process.cwd())
} catch (eroare) {
  rezultat = { urme: 0, lipsa: new Map(), nerezolvate: new Set(), erori: [eroare.message] }
}

if (rezultat.lipsa.size > 0) console.error(mesajLipsa(rezultat.lipsa))
if (rezultat.erori.length > 0) {
  console[peVercel ? 'warn' : 'error'](
    `⚠ Verificarea urmelor nu a putut fi făcută${peVercel ? ' (publicarea continuă)' : ''}:\n  ${rezultat.erori.slice(0, 5).join('\n  ')}`,
  )
}
const cod = codIesire(rezultat, peVercel)
if (cod === 0 && rezultat.erori.length === 0) {
  console.log(
    `✓ Urmele build-ului: ${rezultat.urme} verificate în ${((Date.now() - inceput) / 1000).toFixed(1)} s, niciun modul lipsă ` +
      `(${rezultat.nerezolvate.size} cereri fără modul local, opționale).`,
  )
}
process.exit(cod)
