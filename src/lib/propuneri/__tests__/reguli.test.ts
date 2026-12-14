// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { praguriPret } from '@/lib/bani/pret-verificare'
import type { PretStandard } from '@/lib/pret-standard'
import type { ProdusCatalog } from '@/lib/tratamente/model'

import { potrivesteParcele } from '../potrivire'
import { deSalvatToate, dozaDinText, evalueaza, cheiaRandului, type ContextPropuneri, type RandPropunere } from '../reguli'
import type { Propunere } from '../schema'
import { pareMaiMulte, spunePeKg, spuneTotal } from '../text'

const AZI = '2026-12-14'

const propunere = (peste: Partial<Propunere> & { fel: Propunere['fel']; text: string }): Propunere => ({
  data: null,
  persoana: null,
  parcele: [],
  produse: [],
  cantitate: null,
  unitate: null,
  calitate: null,
  suma: null,
  suma_fel: null,
  plata: null,
  lucrare: null,
  nota: null,
  neclare: [],
  ...peste,
})

const rand = (poz: number, citit: Propunere, peste: Partial<RandPropunere> = {}): RandPropunere => ({
  poz,
  citit,
  alegeri: {},
  scos: false,
  salvat: false,
  eroare: null,
  ...peste,
})

const parcela = (id: string, nume: string) => ({ id, nume_parcela: nume, suprafata_m2: 1000, nr_plante: 400, rol: 'comercial' })
const produs = (id: string, nume: string) => ({ id, nume_comercial: nume, tip: 'fungicid', tenant_id: 'f', substanta_activa: '', phi_zile: 7, frac_irac: null }) as unknown as ProdusCatalog

const PRET: PretStandard = { inceput: 40, varf: 30, mediu: 35, perioada: 'mediu', activ: 30, configurabil: true } as PretStandard

const context = (fraza: string, peste: Partial<ContextPropuneri> = {}): ContextPropuneri => ({
  azi: AZI,
  fraza,
  parcele: [parcela('m1', 'Maravilla 1'), parcela('m2', 'Maravilla 2'), parcela('d1', 'Delniwa')],
  culegatori: [
    { id: 'alex', nume_prenume: 'Alex Popa', tarif_lei_kg: 3 },
    { id: 'vali', nume_prenume: 'Vali Rusu', tarif_lei_kg: null },
    { id: 'ion', nume_prenume: 'Ion Alexa', tarif_lei_kg: 3 },
  ],
  clienti: [
    { id: 'maria', nume_client: 'Maria Ionescu', pret_negociat_lei_kg: 28 },
    { id: 'hotel', nume_client: 'Hotel Bucovina' },
  ],
  catalog: [produs('switch', 'Switch 62.5 WG'), produs('topas', 'Topas 100 EC')],
  pretStandard: PRET,
  praguri: praguriPret(30),
  culturi: 1,
  parceleInPauza: () => new Set(),
  areAvertismente: () => false,
  drepturi: { recoltare: true, comanda: true, vanzare: true, tratament: true, cheltuiala: true, lucrare: true },
  ...peste,
})

const coduri = (r: RandPropunere, ctx: ContextPropuneri) => evalueaza(r, ctx).lipsa.map((lipsa) => lipsa.cod)

