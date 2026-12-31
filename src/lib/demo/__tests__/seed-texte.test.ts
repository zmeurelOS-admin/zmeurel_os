import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { culturaSoi } from '@/lib/parcele/card'
import { culturileFermei, cheieCultura } from '@/lib/parcele/culturi-ferma'
import { grupBiologicParcela } from '@/lib/parcele/stadiu-curent'
import { culturaDinParcela } from '@/lib/plan/model'
import { etichetaStocFerma } from '@/lib/stocuri/pe-cultura'
import { culturaDinText } from '@/lib/supabase/queries/produse-cultura'

/** Textele demo-ului (promptul 52): citite din sursa seed-ului, ca un rând nou să nu aducă greșelile înapoi. */
const DIR = path.join(process.cwd(), 'src/lib/demo')
const sursa = readdirSync(DIR)
  .filter((nume) => nume.endsWith('.ts'))
  .map((nume) => readFileSync(path.join(DIR, nume), 'utf8'))
  .join('\n')

/** Rândurile de parcele din seed: `['Nume', 'camp', 'Cultură', …]`. */
const parcele = [...sursa.matchAll(/\['([^']+)', '(?:camp|solar)', '([^']+)', \d+, '(?:comercial|personal)'/g)].map(
  ([, nume, cultura]) => ({ nume: nume!, cultura: cultura! })
)
const cuCultura = (cultura: string) => ({ cultura, soi_plantat: cultura, tip_fruct: cultura })

describe('textele din seed-ul demo', () => {
  it('nu are „Zmeure” și nici firme reale', () => {
    expect(sursa).not.toMatch(/Zmeure(?![a-zăâîșț])/)
    expect(sursa).not.toContain('Mega Image')
    expect(sursa).not.toContain('Selgros')
    expect(sursa).toContain('Magazinul Verde')
    expect(sursa).toContain('Depozitul de fructe')
  })

  it('culturile au diacritice', () => {
    for (const { cultura } of parcele) expect(cultura).not.toMatch(/^(Rosii|Castraveti|Rasaduri|Ciresi|Grau)$/)
  })

  it('pe cardul parcelei cultura apare cum e scrisă („Mure”, nu „Mur”)', () => {
    expect(parcele.map((parcela) => parcela.nume)).toEqual(expect.arrayContaining(['Delniwa Nord', 'Maravilla', 'Mure Thornfree', 'Afine']))
    expect(parcele.map((parcela) => parcela.cultura)).toEqual(expect.arrayContaining(['Mure', 'Afine']))
    expect(culturaSoi(cuCultura('Mure'))).toBe('Mure')
    expect(culturaSoi(cuCultura('Afine'))).toBe('Afine')
    expect(culturaSoi(cuCultura('Mure Thornfree'))).toBe('Mure Thornfree')
    for (const { cultura } of parcele) {
      // Numele obișnuit al fructului: livada scrisă „Meri” / „Cireși” se arată „Mere” / „Cireșe” (promptul 53).
      const obisnuit: Record<string, string> = { 'Floarea soarelui': 'Floarea-soarelui', Meri: 'Mere', Cireși: 'Cireșe', Pruni: 'Prune' }
      expect(culturaSoi(cuCultura(cultura))).toBe(obisnuit[cultura] ?? cultura)
    }
  })

  it.each(['Zmeură Delniwa', 'Zmeură Maravilla'])('„%s” e zmeură la stoc, plan și stadii', (cultura) => {
    expect(parcele.map((parcela) => parcela.cultura)).toContain(cultura)
    expect(cheieCultura(cultura)).toBe('zmeur')
    expect(etichetaStocFerma(culturileFermei([{ cultura }]))).toBe('Zmeură cal. I disponibilă')
    expect(culturaDinText(cultura)?.cheie).toBe('zmeur')
    expect(culturaDinParcela(cultura)).toBe('zmeur')
    expect(grupBiologicParcela({ cultura })).toBe('rubus')
  })

  it('mura și afinul rămân recunoscute cu soiul lângă cultură', () => {
    expect(cheieCultura('Mure Thornfree')).toBe('mur')
    expect(grupBiologicParcela({ cultura: 'Mure Thornfree' })).toBe('rubus')
    expect(cheieCultura('Afine Bluecrop')).toBe('afin')
  })
})
