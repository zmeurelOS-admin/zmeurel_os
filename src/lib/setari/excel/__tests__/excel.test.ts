import * as XLSX from 'xlsx'
import { describe, expect, it } from 'vitest'

import { buildParcelaObservatii } from '@/lib/parcele/crop-config'
import { GDPR_TABLES, rowsToCsv } from '@/lib/setari/export-data'
import type { ClientCitire } from '@/lib/supabase/toate-randurile'
import { TENANT_SCOPED_DELETE_ORDER, TREATMENT_CHAIN_DELETE_ORDER } from '@/lib/tenant/destructive-cleanup'

import { citesteDateExcel } from '../citire'
import { fisierExcelFerma, numeFisierFerma, randuriDespre } from '../fisier'
import { culturaSiSoi, foiFerma, TABELE_EXCEL, type DateExcel, type Rand } from '../foi'

const P = '11111111-1111-4111-8111-111111111111'
const C = '22222222-2222-4222-8222-222222222222'
const K = '33333333-3333-4333-8333-333333333333'
const PR = '44444444-4444-4444-8444-444444444444'
const F = '55555555-5555-4555-8555-555555555555'

const TABELE: DateExcel['tabele'] = {
  parcele: [
    { id: P, nume_parcela: 'Solarul de la șosea', tip_unitate: 'solar', cultura: 'Rosii', soi: 'Buzău 1600', suprafata_m2: 400, nr_plante: 900, an_plantare: 2026, status: 'Activ', observatii: buildParcelaObservatii('lângă fântână', [{ id: 'a', culture: 'Roșii', variety: 'Buzău 1600', plantCount: 900 }, { id: 'b', culture: 'Ardei', variety: '', plantCount: 50 }]) },
  ],
  culegatori: [{ id: K, nume_prenume: 'Ioana Țîrlea', telefon: '0744 112 233', tarif_lei_kg: '4.50', status_activ: true, tip_angajare: 'Sezonier' }],
  clienti: [{ id: C, nume_client: '=HYPERLINK("http://rau","Apasă")', telefon: '+40744112233' }],
  produse: [{ id: PR, nume: 'Roșii proaspete' }],
  recoltari: [
    { id: 'r2', data: '2026-07-02', parcela_id: P, culegator_id: K, cantitate_kg: '12.5', kg_cal1: 10, kg_cal2: 2.5, valoare_munca_lei: 56.25 },
    { id: 'r1', data: '2026-07-01', parcela_id: P, culegator_id: K, cantitate_kg: 8, kg_cal1: 8, kg_cal2: 0 },
  ],
  comenzi: [
    { id: 'c1', data_comanda: '2026-07-02', data_livrare: '2026-07-03', client_id: C, produs_id: PR, cantitate_kg: 10, pret_per_kg: 8, total: 80, status: 'livrata', order_kind: 'manual' },
    { id: 'c2', data_comanda: '2026-07-04', client_id: null, client_nume_manual: 'Vecinul', cantitate_kg: 1, pret_per_kg: 0, total: 0, status: 'confirmata', order_kind: 'cadou' },
  ],
  vanzari: [{ id: 'v1', data: '2026-07-03', client_id: C, comanda_id: 'c1', cantitate_kg: 10, pret_lei_kg: 8, status_plata: 'neplatit', suma_incasata_partial_lei: 30, data_incasare_partiala: '2026-07-05' }],
  vanzari_incasari: [{ id: 'i1', vanzare_id: 'v1', suma_lei: 30, data: '2026-07-05', metoda: 'cash', document_tip: 'chitanta', document_nr: '7' }],
  cheltuieli_diverse: [{ id: 'ch', data: '2026-06-01', categorie: 'Combustibil', descriere: 'motorină', suma_lei: 1234.5, parcela_id: P, metoda_plata: 'Transfer bancar' }],
  aplicari_tratament: [{ id: 'a1', parcela_id: P, status: 'aplicata', data_aplicata: '2026-06-09T22:30:00Z', metoda_aplicare: 'foliar', produs_id: F }],
  aplicari_tratament_produse: [
    { id: 'ap2', aplicare_id: 'a1', ordine: 2, produs_nume_snapshot: 'Zeamă', doza_l_per_ha: 2, cantitate_totala: 80, unitate_cantitate: 'ml' },
    { id: 'ap1', aplicare_id: 'a1', ordine: 1, produs_id: F, produs_nume_snapshot: 'Switch', substanta_activa_snapshot: 'ciprodinil', doza_ml_per_hl: 100, cantitate_totala: 40, unitate_cantitate: 'g', phi_zile_snapshot: 7 },
  ],
  produse_fitosanitare: [{ id: F, nume_comercial: 'Switch', tip: 'fungicid' }],
  activitati_agricole: [
    { id: 'l1', data_aplicare: '2026-05-01T08:00:00+03:00', parcela_id: P, tip_activitate: 'Altele: Plasă de umbrire' },
    { id: 'l2', data_aplicare: '2025-05-01T08:00:00+03:00', parcela_id: P, tip_activitate: 'Stropire', produs_utilizat: 'Topsin', doza: '10 g' },
  ],
  ajustari_stoc: [{ id: 's1', data: '2026-07-06', delta_kg: -3, tip: 'pierdere', categorie_pierdere: 'stricat', cultura: 'rosie' }],
}