describe('parcele și oameni', () => {
  const parcele = context('').parcele

  it('„Maravilla” cu două parcele: nu alege; „Maravilla 2” și „Delniwa”: alege', () => {
    expect(potrivesteParcele(['Maravilla'], parcele)).toMatchObject({ ids: [], ambigue: [{ spus: 'Maravilla', candidati: [{ id: 'm1' }, { id: 'm2' }] }] })
    expect(potrivesteParcele(['la Maravilla 2', 'delniwa'], parcele).ids).toEqual(['m2', 'd1'])
    expect(potrivesteParcele(['toate parcelele'], parcele).ids).toEqual(['m1', 'm2', 'd1'])
    expect(potrivesteParcele(['Heritage'], parcele).negasite).toEqual(['Heritage'])
  })

  it('alegerea parcelei ambigue completează rândul', () => {
    const citit = propunere({ fel: 'recoltare', text: 'Alex a cules 40 kg la Maravilla', persoana: 'Alex', parcele: ['Maravilla'], cantitate: 40, unitate: 'kg' })
    const ctx = context(citit.text)
    expect(coduri(rand(0, citit), ctx)).toEqual(['parcela'])
    expect(evalueaza(rand(0, citit, { alegeri: { parcele: { maravilla: 'm2' } } }), ctx)).toMatchObject({ gata: true, parcelaIds: ['m2'], kg: 40 })
  })

  it('doi oameni cu același nume, culegător nou, tarif lipsă', () => {
    const baza = { fel: 'recoltare' as const, text: 'x', parcele: ['Delniwa'], cantitate: 5 }
    expect(coduri(rand(0, propunere({ ...baza, persoana: 'Alex' })), context('x'))).toEqual([])
    expect(coduri(rand(0, propunere({ ...baza, persoana: 'Gigel' })), context('x'))).toEqual(['culegator'])
    expect(coduri(rand(0, propunere({ ...baza, persoana: 'Vali' })), context('x'))).toEqual(['tarif'])
    const doi = context('x', { culegatori: [{ id: 'a', nume_prenume: 'Alex Popa', tarif_lei_kg: 3 }, { id: 'b', nume_prenume: 'Alex Rusu', tarif_lei_kg: 3 }] })
    expect(evalueaza(rand(0, propunere({ ...baza, persoana: 'Alex' })), doi).lipsa[0].text).toBe('care „Alex”?')
  })

  it('kilogramele nespuse nu se inventează; parcela în pauză trece prin formular', () => {
    const citit = propunere({ fel: 'recoltare', text: 'x', persoana: 'Alex Popa', parcele: ['Delniwa'] })
    expect(coduri(rand(0, citit), context('x'))).toEqual(['kg'])
    expect(coduri(rand(0, { ...citit, cantitate: 3 }), context('x', { parceleInPauza: () => new Set(['d1']) }))).toEqual(['pauza'])
  })
})

