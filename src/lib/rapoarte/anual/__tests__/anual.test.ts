import { describe, expect, it } from 'vitest'

import { praguriPret } from '@/lib/bani/pret-verificare'
import {
  calculeazaLivrari,
  calculeazaRaport,
  calitateDate,
  categorieRaport,
  hrefPerioada,
  htmlRaportAnual,
  luniPerioada,
  perioadaAn,
  perioadaDinParametri,
  perioadaSezon,
  recomandari,
  type CheltuialaAnual,
  type ComandaAnual,
  type DateAnual,
  type VanzareAnual,
} from '@/lib/rapoarte/anual'

let n = 0
const id = (prefix: string) => `${prefix}-${(n += 1)}`

const vanzare = (data: string, kg: number, pret: number, extra: Partial<VanzareAnual> = {}): VanzareAnual => ({
  id: id('v'),
  data,
  cantitate_kg: kg,
  pret_lei_kg: pret,
  status_plata: 'platit',
  client_id: null,
  comanda_id: null,
  ...extra,
})
const cheltuiala = (data: string, categorie: string, suma: number, descriere: string | null = null): CheltuialaAnual => ({
  id: id('c'),
  data,
  categorie,
  descriere,
  suma_lei: suma,
})
const comanda = (zi: string, kg: number, extra: Partial<ComandaAnual> = {}): ComandaAnual => ({
  id: id('o'),
  status: 'livrata',
  data_livrare: zi,
  cantitate_kg: kg,
  pret_per_kg: 30,
  order_kind: 'manual',
  data_origin: null,
  ...extra,
})

const COMBUSTIBIL = [700, 700, 700, 700, 700, 1500, 2500, 1500, 2500, 1500, 700, 700]

/** Un sezon care dă cifrele lui Andrei: 74.252,50 lei venituri, 46.902,98 cheltuieli, 27.349,52 profit. */
function sezonFermaReala(): DateAnual {
  const cadou = comanda('2026-07-20', 10, { order_kind: 'cadou', pret_per_kg: 0 })
  const faraPret = comanda('2026-07-21', 2.5, { pret_per_kg: 0 })
  return {
    vanzari: [
      vanzare('2026-07-05', 1600, 30, { client_id: 'k1' }),
      vanzare('2026-07-06', 500, 35, { client_id: 'k2', status_plata: 'neplatit' }),
      vanzare('2026-08-01', 218.75, 40, { client_id: 'k3' }),
      vanzare('2026-08-02', 0.25, 10, { client_id: 'k1' }),
      vanzare('2026-07-20', 10, 0, { comanda_id: cadou.id }),
      vanzare('2026-07-21', 2.5, 0, { comanda_id: faraPret.id }),
      vanzare('2025-07-05', 999, 30),
    ],
    comenzi: [comanda('2026-07-02', 2), comanda('2026-07-03', 3), comanda('2026-07-03', 10), comanda('2026-07-04', 5), cadou, faraPret],
    recoltari: [
      { id: 'r1', data: '2026-07-10', culegator_id: 'p1', kg_cal1: 2473.43, kg_cal2: 0, pret_lei_pe_kg_snapshot: 5, valoare_munca_lei: 12367.15 },
    ],
    cheltuieli: [
      cheltuiala('2026-07-10', 'Manoperă cules', 12367.15, '[AUTO_MANOPERA] Manoperă cules 10.07.2026'),
      ...COMBUSTIBIL.map((lei, index) => cheltuiala(`2026-${String(index + 1).padStart(2, '0')}-01`, 'Combustibil', lei)),
      cheltuiala('2026-07-13', 'Ambalaje', 912.07),
      cheltuiala('2026-08-19', 'Ambalaje', 912.07),
      cheltuiala('2026-09-23', 'Ambalaje', 912.07),
      cheltuiala('2026-06-01', 'Curent', 1000),
      cheltuiala('2026-11-30', 'Lucrări mecanizate', 450),
      cheltuiala('2026-05-01', 'Tratamente fitosanitare', 5000),
      cheltuiala('2026-04-01', 'Fertilizanți', 6000),
      cheltuiala('2026-03-01', 'Consumabile', 4949.62),
      cheltuiala('2025-12-31', 'Combustibil', 5000),
    ],
    investitii: [{ id: 'i1', data: '2026-06-23', categorie: 'Spalier și plase', suma_lei: 846.7 }],
    culegatori: [{ id: 'p1', nume_prenume: 'Andrei', tarif_lei_kg: 5, status_activ: true }],
    clienti: [
      { id: 'k1', tip: 'standard' },
      { id: 'k2', tip: 'patiserie' },
      { id: 'k3', tip: 'magazin' },
    ],
  }
}