const date = (tabele: DateExcel['tabele'], picate: DateExcel['picate'] = []): DateExcel => ({ tabele, picate })
const DESPRE = { numeFerma: 'Ferma Țîrlea & fiii', azi: '2026-12-31' }

async function citeste(tabele: DateExcel['tabele'], picate: DateExcel['picate'] = []) {
  const { continut } = await fisierExcelFerma(foiFerma(date(tabele, picate)), DESPRE)
  const carte = XLSX.read(continut, { type: 'array', cellFormula: true, cellNF: true })
  const foaie = (nume: string) => XLSX.utils.sheet_to_json<Record<string, unknown>>(carte.Sheets[nume], { raw: true, defval: null })
  return { carte, foaie }
}

describe('„Descarcă ferma în Excel” (promptul 53, §2)', () => {
  it('prima foaie e „Despre”, apoi doar foile cu rânduri, în ordinea lor', async () => {
    const { carte } = await citeste(TABELE)
    expect(carte.SheetNames).toEqual(['Despre', 'Parcele', 'Recoltări', 'Culegători', 'Clienți', 'Comenzi', 'Vânzări', 'Încasări', 'Cheltuieli', 'Tratamente', 'Lucrări', 'Stoc'])
  })

  it('nume în loc de id, zile ca date, sume și kg ca numere, cele mai vechi întâi', async () => {
    const { carte, foaie } = await citeste(TABELE)
    const recoltari = foaie('Recoltări')
    expect(recoltari[0]).toMatchObject({ Data: new Date(2026, 6, 1), Parcela: 'Solarul de la șosea', Culegător: 'Ioana Țîrlea', 'Total kg': 8 })
    expect(recoltari[1]).toMatchObject({ 'Total kg': 12.5, 'Kg calitatea a II-a': 2.5, 'Plata culesului (lei)': 56.25 })
    expect(carte.Sheets['Recoltări'].A2).toMatchObject({ t: 'n', w: '01.07.2026' })
    expect(foaie('Comenzi')).toMatchObject([
      { Produsul: 'Roșii proaspete', 'Total (lei)': 80, Starea: 'Livrată', Felul: 'Vânzare' },
      { Client: 'Vecinul', Felul: 'Gratuit / cadou', Starea: 'Confirmată' },
    ])
    expect(foaie('Vânzări')[0]).toMatchObject({ 'Total (lei)': 80, Plata: 'Încasată în parte', 'Rest de încasat (lei)': 50, Produsul: 'Roșii proaspete' })
    expect(foaie('Încasări')).toMatchObject([{ Din: 'Vânzare', 'Suma (lei)': 30, 'Cum s-a plătit': 'Numerar', Document: 'Chitanță nr. 7' }])
    expect(foaie('Cheltuieli')[0]).toMatchObject({ 'Suma (lei)': 1234.5, Parcela: 'Solarul de la șosea', 'Cum s-a plătit': 'Transfer' })
    expect(foaie('Stoc')[0]).toMatchObject({ 'Ce s-a întâmplat': 'Pierdere · stricat', Cultura: 'Roșii', 'Kg (minus = scăzut)': -3 })
  })

  it('nicio foaie nu arată un id sau note tehnice', async () => {
    const { carte } = await citeste(TABELE)
    const tot = carte.SheetNames.map((nume) => XLSX.utils.sheet_to_csv(carte.Sheets[nume])).join('\n')
    expect(tot).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/)
    expect(tot).not.toMatch(/tenant|_id|parcel-crops|undefined|null|NaN|\[object/)
    expect(tot).toContain('lângă fântână')
  })

  it('tratamentele: un rând pe produs cu doza lui, plus cele notate în vechile Activități; ziua e cea din România', async () => {
    const { foaie } = await citeste(TABELE)
    expect(foaie('Tratamente')).toMatchObject([
      { Produsul: 'Topsin', 'Unitatea dozei': '10 g' },
      { Data: new Date(2026, 5, 10), Felul: 'Stropire', Produsul: 'Switch', Doza: 100, 'Unitatea dozei': 'ml sau g la 100 l', Cantitatea: 40, Unitatea: 'g', 'Pauza până la cules (zile)': 7, Starea: 'Făcut' },
      { Produsul: 'Zeamă', Doza: 2, 'Unitatea dozei': 'l sau kg la ha' },
    ])
    expect(foaie('Lucrări')).toMatchObject([{ Lucrarea: 'Plasă de umbrire' }])
  })

  it('un text care începe cu „=” rămâne text, nu formulă', async () => {
    const { carte } = await citeste(TABELE)
    const celula = carte.Sheets['Clienți'].A2
    expect(celula.t).toBe('s')
    expect(celula.f).toBeUndefined()
    expect(celula.v).toBe('=HYPERLINK("http://rau","Apasă")')
    expect(carte.Sheets['Clienți'].B2).toMatchObject({ t: 's', v: '+40744112233' })
  })

  it('CSV-ul pe categorie: formulele primesc apostrof, telefoanele și numerele rămân', () => {
    const csv = rowsToCsv([{ a: '=1+1', b: '+40 744', c: -5, d: '-2+3+cmd|x', e: ['p1'] }])
    expect(csv).toContain(`"'=1+1","+40 744","-5","'-2+3+cmd|x","[""p1""]"`)
  })

  it('ferma goală: doar „Despre”, care spune că nu e nimic notat', async () => {
    const { carte } = await citeste({})
    expect(carte.SheetNames).toEqual(['Despre'])
    expect(XLSX.utils.sheet_to_csv(carte.Sheets.Despre)).toContain('Nu ai încă nimic notat.')
    expect(XLSX.utils.sheet_to_csv(carte.Sheets.Despre)).toContain('Ferma Țîrlea & fiii')
  })

  it('un tabel necitit nu le pierde pe celelalte și se spune ce lipsește', async () => {
    const carte = foiFerma(date({ ...TABELE, comenzi: undefined, culegatori: undefined }, ['comenzi', 'culegatori']))
    expect(carte.lipsesc).toEqual(['Culegători', 'Comenzi'])
    expect(carte.incomplete).toEqual(['Recoltări', 'Vânzări', 'Încasări'])
    expect(carte.foi.map((foaie) => foaie.nume)).toContain('Recoltări')
    expect(randuriDespre(carte, DESPRE).flat()).toContain('lipsește: descarcă fișierul din nou')
  })

  it('2.500 de recoltări: toate în foaie, cu totalul corect', async () => {
    const recoltari: Rand[] = Array.from({ length: 2500 }, (_, i) => ({ id: `r${i}`, data: '2026-07-01', parcela_id: P, cantitate_kg: 1.5 }))
    const { foaie } = await citeste({ ...TABELE, recoltari })
    const randuri = foaie('Recoltări')
    expect(randuri).toHaveLength(2500)
    expect(randuri.reduce((suma, rand) => suma + Number(rand['Total kg']), 0)).toBe(3750)
  })

  it('un text mai lung decât primește Excel nu strică fișierul', async () => {
    const { foaie } = await citeste({ cheltuieli_diverse: [{ id: 'x', data: '2026-01-01', descriere: 'a'.repeat(40_000), suma_lei: 1 }] })
    expect(String(foaie('Cheltuieli')[0].Ce)).toHaveLength(32_000)
  })

  it('numele fișierului și cultura cu soiul scris împreună', () => {
    expect(numeFisierFerma(DESPRE)).toBe('ferma-tirlea-fiii-2026-12-31.xlsx')
    expect(culturaSiSoi({ cultura: 'Zmeure Delniwa' })).toEqual({ cultura: 'Zmeură', soi: 'Delniwa' })
    expect(culturaSiSoi({ cultura: 'Floarea soarelui' })).toEqual({ cultura: 'Floarea-soarelui', soi: null })
    const solar = { id: 's', nume_parcela: 'Solar', tip_unitate: 'solar', cultura: null, nr_plante: null }
    const culturi = [
      { solar_id: 's', tip_planta: 'Rosii', soi: 'Siriana', nr_plante: 200, activa: true },
      { solar_id: 's', tip_planta: 'Ardei', soi: null, nr_plante: 50, activa: true },
      { solar_id: 's', tip_planta: 'Salată', soi: null, nr_plante: 10, activa: false },
    ]
    const foaie = foiFerma({ tabele: { parcele: [solar], culturi }, picate: [] }).foi.find((item) => item.nume === 'Parcele')!
    expect(foaie.randuri[0]).toEqual(expect.arrayContaining(['Roșii, Ardei', 'Siriana', 250]))
    expect(culturaSiSoi({ cultura: 'Mix fructe' })).toEqual({ cultura: 'Mix fructe', soi: null })
  })
})