describe('banii neconfirmați', () => {
  const fraza = 'Am vândut Mariei 20 de kile cu 30 lei, a plătit cash'
  const vanzare = propunere({ fel: 'vanzare', text: fraza, persoana: 'Maria Ionescu', cantitate: 20, unitate: 'kg', suma: 30, suma_fel: 'neclar', plata: 'cash' })

  it('pragurile propun 30 lei/kg, dar „Salvează toate” nu ia rândul până la „Prețul e corect”', () => {
    const ctx = context(fraza)
    const evaluare = evalueaza(rand(0, vanzare), ctx)
    expect(evaluare).toMatchObject({ gata: false, pret: 30, total: 600, confirmare: { buton: 'Prețul e corect', confirmata: false } })
    expect(deSalvatToate([rand(0, vanzare)], ctx)).toEqual([])

    const confirmat = rand(0, vanzare, { alegeri: { confirmat: evaluare.confirmare!.semnatura } })
    expect(evalueaza(confirmat, ctx).gata).toBe(true)
    expect(deSalvatToate([confirmat], ctx)).toHaveLength(1)
  })

  it('la altă cantitate, alt preț sau alt client, confirmarea se cere din nou', () => {
    const ctx = context(fraza)
    const semnatura = evalueaza(rand(0, vanzare), ctx).confirmare!.semnatura
    for (const schimbat of [
      rand(0, { ...vanzare, cantitate: 21 }, { alegeri: { confirmat: semnatura } }),
      rand(0, { ...vanzare, suma: 32 }, { alegeri: { confirmat: semnatura } }),
      rand(0, vanzare, { alegeri: { confirmat: semnatura, persoana: 'hotel' } }),
    ]) {
      expect(evalueaza(schimbat, ctx).gata).toBe(false)
      expect(deSalvatToate([schimbat], ctx)).toEqual([])
    }
  })

  it('prețul clientului sau cel standard, la o vânzare fără preț spus, se confirmă', () => {
    const fara = { ...vanzare, suma: null, suma_fel: null }
    expect(evalueaza(rand(0, fara), context(fraza))).toMatchObject({ gata: false, pret: 28, confirmare: { text: expect.stringContaining('prețul lui Maria Ionescu') } })
    expect(evalueaza(rand(0, { ...fara, persoana: null }), context(fraza))).toMatchObject({ gata: false, pret: 30, confirmare: { text: expect.stringContaining('prețul standard') } })
    expect(coduri(rand(0, fara), context(fraza, { pretStandard: null, clienti: [{ id: 'maria', nume_client: 'Maria Ionescu' }] }))).toContain('pret')
  })

  it('spus limpede („lei pe kilogram”, „în total”) nu cere confirmare; dacă numărul nu e în frază, cere', () => {
    const limpede = 'Am vândut 20 kg cu 30 de lei pe kilogram, cash'
    expect(evalueaza(rand(0, { ...vanzare, persoana: null, text: limpede, suma_fel: 'pe_unitate' }), context(limpede))).toMatchObject({ gata: true, pret: 30, confirmare: null })
    const total = 'Am vândut 20 kg, 600 lei în total, cash'
    expect(evalueaza(rand(0, { ...vanzare, persoana: null, text: total, suma: 600, suma_fel: 'total' }), context(total))).toMatchObject({ gata: true, pret: 30, total: 600 })
    expect(evalueaza(rand(0, { ...vanzare, persoana: null, text: limpede, suma: 31, suma_fel: 'pe_unitate' }), context(limpede)).gata).toBe(false)
  })

  it('un preț spus limpede, dar mult în afara pragurilor, se confirmă', () => {
    const text = 'Am vândut 20 kg cu 5 lei pe kilogram cash'
    const evaluare = evalueaza(rand(0, { ...vanzare, persoana: null, text, suma: 5, suma_fel: 'pe_unitate' }), context(text))
    expect(evaluare.confirmare).toMatchObject({ confirmata: false })
  })

  it('când merg și „pe kilogram” și „în total” (sau niciuna), alege omul, iar alegerea confirmă', () => {
    const text = 'vândut 2 kg cu 40 cash'
    const doua = { ...vanzare, persoana: null, text, cantitate: 2, suma: 40 }
    const ctx = context(text)
    const evaluare = evalueaza(rand(0, doua), ctx)
    expect(evaluare.lipsa.map((l) => l.cod)).toEqual(['pret_fel'])
    const total = evaluare.optiuniPret.find((o) => o.fel === 'total')!
    expect(evalueaza(rand(0, doua, { alegeri: { pretFel: 'total', confirmat: total.semnatura } }), ctx)).toMatchObject({ gata: true, pret: 20, total: 40 })
  })

  it('cheltuiala cu suma neclară cere „Suma e corectă”; cea spusă limpede, nu', () => {
    const saci = 'Am luat 3 saci de îngrășământ cu 450 lei'
    const citit = propunere({ fel: 'cheltuiala', text: saci, cantitate: 3, unitate: 'saci', suma: 450, suma_fel: 'neclar' })
    const evaluare = evalueaza(rand(0, citit), context(saci))
    expect(evaluare).toMatchObject({ gata: false, suma: 450, categorie: 'Îngrășăminte', confirmare: { buton: 'Suma e corectă' } })
    expect(deSalvatToate([rand(0, citit)], context(saci))).toEqual([])
    expect(evalueaza(rand(0, citit, { alegeri: { confirmat: evaluare.confirmare!.semnatura } }), context(saci)).gata).toBe(true)

    const motorina = 'Am dat 200 lei pe motorină'
    expect(evalueaza(rand(0, propunere({ fel: 'cheltuiala', text: motorina, suma: 200, suma_fel: 'neclar' })), context(motorina))).toMatchObject({ gata: true, categorie: 'Combustibil' })
    const bucata = '3 saci cu 150 lei fiecare'
    expect(evalueaza(rand(0, propunere({ fel: 'cheltuiala', text: bucata, cantitate: 3, suma: 150, suma_fel: 'pe_unitate' })), context(bucata))).toMatchObject({ gata: false, suma: 450 })
  })
})

