/**
 * PDF-ul registrului (promptul 43): documentul HTML A4 pe orizontală, deschis în fereastra de tipărire a browserului,
 * ca Raportul anual. Paginile le împărțim noi, după înălțimea estimată a rândurilor, ca fiecare să aibă antetul,
 * capul tabelului și „Pagina X din Y” în orice browser (Safari nu știe numere de pagină din CSS). Titlul documentului
 * e numele fișierului propus la „Salvează ca PDF”. Culori cu nume (fără hex), textul e scăpat. Pur, testat.
 */
import { dataRo, escapeHtml as e } from '@/lib/rapoarte/export'

import { COD_REGISTRU, TITLU_REGISTRU, numeFisierRegistru, numeLuna, perioadaRegistru, type ExportRegistru } from './texte'
import type { LunaRegistru, RandJurnal, Sume } from './tipuri'

const format = new Intl.NumberFormat('ro-RO', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' } as Intl.NumberFormatOptions)
/** „1.234,50”; gol la 0 în rânduri, ca pe modelul tipărit. */
export const suma = (valoare: number): string => format.format(valoare)
const sumaSauGol = (valoare: number) => (valoare === 0 ? '' : suma(valoare))

// Înălțimile, în mm. Pagina A4 pe orizontală cu margini de 10 mm are 190 mm; 5 mm rămân de siguranță.
const PAGINA = 185
const ANTET_PRIMA = 31
const ANTET_RESTUL = 9
const CAP_TABEL = 18
const LINIE = 3.7
const SPATIU_RAND = 1.6
const TOTALURI = 2 * (LINIE + SPATIU_RAND)
const SEMNATURA = 14
// Câte caractere încap sigur pe o linie din coloana ei (Arial 8,5 pt, fără ultimele litere înguste).
const CARACTERE = { document: 22, explicatie: 56 }
const MAX_EXPLICATIE = 280

const scurt = (text: string) => (text.length > MAX_EXPLICATIE ? `${text.slice(0, MAX_EXPLICATIE - 1).trimEnd()}…` : text)
/** Literele mari sunt cu o treime mai late decât cele mici. */
const latime = (text: string) => text.length + (text.match(/\p{Lu}/gu)?.length ?? 0) * 0.4
const linii = (text: string, pe: number) => Math.max(1, Math.ceil(latime(text) / pe))
const inaltime = (rand: RandJurnal) =>
  Math.max(linii(rand.document, CARACTERE.document), linii(scurt(rand.explicatie), CARACTERE.explicatie)) * LINIE + SPATIU_RAND

type Bucata = { fel: 'rand'; rand: RandJurnal } | { fel: 'totaluri'; luna: LunaRegistru } | { fel: 'semnatura' }

/** Rândurile și totalurile împărțite pe pagini. Totalul unei luni nu se rupe de cumulul ei. */
export function paginiRegistru(luni: readonly LunaRegistru[]): Bucata[][] {
  const pagini: Bucata[][] = [[]]
  let ramas = PAGINA - ANTET_PRIMA - CAP_TABEL
  const pune = (bucata: Bucata, cat: number) => {
    if (cat > ramas) {
      pagini.push([])
      ramas = PAGINA - ANTET_RESTUL - CAP_TABEL
    }
    pagini[pagini.length - 1].push(bucata)
    ramas -= cat
  }
  for (const luna of luni) {
    for (const rand of luna.randuri) pune({ fel: 'rand', rand }, inaltime(rand))
    pune({ fel: 'totaluri', luna }, TOTALURI)
  }
  pune({ fel: 'semnatura' }, SEMNATURA)
  return pagini
}

const STIL = `
@page{size:A4 landscape;margin:10mm}
*{box-sizing:border-box}
body{font-family:Arial,Helvetica,sans-serif;color:black;margin:0;font-size:8.5pt;line-height:3.7mm}
.pagina{width:277mm;page-break-after:always;break-after:page}
.pagina:last-child{page-break-after:auto;break-after:auto}
header{display:flex;justify-content:space-between;gap:8mm}
.prima{height:31mm}
.restul{height:9mm}
h1{font-size:13pt;line-height:6mm;margin:0;text-align:center}
.cod{text-align:center;margin:0 0 1mm}
p{margin:0}
.dreapta{text-align:right;white-space:nowrap}
table{width:100%;border-collapse:collapse;table-layout:fixed}
th,td{border:0.2mm solid gray;padding:0.7mm 1.2mm;text-align:left;vertical-align:top;overflow-wrap:anywhere}
th{background:gainsboro;text-align:center;vertical-align:middle;font-weight:bold}
tr{break-inside:avoid}
.nr{text-align:center}
.n{text-align:right;white-space:nowrap}
.total td{font-weight:bold;background:whitesmoke}
.gol{text-align:center;padding:4mm}
.semnatura{display:flex;justify-content:space-between;margin-top:8mm;padding:0 10mm}
@media screen{body{padding:8mm;background:gainsboro}.pagina{background:white;padding:4mm;margin:0 auto 6mm;width:285mm}}
`

const CAP = `<colgroup><col style="width:12mm"><col style="width:20mm"><col style="width:40mm"><col style="width:105mm"><col style="width:25mm"><col style="width:25mm"><col style="width:25mm"><col style="width:25mm"></colgroup>
<thead><tr><th rowspan="2">Nr. crt.</th><th rowspan="2">Data operațiunii</th><th rowspan="2">Documentul (fel, număr)</th><th rowspan="2">Explicații</th><th colspan="2">Încasări (lei)</th><th colspan="2">Plăți (lei)</th></tr>
<tr><th>Numerar</th><th>Bancă</th><th>Numerar</th><th>Bancă</th></tr>
<tr>${[0, 1, 2, 3, 4, 5, 6, 7].map((nr) => `<th>${nr}</th>`).join('')}</tr></thead>`

const celuleSume = (sume: Sume, scrie: (valoare: number) => string) =>
  [sume.incasariNumerar, sume.incasariBanca, sume.platiNumerar, sume.platiBanca].map((valoare) => `<td class="n">${scrie(valoare)}</td>`).join('')

function htmlBucata(bucata: Bucata): string {
  if (bucata.fel === 'rand') {
    const { rand } = bucata
    return `<tr><td class="nr">${rand.nr}</td><td class="nr">${dataRo(rand.data)}</td><td>${e(rand.document)}</td><td>${e(scurt(rand.explicatie))}</td>${celuleSume(rand, sumaSauGol)}</tr>`
  }
  if (bucata.fel === 'totaluri') {
    const { luna } = bucata
    return `<tr class="total"><td colspan="4">Total ${e(numeLuna(luna.luna).toLocaleLowerCase('ro-RO'))}</td>${celuleSume(luna.total, suma)}</tr><tr class="total"><td colspan="4">Cumulat de la 1 ianuarie ${luna.luna.slice(0, 4)}</td>${celuleSume(luna.cumulat, suma)}</tr>`
  }
  return ''
}

export function htmlRegistru(input: ExportRegistru): string {
  const { registru, antet, azi } = input
  const perioada = perioadaRegistru(input)
  const pagini = paginiRegistru(registru.luni)
  const denumire = antet.denumire || 'Denumirea: ……………………………………'
  const sectiuni = pagini.map((bucati, index) => {
    const nr = `Pagina ${index + 1} din ${pagini.length}`
    const cap =
      index === 0
        ? `<div class="prima"><header><div><p><b>${e(denumire)}</b></p><p>CUI / CIF: ${e(antet.cui || '……………………')}</p><p>${e(antet.adresa || 'Adresa: ……………………………………')}</p></div><p class="dreapta">${nr}</p></header><h1>${e(TITLU_REGISTRU.toLocaleUpperCase('ro-RO'))}</h1><p class="cod">${COD_REGISTRU} · ${e(perioada)}</p></div>`
        : `<header class="restul"><p>${e(denumire)} · ${e(TITLU_REGISTRU)} · ${e(perioada)}</p><p class="dreapta">${nr}</p></header>`
    const randuri = bucati.filter((bucata) => bucata.fel !== 'semnatura')
    const tabel =
      randuri.length > 0 || index === 0
        ? `<table>${CAP}<tbody>${registru.randuri.length === 0 ? `<tr><td class="gol" colspan="8">Nicio încasare și nicio plată.</td></tr>` : ''}${randuri.map(htmlBucata).join('')}</tbody></table>`
        : ''
    const semnatura = bucati.some((bucata) => bucata.fel === 'semnatura')
      ? `<div class="semnatura"><span>Întocmit: ____________________________</span><span>Data: ${dataRo(azi)}</span></div>`
      : ''
    return `<section class="pagina">${cap}${tabel}${semnatura}</section>`
  })
  return `<!doctype html><html lang="ro"><head><meta charset="utf-8" /><title>${e(numeFisierRegistru(input))}</title><style>${STIL}</style></head><body>${sectiuni.join('')}</body></html>`
}