describe('citirea pentru Excel', () => {
  /** Un client fals: `randuri` pe tabel, `max` rânduri pe cerere, erori pe tabel. */
  function client(randuri: Record<string, Rand[]>, erori: Record<string, { code?: string; message: string }> = {}, max = 1000) {
    const cereri: string[] = []
    const from = (tabel: string) => ({
      select: () => {
        const q = {
          eq: (coloana: string, valoare: string) => (cereri.push(`${tabel}:${coloana}=${valoare}`), q),
          or: (filtru: string) => (cereri.push(`${tabel}:${filtru}`), q),
          order: () => q,
          range: async (de: number, pana: number) =>
            erori[tabel] ? { data: null, error: erori[tabel] } : { data: (randuri[tabel] ?? []).slice(de, Math.min(pana + 1, de + max)), error: null },
        }
        return q
      },
    })
    return { client: { from } as unknown as ClientCitire, cereri }
  }

  it('toate paginile, doar rândurile fermei, progresul până la capăt', async () => {
    const recoltari = Array.from({ length: 2500 }, (_, i) => ({ id: `r${i}` }))
    const { client: fals, cereri } = client({ recoltari })
    const progres: number[] = []
    const rezultat = await citesteDateExcel(fals, 't-1', (gata) => progres.push(gata))
    expect(rezultat.tabele.recoltari).toHaveLength(2500)
    expect(progres.at(-1)).toBe(TABELE_EXCEL.length)
    for (const tabel of TABELE_EXCEL) expect(cereri.some((cerere) => cerere.startsWith(`${tabel}:`) && cerere.includes('t-1'))).toBe(true)
  })

  it('un tabel picat se numește; unul care lipsește din bază e doar gol', async () => {
    const { client: fals } = client({}, { comenzi: { message: 'Failed to fetch' }, vanzari_incasari: { code: 'PGRST205', message: 'nu există' } })
    expect((await citesteDateExcel(fals, 't-1')).picate).toEqual(['comenzi'])
  })
})

it('„Alte formate”: JSON-ul are tot ce se șterge odată cu ferma, în afara cheilor Google', () => {
  const lipsa = [...TENANT_SCOPED_DELETE_ORDER, ...TREATMENT_CHAIN_DELETE_ORDER].filter((tabel) => !(GDPR_TABLES as readonly string[]).includes(tabel))
  expect(lipsa).toEqual(['integrations_google_contacts'])
})
