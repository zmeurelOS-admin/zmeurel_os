import { describe, expect, it } from 'vitest'

import { ceCereFila } from '../ce-cere-fila'

const fila = (tab: Parameters<typeof ceCereFila>[0]['tab'], formular = false, aplicareDinUrl = false) =>
  ceCereFila({ tab, formular, aplicareDinUrl })

describe('ce cere fiecare filă din Tratamente', () => {
  it('Aplicări și Plan cer tot', () => {
    expect(fila('aplicari')).toEqual({ tratamente: true, jurnal: true })
    expect(fila('plan')).toEqual({ tratamente: true, jurnal: true })
  })

  it('Capcanele nu cer jurnalul, catalogul, volumele sau vremea', () => {
    expect(fila('capcane')).toEqual({ tratamente: false, jurnal: false })
  })

  it('Analizele cer doar jurnalul', () => {
    expect(fila('analize')).toEqual({ tratamente: false, jurnal: true })
  })

  it('un formular deschis sau o aplicare din adresă le cer oriunde', () => {
    expect(fila('capcane', true)).toEqual({ tratamente: true, jurnal: true })
    expect(fila('capcane', false, true)).toEqual({ tratamente: false, jurnal: true })
  })
})
