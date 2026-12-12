import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { VanzariFaraPretAcasa } from '@/components/acasa/VanzariFaraPretAcasa'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))

const comanda = (kind: string, pret: number, kg: number, zi = '2026-07-10', status = 'livrata') => ({
  status,
  cantitate_kg: kg,
  pret_per_kg: pret,
  order_kind: kind,
  data_origin: null,
  data_livrare: zi,
  linked_vanzare: { cantitate_kg: kg },
})

describe('VanzariFaraPretAcasa (promptul 38-financiar, §1)', () => {
  it('vânzările fără preț au întâietate', () => {
    render(
      <VanzariFaraPretAcasa
        comenzi={[comanda('manual', 0, 12.5), comanda('cadou', 0, 3), comanda('manual', 30, 5)]}
        azi="2026-12-02"
        proprietar
      />,
    )
    expect(screen.getByText(/12,5 kg vândute fără preț/)).toBeTruthy()
  })

  it('doar gratuite: „date fără bani”, nu „fără preț”', () => {
    render(<VanzariFaraPretAcasa comenzi={[comanda('cadou', 0, 3), comanda('pierdere', 0, 2)]} azi="2026-12-02" proprietar />)
    expect(screen.getByText(/5 kg date fără bani în 2026/)).toBeTruthy()
    expect(screen.queryByText(/fără preț/)).toBeNull()
  })

  it('nimic pentru operator, pentru alt an sau fără comenzi livrate', () => {
    const { container: operator } = render(
      <VanzariFaraPretAcasa comenzi={[comanda('manual', 0, 2)]} azi="2026-12-02" proprietar={false} />,
    )
    expect(operator.textContent).toBe('')
    const { container: anTrecut } = render(
      <VanzariFaraPretAcasa comenzi={[comanda('manual', 0, 2, '2025-07-10')]} azi="2026-12-02" proprietar />,
    )
    expect(anTrecut.textContent).toBe('')
    const { container: nelivrata } = render(
      <VanzariFaraPretAcasa comenzi={[comanda('manual', 0, 2, '2026-07-10', 'confirmata')]} azi="2026-12-02" proprietar />,
    )
    expect(nelivrata.textContent).toBe('')
  })
})
