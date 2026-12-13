/**
 * PDF-ul raportului anual (promptul 38-financiar, §4): un document HTML A4 pe 4 pagini, plus „Pe parcele” (promptul 44) (indicatorii; structura
 * veniturilor „din 100 lei”; evoluția lunară și prețul pe kg; recomandările), cu graficele în SVG, deschis în
 * fereastra de tipărire a browserului („Salvează ca PDF”), pe aceeași cale ca exportul din Rapoarte. Fără bibliotecă
 * nouă. Culori cu nume (regula kitului: fără hex). Textul e scăpat. Funcție pură, testată.
 */
import { formatKg, formatLei, formatLeiKg, formatNumber } from '@/lib/format-ro'
import { escapeHtml } from '@/lib/rapoarte/export'
import {
  cuComuneImpartite,
  ETICHETA_COMUNE,
  ETICHETA_IMPARTIRE,
  regulaProfit,
  textDiferentaIncasat,
  totalParcele,
  type ImpartireComune,
  type ProfitPeParcele,
} from '@/lib/rapoarte/profit-parcela'

import type { GrupaCost, RaportAnual } from './calcul'
import type { CalitateDate } from './calitate'
import type { Recomandare } from './recomandari'

export const CULOARE_GRUPA: Record<GrupaCost | 'profit' | 'pierdere', string> = {
  manopera: 'steelblue',
  combustibil: 'darkorange',
  tratamente: 'mediumpurple',
  ingrasaminte: 'olivedrab',
  ambalaje: 'goldenrod',
  celelalte: 'darkgray',
  profit: 'seagreen',
  pierdere: 'firebrick',
}

const e = escapeHtml
const leiSemn = (valoare: number) => (valoare < 0 ? `− ${formatLei(Math.abs(valoare))}` : formatLei(valoare))
const procent = (valoare: number | null) => (valoare === null ? '—' : `${formatNumber(Math.round(valoare * 1000) / 10, 1)}%`)
const leiKg = (valoare: number | null) => (valoare === null ? '—' : formatLeiKg(Math.round(valoare * 100) / 100))

const STIL = `
@page{size:A4;margin:14mm}
*{box-sizing:border-box}
body{font-family:Arial,Helvetica,sans-serif;color:black;margin:0;font-size:10.5pt;line-height:1.35}
.pagina{page-break-after:always;break-after:page;min-height:250mm}
.pagina:last-child{page-break-after:auto;break-after:auto}
header{border-bottom:2px solid black;padding-bottom:6px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:baseline;gap:12px}
header h1{font-size:15pt;margin:0}
header span{font-size:9pt;color:dimgray}
h2{font-size:12.5pt;margin:14px 0 6px}
h3{font-size:10.5pt;margin:10px 0 4px}
p{margin:0 0 6px}
.mic{font-size:9pt;color:dimgray}
.grila{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.cifra{border:1px solid silver;border-radius:4px;padding:6px 8px}
.cifra b{display:block;font-size:13pt}
.cifra span{font-size:9pt;color:dimgray}
.cifra.mare{border-color:black}
.incomplet{color:firebrick;font-size:8.5pt;font-weight:bold}
.banner{border:1px solid firebrick;background:mistyrose;padding:8px 10px;border-radius:4px;margin-bottom:10px}
.banner.ok{border-color:seagreen;background:honeydew}
.banner ul{margin:4px 0 0 16px;padding:0}
table{width:100%;border-collapse:collapse;font-size:9.5pt;margin-bottom:8px}
th,td{border-bottom:1px solid gainsboro;padding:4px 6px;text-align:left;vertical-align:top}
th{background:whitesmoke;font-weight:bold}
td.n,th.n{text-align:right;white-space:nowrap}
.legenda{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:9pt;margin:4px 0 8px}
.legenda i{display:inline-block;width:9px;height:9px;margin-right:4px;vertical-align:middle}
.reco{border-left:3px solid black;padding:4px 10px;margin-bottom:10px}
.reco b{font-size:11pt}
@media print{tr,.reco,.cifra{break-inside:avoid}h2,h3{break-after:avoid}}
`

function antet(titlu: string, numeFerma: string, perioada: string, pagina: number, pagini: number): string {
  return `<header><h1>${e(titlu)}</h1><span>${e(numeFerma)} · ${e(perioada)} · pagina ${pagina} din ${pagini}</span></header>`
}

function cifra(eticheta: string, valoare: string, incomplet: boolean, mare = false): string {
  return `<div class="cifra${mare ? ' mare' : ''}"><span>${e(eticheta)}</span><b>${e(valoare)}</b>${incomplet ? '<span class="incomplet">date incomplete</span>' : ''}</div>`
}

