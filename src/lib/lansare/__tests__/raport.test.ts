import { describe, expect, it } from 'vitest'

import {
  FARA,
  citesteFiltre,
  filtreaza,
  opriri,
  optiuni,
  pasiPalnie,
  procent,
  totalPalnie,
  ziSiOra,
  type RandPalnie,
} from '@/lib/lansare/raport'

const rand = (peste: Partial<RandPalnie>): RandPalnie => ({
  sursa: 'facebook',
  campanie: 'ian',
  continut: 'a',
  vizitatori: 10,
  demo_deschis: 5,
  demo_pornit: 4,
  inregistrare_inceputa: 3,
  conturi: 2,
  ferma_numita: 2,
  prima_inregistrare: 1,
  revenit_2_7: 1,
  pot_2_7: 2,
  revenit_dupa_7: 0,
  pot_dupa_7: 0,
  ...peste,
})

describe('raportul de lansare (promptul 50)', () => {
  it('implicit ultimele 30 de zile; datele stricate sau inversate se îndreaptă', () => {
    expect(citesteFiltre({}, '2027-01-30')).toMatchObject({ de: '2027-01-01', pana: '2027-01-30', cuTest: false, demo: false })
    expect(citesteFiltre({ de: 'ieri', pana: '2027-13-40' }, '2027-01-30').pana).toBe('2027-01-30')
    expect(citesteFiltre({ de: '2027-02-10', pana: '2027-02-01', test: '1', demo: '1' }, '2027-02-20')).toMatchObject({
      de: '2027-02-01',
      pana: '2027-02-10',
      cuTest: true,
      demo: true,
    })
  })

  it('filtrează pe campanie și reclamă, inclusiv „fără”', () => {
    const randuri = [rand({}), rand({ campanie: 'feb' }), rand({ campanie: '', continut: '' })]
    const filtre = citesteFiltre({}, '2027-01-30')
    expect(filtreaza(randuri, filtre)).toHaveLength(3)
    expect(filtreaza(randuri, { ...filtre, campanie: 'feb' })).toHaveLength(1)
    expect(filtreaza(randuri, { ...filtre, campanie: FARA })).toHaveLength(1)
    expect(filtreaza(randuri, { ...filtre, campanie: 'ian', reclama: 'b' })).toHaveLength(0)
    expect(optiuni(randuri, 'campanie')).toEqual(expect.arrayContaining([FARA, 'feb', 'ian']))
  })

  it('adună, iar împărțirea la zero nu dă procent', () => {
    expect(totalPalnie([rand({}), rand({ vizitatori: 0, conturi: 3 })])).toMatchObject({ vizitatori: 10, conturi: 5 })
    expect(totalPalnie([]).vizitatori).toBe(0)
    expect(procent(1, 0)).toBeNull()
    expect(procent(1, 3)).toBe(33)
  })

  it('cu acord, „Cont creat” n-are procent din vizitatori', () => {
    const total = totalPalnie([rand({})])
    const pas = (cereAcord: boolean) => pasiPalnie(total, cereAcord).find((item) => item.cheie === 'conturi')
    expect(pas(true)?.din).toBeNull()
    expect(pas(false)?.din).toBe(10)
    expect(pasiPalnie(total, true).find((item) => item.cheie === 'revenit_2_7')).toMatchObject({ n: 1, din: 2 })
  })

  it('opririle, de la cea mai deasă; ora e a României', () => {
    expect(opriri({ client: 1, cantitate: 4 })).toEqual([
      ['cantitate', 4],
      ['client', 1],
    ])
    expect(opriri(null)).toEqual([])
    expect(ziSiOra('2027-01-03T12:05:00Z')).toContain('14:05')
    expect(ziSiOra(null)).toBe('—')
  })
})