describe('vânzare, comandă, drepturi', () => {
  const text = 'vândut Mariei 10 kg cu 30 lei pe kilogram'
  const baza = propunere({ fel: 'vanzare', text, persoana: 'Maria Ionescu', cantitate: 10, suma: 30, suma_fel: 'pe_unitate' })

  it('plata nespusă se cere; neplătit devine comandă de azi', () => {
    expect(coduri(rand(0, baza), context(text))).toEqual(['plata'])
    const neplatit = evalueaza(rand(0, baza, { alegeri: { plata: 'neplatit' } }), context(text))
    expect(neplatit).toMatchObject({ fel: 'comanda', gata: true, data: AZI })
  })

  it('vânzarea de ieri nu se salvează până la „A fost azi”', () => {
    const ieri = { ...baza, data: '2026-12-13', plata: 'cash' as const }
    expect(coduri(rand(0, ieri), context(text))).toEqual(['azi'])
    expect(evalueaza(rand(0, ieri, { alegeri: { azi: true } }), context(text))).toMatchObject({ gata: true, data: AZI })
  })

  it('comanda cere ziua livrării și clientul', () => {
    const comanda = propunere({ fel: 'comanda', text, persoana: 'Gigel', cantitate: 10, suma: 30, suma_fel: 'pe_unitate' })
    expect(coduri(rand(0, comanda), context(text))).toEqual(['data'])
    expect(evalueaza(rand(0, { ...comanda, data: '2026-12-15' }), context(text))).toMatchObject({ gata: true, persoana: { id: null, nume: 'Gigel' } })
    expect(coduri(rand(0, { ...comanda, data: '2026-12-15', persoana: null }), context(text))).toEqual(['client'])
  })

  it('fără drept pe modul: „Nu ai drept”, nu se salvează', () => {
    const ctx = context(text, { drepturi: { recoltare: true, comanda: true, vanzare: false, tratament: false, cheltuiala: false, lucrare: false } })
    const platit = rand(0, { ...baza, plata: 'cash' })
    expect(evalueaza(platit, ctx)).toMatchObject({ drept: false, gata: false })
    expect(deSalvatToate([platit], ctx)).toEqual([])
  })

  it('necunoscutul rămâne în listă și nu se salvează', () => {
    const r = rand(0, propunere({ fel: 'necunoscut', text: 'ceva' }))
    expect(evalueaza(r, context('ceva'))).toMatchObject({ gata: false, drept: false })
  })
})