/** Bara „din 100 lei”, în SVG. */
function baraDin100(raport: RaportAnual): string {
  const latime = 680
  let x = 0
  const bucati = raport.din100
    .filter((rand) => rand.din100 > 0)
    .map((rand) => {
      const w = (Math.min(rand.din100, 100) / 100) * latime
      const culoare = rand.grupa === 'profit' ? CULOARE_GRUPA.profit : CULOARE_GRUPA[rand.grupa]
      const bucata = `<rect x="${x.toFixed(1)}" y="0" width="${w.toFixed(1)}" height="28" fill="${culoare}"><title>${e(rand.eticheta)}: ${formatNumber(Math.round(rand.din100), 0)} lei</title></rect>${
        w > 34 ? `<text x="${(x + w / 2).toFixed(1)}" y="19" font-size="11" fill="white" text-anchor="middle">${Math.round(rand.din100)}</text>` : ''
      }`
      x += w
      return bucata
    })
    .join('')
  return `<svg viewBox="0 0 ${latime} 28" width="100%" height="28" role="img" aria-label="Din 100 lei">${bucati}</svg>`
}

/** Graficul pe luni: venituri și cheltuieli, bare alăturate; profitul sub fiecare lună. */
function graficLunar(raport: RaportAnual): string {
  const luni = raport.luni
  if (luni.length === 0) return '<p class="mic">Nicio lună în perioadă.</p>'
  const max = Math.max(1, ...luni.flatMap((luna) => [luna.venituri, luna.cheltuieli]))
  const latime = 680
  const inaltime = 170
  const pas = latime / luni.length
  const bara = Math.min(18, pas / 3)
  const bare = luni
    .map((luna, index) => {
      const x = index * pas + pas / 2
      const hv = (luna.venituri / max) * (inaltime - 30)
      const hc = (luna.cheltuieli / max) * (inaltime - 30)
      return `<rect x="${(x - bara - 1).toFixed(1)}" y="${(inaltime - 20 - hv).toFixed(1)}" width="${bara.toFixed(1)}" height="${hv.toFixed(1)}" fill="seagreen"><title>${e(luna.eticheta)}: venituri ${formatLei(luna.venituri)}</title></rect><rect x="${(x + 1).toFixed(1)}" y="${(inaltime - 20 - hc).toFixed(1)}" width="${bara.toFixed(1)}" height="${hc.toFixed(1)}" fill="darkgray"><title>${e(luna.eticheta)}: cheltuieli ${formatLei(luna.cheltuieli)}</title></rect><text x="${x.toFixed(1)}" y="${inaltime - 6}" font-size="10" text-anchor="middle">${e(luna.eticheta)}</text>`
    })
    .join('')
  return `<svg viewBox="0 0 ${latime} ${inaltime}" width="100%" height="${inaltime}" role="img" aria-label="Venituri și cheltuieli pe luni"><line x1="0" x2="${latime}" y1="${inaltime - 20}" y2="${inaltime - 20}" stroke="black" stroke-width="0.5"/>${bare}</svg><div class="legenda"><span><i style="background:seagreen"></i>Venituri</span><span><i style="background:darkgray"></i>Cheltuieli</span></div>`
}

export interface PdfRaportAnual {
  raport: RaportAnual
  calitate: CalitateDate
  recomandari: Recomandare[]
  numeFerma: string
  /** `AAAA-LL-ZZ`. */
  generatLa: string
  /** Pagina 5, „Pe parcele” (promptul 44), cu împărțirea aleasă pe ecran; lipsă sau fără rânduri = patru pagini. */
  parcele?: { profit: ProfitPeParcele; impartire: ImpartireComune }
}

