import { describe, expect, it } from 'vitest'

import { getParcelaCropRows } from '@/lib/parcele/crop-config'
import { culturaSoi } from '@/lib/parcele/card'
import { getCulturiOptions } from '@/lib/parcele/culturi'
import { cheieCultura, culturiDeAratat, culturileFermei, numeCulturaScrisa } from '@/lib/parcele/culturi-ferma'
import { completeazaCulturiSolar, solariiFaraCultura } from '@/lib/parcele/culturi-solar'
import { draftDinParcela } from '@/lib/parcele/formular-parcela'
import {
  MANUAL_CULTURE_OPTION_VALUE,
  getCultureSelectValue,
  getCulturiOptionsForTip,
  getSoiOptionsForCultura,
  isKnownCultureForTip,
} from '@/lib/parcele/parcel-form-options'
import { listStadiiPentruGrup } from '@/lib/parcele/stadii-canonic'
import { grupBiologicParcela } from '@/lib/parcele/stadiu-curent'
import { culturaDinParcela, eticheta, grupPlan, listaStadiiPlanNou, numePlanPropus } from '@/lib/plan/model'
import { foiFerma } from '@/lib/setari/excel/foi'
import { etichetaStocFerma, stocPeCultura } from '@/lib/stocuri/pe-cultura'
import { alegeProdusCultura, culturaDinText } from '@/lib/supabase/queries/produse-cultura'
import type { Parcela } from '@/lib/supabase/queries/parcele'

const TIPURI = ['camp', 'livada', 'cultura_mare'] as const
const dinFormular = TIPURI.flatMap((tip) =>
  getCulturiOptionsForTip(tip)
    .filter((option) => option.value !== MANUAL_CULTURE_OPTION_VALUE)
    .map((option) => ({ tip, nume: option.value })),
)

/** Cum scria formularul până la promptul 53: rândurile rămân așa în bază. */
const FORME_VECHI: Record<string, string> = {
  Mur: 'Mure', Afin: 'Afine', Căpșun: 'Căpșuni', Coacăz: 'Coacăze', Agriș: 'Agrișe', Măr: 'Mere', Păr: 'Pere', Prun: 'Prune',
  Cireș: 'Cireșe', Vișin: 'Vișine', Cais: 'Caise', Piersic: 'Piersici', Nuc: 'Nuci', Alun: 'Alune', Cartof: 'Cartofi',
}

describe('numele culturilor din formular', () => {
  it('sunt cele obișnuite', () => {
    const nume = dinFormular.map((item) => item.nume)
    expect(nume).toEqual(
      expect.arrayContaining(['Zmeură', 'Mure', 'Afine', 'Căpșuni', 'Coacăze', 'Agrișe', 'Mere', 'Pere', 'Prune', 'Cireșe', 'Vișine', 'Caise', 'Piersici', 'Nuci', 'Alune']),
    )
  })

  it.each(dinFormular)('$nume ($tip): același nume pe card, la stoc, comenzi, plan și export', ({ tip, nume }) => {
    const parcela = { id: 'p1', nume_parcela: 'P', tip_unitate: tip, cultura: nume, tip_fruct: nume, soi_plantat: nume }
    const cheie = cheieCultura(nume)!
    expect(culturaSoi(parcela)).toBe(nume)
    expect(culturileFermei([parcela])).toEqual([expect.objectContaining({ cheie, nume })])
    expect(etichetaStocFerma(culturileFermei([parcela]))).toContain(nume)
    expect(numePlanPropus(2027, culturaDinParcela(nume))).toBe(`${nume} 2027`)
    const foaie = foiFerma({ tabele: { parcele: [parcela] }, picate: [] }).foi.find((item) => item.nume === 'Parcele')!
    expect(foaie.randuri[0]).toContain(nume)
  })

  it.each(dinFormular)('$nume ($tip): soiuri propuse, stadii și produs', ({ tip, nume }) => {
    expect(isKnownCultureForTip(tip, nume)).toBe(true)
    expect(getSoiOptionsForCultura(nume).length).toBeGreaterThan(1)
    const grup = grupBiologicParcela({ cultura: nume })
    expect(grup).not.toBeNull()
    expect(grupPlan(culturaDinParcela(nume))).toBe(grup)
    expect(listaStadiiPlanNou(culturaDinParcela(nume))).toEqual(listStadiiPentruGrup(grup))
    const cultura = culturaDinText(nume)!
    const produs = { id: 'x', nume: `${nume} proaspete`, status: 'activ', created_at: null }
    expect(alegeProdusCultura([produs], cultura)).toEqual(produs)
  })

  it.each(Object.entries(FORME_VECHI))('forma veche „%s” se arată „%s”, cu aceeași cheie, aceleași soiuri și stadii', (veche, noua) => {
    expect(numeCulturaScrisa(veche)).toBe(noua)
    expect(cheieCultura(veche)).toBe(cheieCultura(noua))
    expect(culturaSoi({ cultura: veche, tip_fruct: veche, soi_plantat: veche })).toBe(noua)
    expect(getSoiOptionsForCultura(veche)).toEqual(getSoiOptionsForCultura(noua))
    expect(grupBiologicParcela({ cultura: veche })).toBe(grupBiologicParcela({ cultura: noua }))
    const tip = TIPURI.find((item) => isKnownCultureForTip(item, noua))!
    expect(getCultureSelectValue(tip, veche)).toBe(noua)
    const draft = draftDinParcela({ id: 'p', tip_unitate: tip, cultura: veche, tip_fruct: veche, soi_plantat: veche } as Parcela, 2026)
    expect(draft).toMatchObject({ cultura: noua, soi: '' })
  })

  it('ce a scris omul rămâne cum a scris', () => {
    for (const text of ['Zmeure Delniwa', 'Mix fructe', 'Afine Bluecrop', 'Viță de vie']) expect(numeCulturaScrisa(text)).toBe(text)
    expect(cheieCultura('Zmeure Delniwa')).toBe('zmeur')
  })

  it('stocul adună formele vechi și noi ale aceleiași culturi', () => {
    const culturi = culturileFermei([{ cultura: 'Mur' }, { cultura: 'Mure' }, { cultura: 'Măr' }])
    expect(culturi.map((item) => [item.nume, item.parcele])).toEqual([['Mure', 2], ['Mere', 1]])
    const stoc = stocPeCultura(
      [
        { sursa: 'recoltat', cultura: 'mur', kg: 10 },
        { sursa: 'recoltat', cultura: 'mure', kg: 5 },
        { sursa: 'livrat', cultura: 'Mure proaspete', kg: 3 },
      ],
      culturi,
    )
    expect(stoc.find((item) => item.cheie === 'mur')?.disponibil).toBe(12)
  })
})

