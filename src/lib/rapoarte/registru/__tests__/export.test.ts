import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'

import { fisierExcelRegistru, foaieRegistru, htmlRegistru, numeFisierRegistru, paginiRegistru, perioadaRegistru, registru, registruPeLuna, serieExcel, suma, type ExportRegistru } from '@/lib/rapoarte/registru'

import { cheltuiala, date, vanzare } from './date'

const antet = { denumire: 'Ionescu Ana PFA', cui: '12345678', adresa: 'Sat <Nou>, nr. 3' }
const AZI = '2026-12-13'

const mic = registru(
  date({
    vanzari: [vanzare({ id: 'v1', cantitate_kg: 12.5, pret_lei_kg: 100 }), vanzare({ id: 'v2', data: '2026-07-02', data_incasare: '2026-07-02' })],
    cheltuieli: [cheltuiala({ id: 'c1', suma_lei: 99.5, metoda_plata: 'card', furnizor: 'A & B', document_tip: 'factura', document_nr: '17' })],
  }),
  2026,
  AZI,
)
const mare = registru(
  date({
    cheltuieli: Array.from({ length: 230 }, (_, index) =>
      cheltuiala({
        id: `c${String(index).padStart(3, '0')}`,
        data: `2026-${String((index % 12) + 1).padStart(2, '0')}-05`,
        descriere: index % 7 === 0 ? 'piese pentru pompa de apă de la solarul mare, '.repeat(6) : 'motorină',
        document_tip: 'factura',
        document_nr: index % 9 === 0 ? 'SERIA-ABCDEF-000000000001234567' : '3',
      }),
    ),
  }),
  2026,
  AZI,
)
const input = (p: Partial<ExportRegistru> = {}): ExportRegistru => ({ registru: mic, antet, luna: null, azi: AZI, ...p })

describe('exportul registrului: PDF', () => {
  it('are capul oficial, sumele pe coloana lor, totalul lunii și cumulul', () => {
    const html = htmlRegistru(input())
    expect(html).toContain('<title>registru-incasari-plati-2026</title>')
    expect(html).toContain('A4 landscape')
    for (const text of ['Nr. crt.', 'Data operațiunii', 'Documentul (fel, număr)', 'Explicații', 'Încasări (lei)', 'Plăți (lei)', 'cod 14-1-1/b', 'Întocmit:', 'Pagina 1 din 1']) expect(html).toContain(text)
    expect(html).toContain('Factură nr. 17')
    expect(html).toContain('Total iunie 2026</td><td class="n">1.250,00</td><td class="n">0,00</td><td class="n">0,00</td><td class="n">99,50</td>')
    expect(html).toContain('Cumulat de la 1 ianuarie 2026</td><td class="n">1.450,00</td>')
  })

  it('scapă textul scris de om', () => {
    const html = htmlRegistru(input())
    expect(html).toContain('A &amp; B')
    expect(html).toContain('Sat &lt;Nou&gt;')
    expect(html).not.toContain('<Nou>')
  })

  it('nu spune nimic despre metoda nenotată (doar ecranul o arată)', () => {
    expect(mic.randuri.some((rand) => rand.faraMetoda)).toBe(true)
    expect(htmlRegistru(input())).not.toMatch(/metod/i)
  })

  it('împarte rândurile pe pagini numerotate, fără să piardă vreunul', () => {
    const pagini = paginiRegistru(mare.luni)
    expect(pagini.length).toBeGreaterThan(5)
    const bucati = pagini.flat()
    expect(bucati.filter((bucata) => bucata.fel === 'rand')).toHaveLength(mare.randuri.length)
    expect(bucati.filter((bucata) => bucata.fel === 'totaluri')).toHaveLength(mare.luni.length)
    expect(bucati.at(-1)?.fel).toBe('semnatura')
    expect(pagini.every((pagina) => pagina.length > 0)).toBe(true)
    expect(htmlRegistru(input({ registru: mare }))).toContain(`Pagina ${pagini.length} din ${pagini.length}`)
  })

  it('o lună: numerotarea și cumulul rămân ale anului', () => {
    const iulie = input({ registru: registruPeLuna(mic, '2026-07'), luna: '2026-07' })
    const html = htmlRegistru(iulie)
    expect(numeFisierRegistru(iulie)).toBe('registru-incasari-plati-2026-07')
    expect(html).toContain('<td class="nr">3</td>')
    expect(html).not.toContain('Total iunie')
    expect(html).toContain('Cumulat de la 1 ianuarie 2026</td><td class="n">1.450,00</td>')
  })

  it('fără operațiuni: o pagină care o spune', () => {
    expect(htmlRegistru(input({ registru: registru(date(), 2026, AZI) }))).toContain('Nicio încasare și nicio plată.')
  })

  it('perioada', () => {
    expect(perioadaRegistru(input())).toBe('1 ianuarie – 13.12.2026')
    expect(perioadaRegistru(input({ azi: '2027-02-01' }))).toBe('Anul 2026')
    expect(perioadaRegistru(input({ luna: '2026-06' }))).toBe('Iunie 2026')
    expect(perioadaRegistru(input({ luna: '2026-12' }))).toBe('Decembrie 2026, până la 13.12.2026')
    expect(suma(1234.5)).toBe('1.234,50')
  })
})

describe('exportul registrului: Excel', () => {
  it('sumele sunt numere, iar golul rămâne gol', () => {
    const { randuri } = foaieRegistru(input())
    expect(randuri[5]).toEqual(['Nr. crt.', 'Data operațiunii', 'Documentul (fel, număr)', 'Explicații', 'Încasări (lei)', null, 'Plăți (lei)', null])
    expect(randuri[8].slice(4)).toEqual([1250, null, null, null])
    expect(randuri[9]).toEqual([2, { zi: '2026-06-12' }, 'Factură nr. 17', 'Combustibil · A & B', null, null, null, 99.5])
    expect(randuri[10].slice(3)).toEqual(['Total iunie 2026', 1250, 0, 0, 99.5])
  })

  it('fișierul e un `.xlsx` care se citește înapoi', async () => {
    const { nume, continut } = await fisierExcelRegistru(input())
    expect(nume).toBe('registru-incasari-plati-2026.xlsx')
    const foaie = XLSX.read(continut, { type: 'array' }).Sheets.Registru
    expect(foaie.E9.v).toBe(1250)
    expect(foaie.E9.t).toBe('n')
    expect(foaie.B9.w).toBe('10.06.2026')
    expect(foaie.H10.v).toBe(99.5)
  })

  it('ziua ca serie Excel', () => {
    expect(serieExcel('2026-01-01')).toBe(46023)
  })
})