/** Tabelul „Pe parcele”, cu rândul „Comune” sau comunele împărțite, totalul și regula dedesubt. */
function tabelParcele({ profit, impartire }: NonNullable<PdfRaportAnual['parcele']>): string {
  const cu = cuComuneImpartite(profit, impartire)
  const total = totalParcele(cu.parcele)
  const n = (text: string) => `<td class="n">${e(text)}</td>`
  const comune = cu.impartit ? `<th class="n">Comune împărțite (după ${e(ETICHETA_IMPARTIRE[impartire].toLocaleLowerCase('ro-RO'))})</th>` : ''
  const randuri = cu.parcele
    .map(
      (rand) =>
        `<tr><td>${e(rand.nume)}</td>${n(formatNumber(rand.kg))}${n(rand.venit === null ? '—' : formatLei(rand.venit))}${n(formatLei(rand.cules))}${n(formatLei(rand.tratamente))}${n(formatLei(rand.alte))}${
          cu.impartit ? n(formatLei(rand.comunePartea)) : ''
        }${n(rand.rezultat === null ? '—' : leiSemn(rand.rezultat))}</tr>`,
    )
    .join('')
  const randComune = cu.impartit ? '' : `<tr><td>${e(ETICHETA_COMUNE)}</td>${n('')}${n('')}${n('')}${n('')}${n('')}${n(leiSemn(-cu.comune))}</tr>`
  const randTotal = `<tr><td><b>Total</b></td>${n(formatNumber(total.kg))}${n(total.venit === null ? '—' : formatLei(total.venit))}${n(formatLei(total.cules))}${n(formatLei(total.tratamente))}${n(formatLei(total.alte))}${
    cu.impartit ? n(formatLei(total.comunePartea)) : ''
  }${n(profit.total === null ? '—' : leiSemn(profit.total))}</tr>`
  const diferenta = textDiferentaIncasat(profit)
  return `<table><thead><tr><th>Parcelă</th><th class="n">Kg</th><th class="n">Venit estimat</th><th class="n">Cules</th><th class="n">Tratamente</th><th class="n">Alte directe</th>${comune}<th class="n">Rezultat</th></tr></thead><tbody>${randuri}${randComune}${randTotal}</tbody></table>
${total.investitii > 0 ? `<p>Investiții cu parcela pusă: ${e(formatLei(total.investitii))}, care nu scad din rezultat.</p>` : ''}
${cu.faraBaza.length > 0 ? `<p>Fără ${impartire === 'suprafata' ? 'suprafață' : 'număr de plante'}, deci nu primesc din comune: ${e(cu.faraBaza.join(', '))}.</p>` : ''}
<p class="mic">Împărțirea comunelor: ${e(ETICHETA_IMPARTIRE[impartire])}. ${e(regulaProfit(impartire))}</p>
<p class="mic">${profit.pretMediuKg === null ? 'Nicio vânzare încasată în perioadă.' : `Prețul de aici e cel mediu încasat (${e(formatLeiKg(profit.pretMediuKg))}); „Preț mediu” de pe pagina 1 e al vânzărilor din perioadă, deci pot diferi.`} ${e(diferenta ?? '')}</p>`
}

