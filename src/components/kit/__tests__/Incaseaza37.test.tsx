import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/ui/useEsteDesktop', () => ({ useEsteDesktop: () => true }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }))

import { PanouIncasare } from '@/components/kit/desktop/PanouIncasare'
import { ButasiDesktop } from '@/components/vanzari-butasi/desktop/ButasiDesktop'
import type { VanzareButasi } from '@/lib/supabase/queries/vanzari-butasi'

const comanda = (extra: Partial<VanzareButasi> = {}): VanzareButasi => ({
  id: 'c1',
  id_vanzare_butasi: 'VB-1',
  data: '2026-11-17',
  data_comanda: '2026-11-17',
  data_livrare_estimata: '2027-03-01',
  status: 'noua',
  client_id: null,
  client_nume_manual: 'Ilie Cati',
  parcela_sursa_id: null,
  adresa_livrare: 'Buzău, sat Brădeanu',
  avans_suma: 0,
  avans_data: null,
  total_lei: 900,
  observatii: 'Vrea și 50 de Maravilla dacă rămân.',
  soi_butasi: null,
  cantitate_butasi: 0,
  pret_unitar_lei: 0,
  sursa_comanda: 'whatsapp',
  created_at: '2026-11-17T10:00:00Z',
  updated_at: '2026-11-17T10:00:00Z',
  tenant_id: 't1',
  items: [{ id: 'i1', tenant_id: 't1', comanda_id: 'c1', soi: 'Delniwa', cantitate: 300, pret_unitar: 3, subtotal: 900, created_at: '' }],
  ...extra,
})

const desktop = { idAles: null, onAlege: vi.fn(), vedere: 'lista' as const, onDeschideDinTabel: vi.fn() }

describe('„Încasează” (promptul 37, §5)', () => {
  it('fișa butașilor: „Încasează” cât restul > 0, la proprietar; grila și soiurile ca în prototip', () => {
    const onIncaseaza = vi.fn()
    render(
      <ButasiDesktop
        comenzi={[comanda()]}
        numeClient={(c) => c.client_nume_manual ?? '—'}
        desktop={desktop}
        onEditeaza={vi.fn()}
        onLivreaza={vi.fn()}
        onSterge={vi.fn()}
        onIncaseaza={onIncaseaza}
      />,
    )
    expect(screen.getByRole('heading', { level: 2, name: 'Ilie Cati' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Marchează livrată/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Încasează/ }))
    expect(onIncaseaza).toHaveBeenCalled()
    expect(screen.getByText('De încasat')).toBeTruthy()
    expect(screen.getByRole('table', { name: 'Soiurile comenzii' })).toBeTruthy()
    expect(screen.getByText('Vrea și 50 de Maravilla dacă rămân.')).toBeTruthy()
  })

  it('fără `onIncaseaza` (operator) sau fără rest: niciun buton „Încasează”', () => {
    const { unmount } = render(
      <ButasiDesktop comenzi={[comanda()]} numeClient={() => 'Ilie'} desktop={desktop} onEditeaza={vi.fn()} onLivreaza={vi.fn()} onSterge={vi.fn()} />,
    )
    expect(screen.queryByRole('button', { name: /Încasează/ })).toBeNull()
    unmount()
    render(
      <ButasiDesktop
        comenzi={[comanda({ status: 'livrata', avans_suma: 900 })]}
        numeClient={() => 'Ilie'}
        desktop={desktop}
        onEditeaza={vi.fn()}
        onLivreaza={vi.fn()}
        onSterge={vi.fn()}
        onIncaseaza={vi.fn()}
      />,
    )
    expect(screen.queryByRole('button', { name: /Încasează/ })).toBeNull()
    expect(screen.getByText('Încasat ✓')).toBeTruthy()
  })

  it('panoul: precompletat cu restul („Încasează tot”), o parte, data, eroarea', async () => {
    const onIncaseaza = vi.fn().mockResolvedValue(undefined)
    render(<PanouIncasare total={900} primit={200} rest={700} aziIso="2026-12-01" onIncaseaza={onIncaseaza} onRenunta={vi.fn()} eroare="Comanda s-a schimbat între timp, reîncarcă." />)
    const suma = screen.getByLabelText('Suma încasată') as HTMLInputElement
    expect(suma.value).toBe('700')
    expect(screen.getByRole('alert').textContent).toBe('Comanda s-a schimbat între timp, reîncarcă.')
    fireEvent.click(screen.getByRole('button', { name: 'Încasează tot' }))
    await waitFor(() => expect(onIncaseaza).toHaveBeenLastCalledWith({ sumaLei: 700, dataIso: '2026-12-01', completeaza: true }))

    fireEvent.change(suma, { target: { value: '250' } })
    fireEvent.change(screen.getByLabelText('Data'), { target: { value: '2026-11-28' } })
    expect(screen.getByText('Rămân 450 lei de încasat')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Încasează' }))
    await waitFor(() => expect(onIncaseaza).toHaveBeenLastCalledWith({ sumaLei: 250, dataIso: '2026-11-28', completeaza: false }))

    fireEvent.change(suma, { target: { value: '800' } })
    fireEvent.click(screen.getByRole('button', { name: 'Încasează' }))
    expect(await screen.findByText(/depășește restul/)).toBeTruthy()
    expect(onIncaseaza).toHaveBeenCalledTimes(2)
  })
})