describe('tratament, lucrare, cele trei fraze', () => {
  it('doza pe hectar, la 100 l și pe plantă', () => {
    expect(dozaDinText(1, 'kg/ha')).toEqual({ metoda: 'stropire', mod: 'ha', unitate: 'g', doza: 1 })
    expect(dozaDinText(200, 'ml/100l')).toEqual({ metoda: 'stropire', mod: 'hl', unitate: 'ml', doza: 200 })
    expect(dozaDinText(500, 'g/ha')).toEqual({ metoda: 'stropire', mod: 'ha', unitate: 'g', doza: 0.5 })
    expect(dozaDinText(5, 'g/planta')).toMatchObject({ metoda: 'fertirigare', doza: 5 })
    expect(dozaDinText(2, 'saci')).toBeNull()
  })

  it('„Am stropit Maravilla 1 cu Switch, 1 kg la hectar, ieri”', () => {
    const fraza = 'Am stropit Maravilla 1 cu Switch, 1 kg la hectar, ieri'
    const citit = propunere({ fel: 'tratament', text: fraza, data: '2026-12-13', parcele: ['Maravilla 1'], produse: [{ nume: 'Switch', doza: 1, doza_unitate: 'kg/ha' }] })
    const evaluare = evalueaza(rand(0, citit), context(fraza))
    expect(evaluare).toMatchObject({ gata: true, data: '2026-12-13', ciorna: { metoda: 'stropire', mod: 'ha', parcelaIds: ['m1'], produse: [{ produsId: 'switch', doza: 1, unitate: 'g' }] } })
    const faraSuprafata = context(fraza, { parcele: [{ ...parcela('m1', 'Maravilla 1'), suprafata_m2: null }] })
    expect(coduri(rand(0, citit), faraSuprafata)).toEqual(['doza'])
  })

  it('„Alex 40 kg, Vali 32 kg și Ion 28 kg, toți la Delniwa” → trei recoltări', () => {
    const fraza = 'Alex a cules 40 kg, Vali 32 kg și Ion 28 kg, toți la Delniwa'
    const ctx = context(fraza)
    const randuri = [
      ['Alex', 40],
      ['Vali', 32],
      ['Ion', 28],
    ].map(([persoana, cantitate], poz) => rand(poz, propunere({ fel: 'recoltare', text: fraza, persoana: persoana as string, cantitate: cantitate as number, parcele: ['Delniwa'] })))
    expect(randuri.map((r) => evalueaza(r, ctx).gata)).toEqual([true, false, true])
    expect(deSalvatToate(randuri, ctx).map((item) => item.rand.poz)).toEqual([0, 2])
  })

  it('„3 saci de îngrășământ cu 450 lei și am tăiat la Delniwa”: cheltuială + lucrare, lucrarea la coadă', () => {
    const fraza = '3 saci de îngrășământ cu 450 lei și am tăiat la Delniwa'
    const ctx = context(fraza)
    const lucrare = rand(0, propunere({ fel: 'lucrare', text: 'am tăiat la Delniwa', parcele: ['Delniwa'], lucrare: 'tăiat' }))
    const recoltare = rand(1, propunere({ fel: 'recoltare', text: fraza, persoana: 'Alex Popa', parcele: ['Delniwa'], cantitate: 1 }))
    expect(evalueaza(lucrare, ctx)).toMatchObject({ gata: true, lucrare: { tip: 'taiere', parcelaIds: ['d1'] } })
    expect(deSalvatToate([lucrare, recoltare], ctx).map((item) => item.evaluare.fel)).toEqual(['recoltare', 'lucrare'])
  })

  it('cheile rândurilor vin din cheia listei', () => {
    const cheie = '11111111-2222-4333-8444-555555555555'
    expect(cheiaRandului(cheie, 1)).toBe(cheiaRandului(cheie, 1))
    expect(new Set([0, 1, 2].map((poz) => cheiaRandului(cheie, poz))).size).toBe(3)
  })
})

describe('textul frazei', () => {
  it('recunoaște „pe kilogram” și „în total”', () => {
    for (const text of ['30 lei pe kilogram', '30 de lei/kg', 'cu 30 lei kilogramul']) expect(spunePeKg(text)).toBe(true)
    for (const text of ['20 kg cu 30 lei', 'pe kilogram de zmeură']) expect(spunePeKg(text)).toBe(false)
    expect(spuneTotal('450 lei în total')).toBe(true)
    expect(spuneTotal('450 lei')).toBe(false)
  })

  it('recunoaște o frază cu mai multe înregistrări', () => {
    expect(pareMaiMulte('Alex a cules 40 kg, Vali 32 kg și am stropit la Delniwa')).toBe(true)
    expect(pareMaiMulte('Am vândut 10 kg și am cumpărat motorină de 200 lei')).toBe(true)
    expect(pareMaiMulte('Maria vrea 5 kg mâine')).toBe(false)
    expect(pareMaiMulte('Cât am vândut și cât am cumpărat luna asta?')).toBe(false)
    expect(pareMaiMulte('cat am vandut si cat am cumparat luna asta')).toBe(false)
  })
})