export function htmlRaportAnual({ raport, calitate, recomandari, numeFerma, generatLa, parcele }: PdfRaportAnual): string {
  const { indicatori: ind, perioada } = raport
  const cuParcele = Boolean(parcele && (parcele.profit.parcele.length > 0 || parcele.profit.comune > 0))
  const pagini = cuParcele ? 5 : 4
  const titlu = 'Raport financiar'
  const per = perioada.eticheta
  const af = calitate.afectati
  const ziRo = generatLa.slice(0, 10).split('-').reverse().join('.')

  const banner = calitate.completa
    ? '<div class="banner ok"><b>Datele sunt complete pentru perioada aleasă.</b></div>'
    : `<div class="banner"><b>Date incomplete: cifrele marcate se vor schimba după corectare.</b><ul>${calitate.probleme
        .map((problema) => `<li><b>${e(problema.titlu)}.</b> ${e(problema.detaliu)}</li>`)
        .join('')}</ul></div>`

  const pagina1 = `<section class="pagina">${antet(titlu, numeFerma, per, 1, pagini)}
${banner}
<h2>Indicatorii</h2>
<div class="grila">
${cifra('Venituri (ce s-a vândut)', formatLei(ind.venituri), af.has('venituri'), true)}
${cifra('Cheltuieli', formatLei(ind.cheltuieli), af.has('cheltuieli'), true)}
${cifra('Profit din exploatare', leiSemn(ind.profitExploatare), af.has('profit'), true)}
${cifra('Marja de profit', procent(ind.marja), af.has('profit'))}
${cifra('Investiții (separat)', formatLei(ind.investitii), false)}
${cifra('Profit total (după investiții)', leiSemn(ind.profitTotal), af.has('profit'))}
${cifra('Kg recoltate', formatKg(ind.kgRecoltate), false)}
${cifra('Kg vândute', formatKg(ind.kgVandute), af.has('kg'))}
${cifra('Preț mediu', leiKg(ind.pretMediu), af.has('venituri'))}
${cifra('Cost pe kg vândut', leiKg(ind.costPeKg), af.has('cheltuieli'))}
${cifra('Profit pe kg vândut', leiKg(ind.profitPeKg), af.has('profit'))}
${cifra('Încasat · de încasat', `${formatLei(ind.incasat)} · ${formatLei(ind.deIncasat)}`, false)}
</div>
<h3>Ce nu intră la venituri</h3>
<table><tbody>
<tr><td>Vândute fără preț</td><td class="n">${e(formatKg(ind.kgFaraPret))}</td></tr>
<tr><td>Gratuit / cadou</td><td class="n">${e(formatKg(ind.gratuitePeFel.cadou))}</td></tr>
<tr><td>Consum propriu</td><td class="n">${e(formatKg(ind.gratuitePeFel.consum_propriu))}</td></tr>
<tr><td>Pierdere</td><td class="n">${e(formatKg(ind.gratuitePeFel.pierdere))}</td></tr>
${ind.gratuitePeFel.magazin > 0 ? `<tr><td>Din magazin, la 0 lei</td><td class="n">${e(formatKg(ind.gratuitePeFel.magazin))}</td></tr>` : ''}
${raport.materialSaditor ? `<tr><td>Material săditor, neinclus (${raport.materialSaditor.comenzi} ${raport.materialSaditor.comenzi === 1 ? 'comandă livrată' : 'comenzi livrate'})</td><td class="n">${e(formatLei(raport.materialSaditor.lei))}</td></tr>` : ''}
</tbody></table>
<p class="mic">Venituri = vânzările cu preț din perioadă (cantitate × preț), pe ziua vânzării. Profit din exploatare = venituri − cheltuieli; profit total = profit din exploatare − investiții. Prețul mediu, costul și profitul pe kg se socotesc pe kg vândute.</p>
</section>`

  const din100Rand = raport.din100
    .map(
      (rand) =>
        `<tr><td><i style="display:inline-block;width:9px;height:9px;margin-right:6px;background:${rand.grupa === 'profit' ? (rand.lei >= 0 ? CULOARE_GRUPA.profit : CULOARE_GRUPA.pierdere) : CULOARE_GRUPA[rand.grupa]}"></i>${e(rand.eticheta)}</td><td class="n">${e(leiSemn(rand.lei))}</td><td class="n">${e(formatNumber(Math.round(rand.din100 * 10) / 10, 1))} lei</td></tr>`,
    )
    .join('')
  const manopera = raport.din100.find((rand) => rand.grupa === 'manopera')
  const profitRand = raport.din100.find((rand) => rand.grupa === 'profit')
  const pagina2 = `<section class="pagina">${antet(titlu, numeFerma, per, 2, pagini)}
<h2>Structura veniturilor: din 100 lei</h2>
${
  ind.venituri > 0
    ? `<p>Din fiecare 100 lei încasați, ${Math.round(manopera?.din100 ?? 0)} lei au mers pe manopera de cules, iar ${
        (profitRand?.lei ?? 0) >= 0 ? `${Math.round(profitRand?.din100 ?? 0)} lei au rămas profit` : `pierderea a fost de ${Math.round(Math.abs(profitRand?.din100 ?? 0))} lei`
      }.</p>${baraDin100(raport)}`
    : '<p>Nicio vânzare cu preț în perioada aleasă.</p>'
}
<table><thead><tr><th>Unde au mers banii</th><th class="n">Lei</th><th class="n">Din 100 lei</th></tr></thead><tbody>${din100Rand}</tbody></table>
<h2>Veniturile pe prețuri</h2>
<table><thead><tr><th>Preț</th><th class="n">Kg</th><th class="n">Lei</th><th class="n">% din kg</th></tr></thead><tbody>${
    raport.mixPreturi.length > 0
      ? raport.mixPreturi
          .map((rand) => `<tr><td>${rand.pret === null ? 'Alte prețuri' : e(formatLeiKg(rand.pret))}</td><td class="n">${e(formatKg(rand.kg))}</td><td class="n">${e(formatLei(rand.lei))}</td><td class="n">${e(procent(rand.procentKg))}</td></tr>`)
          .join('')
      : '<tr><td colspan="4">Nicio vânzare cu preț.</td></tr>'
  }</tbody></table>
<h2>Veniturile pe tip de client</h2>
${
  raport.peTipClient.suficient
    ? `<table><thead><tr><th>Tip</th><th class="n">Lei</th><th class="n">% din venituri</th></tr></thead><tbody>${raport.peTipClient.randuri
        .map((rand) => `<tr><td>${e(rand.eticheta)}</td><td class="n">${e(formatLei(rand.lei))}</td><td class="n">${e(procent(rand.procent))}</td></tr>`)
        .join('')}</tbody></table>`
    : `<p class="mic">Prea puține vânzări au clientul cu tip (${e(procent(raport.peTipClient.acoperire))} din venituri; e nevoie de cel puțin 80%).</p>`
}
</section>`

  const fv = raport.fixeVariabile
  const lv = raport.livrari
  const pagina3 = `<section class="pagina">${antet(titlu, numeFerma, per, 3, pagini)}
<h2>Evoluția lunară</h2>
${graficLunar(raport)}
<h2>Structura prețului pe kg</h2>
${
  raport.pretPeKg.length > 0
    ? `<table><thead><tr><th>Din prețul mediu de ${e(leiKg(ind.pretMediu))}</th><th class="n">Lei/kg</th></tr></thead><tbody>${raport.pretPeKg
        .map((rand) => `<tr><td>${e(rand.eticheta)}</td><td class="n">${e(leiKg(rand.leiPeKg))}</td></tr>`)
        .join('')}</tbody></table>`
    : '<p class="mic">Fără kg vândute, prețul pe kg nu se poate descompune.</p>'
}
<h2>Cheltuielile pe categorii</h2>
<table><thead><tr><th>Categorie</th><th class="n">Lei</th><th class="n">% din venituri</th><th class="n">Lei/kg vândut</th></tr></thead><tbody>${
    raport.categorii.length > 0
      ? raport.categorii
          .map((rand) => `<tr><td>${e(rand.categorie)}${rand.variabila ? ' <span class="mic">(variabil)</span>' : ''}</td><td class="n">${e(formatLei(rand.lei))}</td><td class="n">${e(procent(rand.procentVenituri))}</td><td class="n">${e(leiKg(rand.leiPeKg))}</td></tr>`)
          .join('')
      : '<tr><td colspan="4">Nicio cheltuială.</td></tr>'
  }</tbody></table>
<h3>Fixe și variabile</h3>
<p>Variabile (manopera de cules și ambalajele): ${e(formatLei(fv.variabile))}; fixe: ${e(formatLei(fv.fixe))}. Contribuția pe kg (prețul mediu − variabilele pe kg): ${e(leiKg(fv.contributiePeKg))}.
${fv.pragKg !== null ? `Pragul de rentabilitate: ${e(formatKg(Math.round(fv.pragKg)))}${fv.pragProcent !== null ? ` (${e(procent(fv.pragProcent))} din kg vândute)` : ''}.` : 'Pragul de rentabilitate nu se poate calcula fără o contribuție pozitivă.'}</p>
<h3>Livrările</h3>
<p>${lv.comenzi} comenzi livrate în ${lv.zile} zile, ${e(formatKg(lv.kg))}; comanda medie ${e(lv.comandaMedieKg === null ? '—' : formatKg(Math.round(lv.comandaMedieKg * 10) / 10))}; ${e(procent(lv.procentMici))} din comenzi au avut cel mult 3 kg. Combustibil estimat pe comandă: ${e(lv.combustibilPeComanda === null ? '—' : formatLei(Math.round(lv.combustibilPeComanda * 100) / 100))}.</p>
</section>`

  const pagina4 = `<section class="pagina">${antet(titlu, numeFerma, per, 4, pagini)}
<h2>Recomandări</h2>
${
  recomandari.length > 0
    ? recomandari
        .map(
          (rand, index) =>
            `<div class="reco"><b>${index + 1}. ${e(rand.titlu)}</b><p>${e(rand.detaliu)}</p><p class="mic">Impact estimat: ${e(rand.impactLei > 0 ? formatLei(rand.impactLei) : '—')} · ${e(rand.cod)}: ${e(rand.regula)}</p></div>`,
        )
        .join('')
    : '<p>Nicio regulă nu s-a declanșat pentru perioada aleasă.</p>'
}
${
  raport.investitiiPeCategorii.length > 0
    ? `<h2>Investițiile (separat de cheltuieli)</h2><table><tbody>${raport.investitiiPeCategorii
        .map((rand) => `<tr><td>${e(rand.categorie)}</td><td class="n">${e(formatLei(rand.lei))}</td></tr>`)
        .join('')}</tbody></table>`
    : ''
}
<p class="mic">Impactul e o estimare din reguli simple, nu o promisiune. Generat pe ${e(ziRo)} din datele notate în aplicație.</p>
</section>`

  const pagina5 = cuParcele ? `<section class="pagina">${antet(titlu, numeFerma, per, 5, pagini)}<h2>Pe parcele</h2>${tabelParcele(parcele!)}</section>` : ''

  return `<!doctype html><html lang="ro"><head><meta charset="utf-8" /><title>${e(`${titlu} · ${per} · ${numeFerma}`)}</title><style>${STIL}</style></head><body>${pagina1}${pagina2}${pagina3}${pagina4}${pagina5}</body></html>`
}
