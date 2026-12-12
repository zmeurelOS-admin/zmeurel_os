import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { VanzariFaraPretAcasa } from '@/components/acasa/VanzariFaraPretAcasa'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))

const comenzi = [
  { id: 'vanzare', order_kind: 'manual' },
  { id: 'cadou', order_kind: 'cadou' },
  { id: 'pierdere', order_kind: 'pierdere' },
]
const vanzare = (comandaId: string | null, pret: number, kg: number, data = '2026-07-10') => ({
  comanda_id: comandaId,
  pret_lei_kg: pret,
  cantitate_kg: kg,
  data,
})
const arata = (vanzari: ReturnType<typeof vanzare>[] | undefined, extra: { proprietar?: boolean; comenzi?: typeof comenzi } = {}) =>
  render(
    <VanzariFaraPretAcasa
      vanzari={vanzari}
      comenzi={'comenzi' in extra ? extra.comenzi : comenzi}
      azi="2026-12-12"
      proprietar={extra.proprietar ?? true}
    />,
  ).container.textContent

describe('VanzariFaraPretAcasa (promptul 38-financiar, §1; promptul 41, §2)', () => {
  it('vânzările fără preț au întâietate', () => {
    arata([vanzare('vanzare', 0, 12.5), vanzare('cadou', 0, 3), vanzare('vanzare', 30, 5)])
    expect(screen.getByText(/12,5 kg vândute fără preț/)).toBeTruthy()
  })

  it('numără și vânzările fără comandă, din orice an, ca Vânzări → „Fără bani”', () => {
    arata([vanzare('vanzare', 0, 12.5), vanzare(null, 0, 4), vanzare(null, 0, 1, '2025-07-10'), vanzare(null, 25, 9)])
    expect(screen.getByText(/17,5 kg vândute fără preț/)).toBeTruthy()
  })

  it('doar gratuite: „date fără bani” anul acesta, nu „fără preț”', () => {
    arata([vanzare('cadou', 0, 3), vanzare('pierdere', 0, 2), vanzare('cadou', 0, 8, '2025-07-10')])
    expect(screen.getByText(/5 kg date fără bani în 2026/)).toBeTruthy()
    expect(screen.queryByText(/fără preț/)).toBeNull()
  })

  it('nimic pentru operator, fără vânzări la 0 lei sau cât se încarcă datele', () => {
    expect(arata([vanzare('vanzare', 0, 2)], { proprietar: false })).toBe('')
    expect(arata([vanzare('vanzare', 30, 2)])).toBe('')
    expect(arata(undefined)).toBe('')
    // Fără comenzi încărcate, un cadou ar părea vânzare fără preț.
    expect(arata([vanzare('cadou', 0, 2)], { comenzi: undefined })).toBe('')
  })
})