describe('perioada raportului anual', () => {
  it('anul din adresă, sezonul cu de/până, altfel anul curent', () => {
    expect(perioadaDinParametri({ an: '2025' }, '2026-12-02')).toMatchObject({ tip: 'an', start: '2025-01-01', end: '2025-12-31', eticheta: 'anul 2025' })
    expect(perioadaDinParametri({ de: '2026-11-30', pana: '2026-03-01' }, '2026-12-02')).toMatchObject({
      tip: 'sezon',
      start: '2026-03-01',
      end: '2026-11-30',
      eticheta: 'sezonul 01.03.2026 – 30.11.2026',
    })
    expect(perioadaDinParametri({ an: 'abc', de: '2026-02-30', pana: '2026-03-01' }, '2026-12-02').eticheta).toBe('anul 2026')
    expect(luniPerioada({ start: '2026-11-15', end: '2027-02-01' })).toEqual(['2026-11', '2026-12', '2027-01', '2027-02'])
    expect(hrefPerioada(perioadaAn(2026))).toBe('/rapoarte/anual?an=2026')
  })
})

describe('raportul anual (promptul 38-financiar, §4)', () => {
  const date = sezonFermaReala()
  const raport = calculeazaRaport(date, perioadaAn(2026))

  it('indicatorii: venituri, cheltuieli, profit, fără vânzările fără preț și gratuite', () => {
    const i = raport.indicatori
    expect(i.venituri).toBe(74252.5)
    expect(i.cheltuieli).toBe(46902.98)
    expect(i.profitExploatare).toBe(27349.52)
    expect(i.investitii).toBe(846.7)
    expect(i.profitTotal).toBe(26502.82)
    expect(i.kgVandute).toBe(2319)
    expect(i.kgFaraPret).toBe(2.5)
    expect(i.kgGratuite).toBe(10)
    expect(i.gratuitePeFel.cadou).toBe(10)
    expect(i.kgRecoltate).toBe(2473.43)
    expect(i.incasat).toBe(56752.5)
    expect(i.deIncasat).toBe(17500)
    expect(i.marja).toBeCloseTo(0.3683, 3)
    expect(i.pretMediu).toBeCloseTo(32.02, 2)
    expect(i.profitPeKg).toBeCloseTo(11.79, 2)
  })

  it('manopera de cules separat de restul manoperei; categoriile vechi sub numele noi', () => {
    expect(categorieRaport({ categorie: 'Manoperă cules', descriere: null })).toBe('Manoperă cules')
    expect(categorieRaport({ categorie: 'Forță de muncă', descriere: null })).toBe('Manoperă')
    expect(categorieRaport({ categorie: 'Altceva', descriere: '[AUTO_MANOPERA] x' })).toBe('Manoperă cules')
    expect(raport.categorii.map((rand) => [rand.categorie, rand.lei])).toEqual([
      ['Combustibil', 14400],
      ['Manoperă cules', 12367.15],
      ['Îngrășăminte', 6000],
      ['Tratamente', 5000],
      ['Reparații și consumabile', 4949.62],
      ['Ambalaje', 2736.21],
      ['Curent', 1000],
      ['Lucrări mecanizate', 450],
    ])
  })

  it('din 100 lei: 17 lei manopera, restul profit', () => {
    const manopera = raport.din100.find((rand) => rand.grupa === 'manopera')!
    expect(Math.round(manopera.din100)).toBe(17)
    const total = raport.din100.reduce((suma, rand) => suma + rand.din100, 0)
    expect(total).toBeCloseTo(100, 6)
    expect(raport.din100.at(-1)).toMatchObject({ grupa: 'profit', eticheta: 'Profit', lei: 27349.52 })
  })

  it('mixul de prețuri: cele 3 cu cele mai multe kg + alte prețuri', () => {
    expect(raport.mixPreturi.map((rand) => [rand.pret, rand.kg, rand.lei])).toEqual([
      [30, 1600, 48000],
      [35, 500, 17500],
      [40, 218.75, 8750],
      [null, 0.25, 2.5],
    ])
  })

  it('pe tip de client, doar cu acoperire de cel puțin 80%', () => {
    expect(raport.peTipClient.suficient).toBe(true)
    expect(raport.peTipClient.randuri[0]).toMatchObject({ tip: 'standard', eticheta: 'Persoane', lei: 48002.5 })
    const faraClienti = calculeazaRaport({ ...date, vanzari: date.vanzari.map((v) => ({ ...v, client_id: null })) }, perioadaAn(2026))
    expect(faraClienti.peTipClient.suficient).toBe(false)
  })

  it('fixe și variabile, pragul de rentabilitate', () => {
    const fv = raport.fixeVariabile
    expect(fv.variabile).toBe(15103.36)
    expect(fv.fixe).toBe(31799.62)
    expect(fv.contributiePeKg).toBeCloseTo(32.0192 - 6.5129, 3)
    expect(fv.pragKg).toBeCloseTo(1246.7, 0)
  })

  it('livrările: comenzile de vânzare livrate, comenzile mici, combustibilul pe comandă', () => {
    expect(raport.livrari).toMatchObject({ comenzi: 5, zile: 4, comenziMici: 3, luniFaraCombustibil: [] })
    expect(raport.livrari.procentMici).toBeCloseTo(0.6)
    expect(raport.livrari.combustibilPeComanda).toBe(500)
    const goale = calculeazaLivrari([], [], perioadaAn(2026))
    expect(goale).toMatchObject({ comenzi: 0, comandaMedieKg: null, procentMici: null, combustibilPeComanda: null })
    const faraCombustibil = calculeazaLivrari([comanda('2026-07-02', 2)], [], perioadaAn(2026))
    expect(faraCombustibil.luniFaraCombustibil).toEqual(['2026-07'])
    expect(faraCombustibil.combustibilPeComanda).toBeNull()
  })

  it('materialul săditor: rând separat pe anul sau sezonul ales, fără să atingă veniturile și profitul (promptul 40)', () => {
    const butasi = [
      { id: 'b1', status: 'livrata', total_lei: 1000, data_livrare_estimata: '2026-02-10', data_comanda: '2025-11-01' },
      { id: 'b2', status: 'livrata', total_lei: 4409, data_livrare_estimata: null, data_comanda: '2026-04-02' },
      { id: 'b3', status: 'noua', total_lei: 700, data_livrare_estimata: '2026-04-20', data_comanda: '2026-04-01' },
      { id: 'b4', status: 'livrata', total_lei: 300, data_livrare_estimata: '2025-11-20', data_comanda: '2025-11-01' },
    ]
    const cuButasi = { ...date, butasi }
    const an = calculeazaRaport(cuButasi, perioadaAn(2026))
    expect(an.materialSaditor).toEqual({ lei: 5409, comenzi: 2 })
    expect(an.indicatori).toEqual(raport.indicatori)
    expect(an.din100).toEqual(raport.din100)
    expect(an.luni).toEqual(raport.luni)
    expect(calculeazaRaport(cuButasi, perioadaSezon('2026-03-01', '2026-11-30')).materialSaditor).toEqual({ lei: 4409, comenzi: 1 })
    expect(calculeazaRaport(cuButasi, perioadaAn(2024)).materialSaditor).toEqual({ lei: 0, comenzi: 0 })
    // Fără nicio comandă livrată, rândul nu apare.
    expect(raport.materialSaditor).toBeNull()
    expect(calculeazaRaport({ ...date, butasi: [butasi[2]!] }, perioadaAn(2026)).materialSaditor).toBeNull()

    const html = htmlRaportAnual({ raport: an, calitate: calitateDate(cuButasi, an), recomandari: [], numeFerma: 'F', generatLa: '2026-12-12' })
    expect(html).toContain('Material săditor, neinclus (2 comenzi livrate)')
    expect(html).toContain('5.409 lei')
  })

  it('fără vânzări, recoltări și cheltuieli: nimic nu se împarte la 0', () => {
    const gol = calculeazaRaport({ vanzari: [], comenzi: [], recoltari: [], cheltuieli: [], investitii: [], culegatori: [], clienti: [] }, perioadaAn(2026))
    expect(gol.indicatori).toMatchObject({ venituri: 0, marja: null, pretMediu: null, costPeKg: null, profitPeKg: null })
    expect(gol.pretPeKg).toEqual([])
    expect(gol.fixeVariabile.pragKg).toBeNull()
    expect(gol.luni).toHaveLength(12)
  })

  it('calitatea datelor: kg fără preț, prețuri sub prag, iar fără probleme spune că e completă', () => {
    const calitate = calitateDate(date, raport, praguriPret(30))
    expect(calitate.probleme.map((problema) => problema.cheie)).toEqual(['fara_pret', 'preturi_prag'])
    expect(calitate.probleme[0]).toMatchObject({ href: '/vanzari?fara-pret=1' })
    expect(calitate.afectati.has('venituri')).toBe(true)

    const curat = { ...date, vanzari: date.vanzari.filter((v) => v.pret_lei_kg !== 0) }
    expect(calitateDate(curat, calculeazaRaport(curat, perioadaAn(2026))).completa).toBe(true)
  })

  it('calitatea datelor: culegători fără tarif, tarif 0, manoperă nepotrivită, luni fără combustibil, fără curent', () => {
    const stricat: DateAnual = {
      ...date,
      culegatori: [...date.culegatori, { id: 'p2', nume_prenume: 'Alex', tarif_lei_kg: 0, status_activ: true }],
      recoltari: [
        ...date.recoltari,
        { id: 'r2', data: '2026-10-13', culegator_id: 'p2', kg_cal1: 10, kg_cal2: 0, pret_lei_pe_kg_snapshot: 0, valoare_munca_lei: 0 },
      ],
      cheltuieli: [
        ...date.cheltuieli.filter((c) => c.categorie !== 'Curent' && !(c.categorie === 'Combustibil' && c.data.startsWith('2026-07'))),
        cheltuiala('2026-10-14', 'Manoperă cules', 185, '[AUTO_MANOPERA] Manoperă cules 14.10.2026'),
      ],
    }
    const r = calculeazaRaport(stricat, perioadaAn(2026))
    const calitate = calitateDate(stricat, r)
    expect(calitate.probleme.map((problema) => problema.cheie)).toEqual([
      'fara_pret',
      'culegatori_fara_tarif',
      'recoltari_tarif_0',
      'zile_manopera',
      'luni_fara_combustibil',
      'fara_curent',
    ])
    expect(calitate.zileManopera).toEqual([{ zi: '2026-10-14', munca: 0, cheltuiala: 185, stare: 'fara_recoltari' }])
    expect(calitate.probleme.find((p) => p.cheie === 'zile_manopera')?.detaliu).toContain('14.10.2026: 185 lei fără recoltări')
  })

  it('recomandările: R8 prima, apoi după impact, cel mult 5', () => {
    const calitate = calitateDate(date, raport, praguriPret(30))
    const lista = recomandari(raport, calitate)
    expect(lista.map((rand) => rand.cod)).toEqual(['R8', 'R6', 'R4', 'R2', 'R1'])
    expect(lista.find((rand) => rand.cod === 'R2')).toMatchObject({ impactLei: 4000, titlu: 'Prețul de bază urcat de la 30 lei/kg la 35 lei/kg' })
    expect(lista.find((rand) => rand.cod === 'R4')?.impactLei).toBe(4320)
    expect(lista.find((rand) => rand.cod === 'R1')?.impactLei).toBe(1500)
    expect(lista.find((rand) => rand.cod === 'R6')?.impactLei).toBe(17500)
    expect(lista[0]!.impactLei).toBeCloseTo(2.5 * (74252.5 / 2319), 2)
  })

  it('R3 și R5 când manopera e mare și marja mică', () => {
    const scump = { ...date, cheltuieli: [...date.cheltuieli, cheltuiala('2026-07-11', 'Manoperă cules', 20000, '[AUTO_MANOPERA] x')] }
    const r = calculeazaRaport(scump, perioadaAn(2026))
    const coduri = recomandari(r, calitateDate(scump, r)).map((rand) => rand.cod)
    expect(coduri).toContain('R3')
    expect(coduri).toHaveLength(5)

    const mic: DateAnual = {
      vanzari: [vanzare('2026-07-05', 100, 30)],
      comenzi: [],
      recoltari: [],
      cheltuieli: [cheltuiala('2026-07-01', 'Curent', 2700)],
      investitii: [],
      culegatori: [],
      clienti: [],
    }
    const rMic = calculeazaRaport(mic, perioadaAn(2026))
    const lista = recomandari(rMic, calitateDate(mic, rMic))
    expect(lista.map((rand) => rand.cod)).toEqual(['R5'])
    // Fixe 2.700, contribuția totală 3.000: impact = 2.700 − 0,8 × 3.000.
    expect(lista[0]!.impactLei).toBe(300)
  })

  it('PDF-ul: 4 pagini, textul scăpat, „date incomplete” lângă cifrele afectate', () => {
    const calitate = calitateDate(date, raport, praguriPret(30))
    const html = htmlRaportAnual({ raport, calitate, recomandari: recomandari(raport, calitate), numeFerma: 'Ferma <script>', generatLa: '2026-12-02' })
    expect(html.match(/class="pagina"/g)).toHaveLength(4)
    expect(html).toContain('Ferma &lt;script&gt;')
    expect(html).not.toContain('<script>')
    expect(html).toContain('date incomplete')
    expect(html).toContain('pagina 4 din 4')
    expect(html).toContain('Din fiecare 100 lei încasați, 17 lei au mers pe manopera de cules')
    expect(html).not.toMatch(/#[0-9a-f]{3,6}\b/i)
  })
})

describe('„Pe parcele” în PDF (promptul 44)', () => {
  const rand = (id: string, nume: string, kg: number, rezultat: number) => ({
    id, nume, kg, plante: null, kgPePlanta: null, planteDeAzi: true, venit: rezultat + 100, cules: 100, tratamente: 0, alte: 0, directe: 100, rezultat, investitii: 0,
  })
  const profit = {
    pretMediuKg: 30, incasatLei: 900, incasatKg: 30,
    parcele: [rand('a', 'M1', 30, 800), rand('b', 'M2', 10, 200)],
    participante: [{ id: 'a', nume: 'M1', suprafata: 300, plante: null }, { id: 'b', nume: 'M2', suprafata: 100, plante: null }],
    comune: 400, totalCheltuieli: 600, total: 600,
  }
  const pdf = (impartire: 'nu' | 'suprafata') => {
    const date = sezonFermaReala()
    const raport = calculeazaRaport(date, perioadaAn(2026))
    return htmlRaportAnual({ raport, calitate: calitateDate(date, raport), recomandari: [], numeFerma: 'F', generatLa: '2026-12-13', parcele: { profit, impartire } })
  }

  it('adaugă pagina 5, cu rândul comunelor și regula', () => {
    const html = pdf('nu')
    expect(html.match(/class="pagina"/g)).toHaveLength(5)
    expect(html).toContain('pagina 5 din 5')
    expect(html).toContain('Comune, neîmpărțite pe parcele')
    expect(html).toContain('Împărțirea comunelor: Nu.')
  })

  it('cu împărțirea aleasă, comunele trec pe parcele și totalul rămâne', () => {
    const html = pdf('suprafata')
    expect(html).toContain('Comune împărțite (după suprafață)')
    expect(html).not.toContain('Comune, neîmpărțite pe parcele</td>')
    expect(html).toContain('500 lei')
    expect(html).toContain('Împărțirea comunelor: Suprafață.')
  })
})

describe('anul abia început (promptul 55)', () => {
  const inceput: DateAnual = { vanzari: [], comenzi: [], recoltari: [], investitii: [], butasi: [], culegatori: [], clienti: [], cheltuieli: [cheltuiala('2027-01-05', 'Combustibil', 50)] }

  it('o singură cheltuială pe 5 ianuarie: nu cere cheltuiala la Curent', () => {
    const calitate = calitateDate(inceput, calculeazaRaport(inceput, perioadaAn(2027)))
    expect(calitate.probleme.map((problema) => problema.cheie)).not.toContain('fara_curent')
    expect(calitate.completa).toBe(true)
  })

  it('după prima vânzare din an, o cere din nou', () => {
    const cuVanzare = { ...inceput, vanzari: [vanzare('2027-01-10', 5, 30)] }
    const calitate = calitateDate(cuVanzare, calculeazaRaport(cuVanzare, perioadaAn(2027)))
    expect(calitate.probleme.map((problema) => problema.cheie)).toContain('fara_curent')
  })
})