describe('culturile fără zmeură', () => {
  it('grâul are stadiile lui, fără lăstari, floricane sau „Repausul tufei”', () => {
    const stadii = listaStadiiPlanNou(culturaDinParcela('Grâu')).map((cod) => eticheta(cod, culturaDinParcela('Grâu')))
    expect(stadii).toEqual(['Semănat / răsărire', 'Creștere vegetativă', 'Înflorit', 'Pârgă', 'Maturitate', 'Post-recoltare'])
  })

  it('o cultură necunoscută nu devine zmeură în plan', () => {
    expect(grupPlan(culturaDinParcela('Mix fructe'))).toBeNull()
    expect(culturaDinParcela(null)).toBe('alta')
    expect(numePlanPropus(2027, culturaDinParcela(null))).toBe('Plan 2027')
    expect(eticheta('repaus_vegetativ', culturaDinParcela('Viță de vie'))).toBe('Repaus vegetativ')
  })
})

describe('culturile din solar', () => {
  const solar = { id: 's1', nume_parcela: 'Solar 1', tip_unitate: 'solar', cultura: null, tip_fruct: null, soi: null, nr_plante: null }
  const rand = (tip_planta: string, extra = {}) => ({ solar_id: 's1', tip_planta, soi: null, nr_plante: null, activa: true, ...extra })

  it.each(getCulturiOptions('solar').filter((item) => item !== 'Altele'))('„%s” ajunge pe card și între culturile fermei', (nume) => {
    const [parcela] = completeazaCulturiSolar([solar], [rand(nume)])
    expect(culturaSoi(parcela!)).toBe(nume)
    expect(culturileFermei([parcela!]).map((item) => item.nume)).toEqual([nume])
  })

  it('un solar cu roșii: soiul, plantele, stadiile și cultura recoltării', () => {
    const [parcela] = completeazaCulturiSolar([solar], [rand('Rosii', { soi: 'Siriana F1', nr_plante: 200 })])
    expect(culturaSoi(parcela!)).toBe('Roșii Siriana F1')
    expect(parcela!.nr_plante).toBe(200)
    expect(grupBiologicParcela(parcela!)).toBe('solanacee')
    expect(getParcelaCropRows(parcela!)).toEqual([expect.objectContaining({ culture: 'Roșii', variety: 'Siriana F1' })])
  })

  it('mai multe culturi: toate la stoc, iar recoltarea întreabă care', () => {
    const [parcela] = completeazaCulturiSolar([solar], [rand('Roșii'), rand('Castraveți'), rand('Roșii', { soi: 'Buzău' }), rand('Ardei', { activa: false })])
    expect(parcela!.cultura).toBe('Roșii, Castraveți')
    expect(culturileFermei([parcela!]).map((item) => item.nume).sort()).toEqual(['Castraveți', 'Roșii'])
    expect(getParcelaCropRows(parcela!)).toHaveLength(2)
    expect(grupBiologicParcela(parcela!)).toBe('solanacee')
  })

  it('cultura scrisă pe parcelă (demo, solarii vechi) nu se atinge', () => {
    const vechi = { ...solar, cultura: 'Ardei' }
    expect(solariiFaraCultura([vechi, { ...solar, tip_unitate: 'camp' }])).toEqual([])
    expect(completeazaCulturiSolar([vechi], [rand('Roșii')])).toEqual([vechi])
  })

  it('la editarea solarului cultura lui nu ajunge în formularul parcelei', () => {
    const [parcela] = completeazaCulturiSolar([solar], [rand('Roșii')])
    expect(draftDinParcela(parcela as unknown as Parcela, 2026)).toMatchObject({ tip: 'solar', cultura: '', soi: '' })
  })

  it('solar fără culturi încă: ferma are parcelă, deci nu „Adaugă întâi o parcelă”', () => {
    expect(culturiDeAratat([solar])).toBeNull()
    expect(culturiDeAratat([])).toEqual([])
  })
})