describe('cele trei fraze din prompt, cu răspunsuri simulate', () => {
  const evalueazaToate = (fraza: string, propuneri: Propunere[], peste: Partial<ContextPropuneri> = {}) => {
    const ctx = context(fraza, peste)
    return { randuri: propuneri.map((citit, poz) => rand(poz, citit)), ctx }
  }

  it('„azi Alex 40 kg, Paula 35 și Maria 28 la Maravilla”: trei recoltări; parcela se alege, cine e nou se spune', () => {
    const fraza = 'azi Alex 40 kg, Paula 35 și Maria 28 la Maravilla'
    const kg = (persoana: string, cantitate: number) => propunere({ fel: 'recoltare', text: fraza, persoana, cantitate, unitate: 'kg', parcele: ['Maravilla'] })
    const { randuri, ctx } = evalueazaToate(fraza, [kg('Alex', 40), kg('Paula', 35), kg('Maria', 28)])
    expect(randuri.map((r) => evalueaza(r, ctx).kg)).toEqual([40, 35, 28])
    expect(randuri.map((r) => coduri(r, ctx))).toEqual([['parcela'], ['culegator', 'parcela'], ['culegator', 'parcela']].map((c) => expect.arrayContaining(c) as unknown))
    const alese = randuri.map((r) => ({ ...r, alegeri: { parcele: { maravilla: 'm1' } } }))
    expect(deSalvatToate(alese, ctx).map((item) => item.rand.poz)).toEqual([0])
  })

  it('„ieri am stropit parcela 2 cu Switch 1 kg/ha și am cumpărat 3 saci … cu 450 lei”: tratament și cheltuială', () => {
    const fraza = 'ieri am stropit parcela 2 cu Switch 1 kg/ha și am cumpărat 3 saci de îngrășământ cu 450 lei'
    const ieri = '2026-12-13'
    const { randuri, ctx } = evalueazaToate(
      fraza,
      [
        propunere({ fel: 'tratament', text: 'ieri am stropit parcela 2 cu Switch 1 kg/ha', data: ieri, parcele: ['parcela 2'], produse: [{ nume: 'Switch', doza: 1, doza_unitate: 'kg/ha' }] }),
        propunere({ fel: 'cheltuiala', text: 'am cumpărat 3 saci de îngrășământ cu 450 lei', data: ieri, cantitate: 3, unitate: 'saci', suma: 450, suma_fel: 'neclar' }),
      ],
      { parcele: [parcela('p1', 'Parcela 1'), parcela('p2', 'Parcela 2')] },
    )
    expect(evalueaza(randuri[0], ctx)).toMatchObject({ fel: 'tratament', gata: true, data: ieri, parcelaIds: ['p2'] })
    // „450 lei” pentru „3 saci”: suma se confirmă înainte de „Salvează toate”.
    expect(evalueaza(randuri[1], ctx)).toMatchObject({ fel: 'cheltuiala', gata: false, suma: 450, categorie: 'Îngrășăminte' })
    expect(deSalvatToate(randuri, ctx).map((item) => item.evaluare.fel)).toEqual(['tratament'])
  })

  it('„am vândut 20 kg lui Ion cu 30 lei, a plătit cash, și 10 kg la poartă”: două vânzări, niciuna fără confirmare', () => {
    const fraza = 'am vândut 20 kg lui Ion cu 30 lei, a plătit cash, și 10 kg la poartă'
    const { randuri, ctx } = evalueazaToate(
      fraza,
      [
        propunere({ fel: 'vanzare', text: 'am vândut 20 kg lui Ion cu 30 lei, a plătit cash', persoana: 'Ion', cantitate: 20, unitate: 'kg', suma: 30, suma_fel: 'neclar', plata: 'cash' }),
        propunere({ fel: 'vanzare', text: '10 kg la poartă', cantitate: 10, unitate: 'kg' }),
      ],
      { clienti: [{ id: 'ion', nume_client: 'Ion Vasile' }] },
    )
    expect(evalueaza(randuri[0], ctx)).toMatchObject({ pret: 30, total: 600, gata: false, confirmare: { confirmata: false } })
    expect(coduri(randuri[1], ctx)).toEqual(expect.arrayContaining(['plata', 'confirma']))
    expect(deSalvatToate(randuri, ctx)).toEqual([])
  })
})
