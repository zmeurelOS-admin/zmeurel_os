import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ComandaClientStep } from '@/components/comenzi/ComandaClientStep'
import { poateScrieClienti } from '@/lib/clienti/drept-scriere'

const pas = (props: Partial<Parameters<typeof ComandaClientStep>[0]>) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ComandaClientStep clienti={[]} comenzi={[]} onPick={vi.fn()} {...props} />
    </QueryClientProvider>,
  )

describe('„Client nou” (promptul 46)', () => {
  it('apare cât se poate scrie în Clienți', () => {
    pas({ onAddNew: vi.fn() })
    expect(screen.getByRole('button', { name: 'Client nou' })).toBeInTheDocument()
  })

  it('fără drept lipsește, iar căutarea goală spune cine adaugă clientul', async () => {
    pas({ faraAdaugare: 'Un client nou îl adaugă proprietarul.' })
    expect(screen.queryByRole('button', { name: 'Client nou' })).toBeNull()
    await userEvent.type(screen.getByRole('textbox', { name: 'Caută după nume sau telefon' }), 'Ion')
    expect(screen.getByText(/Un client nou îl adaugă proprietarul/)).toBeInTheDocument()
  })
})

describe('poateScrieClienti', () => {
  it('proprietarul și operatorul cu „Scrie” pe Clienți; „Citește” nu ajunge', () => {
    expect(poateScrieClienti(null, [])).toBe(true)
    expect(poateScrieClienti('operator', [{ module: 'clienti', level: 'write' }])).toBe(true)
    expect(poateScrieClienti('operator', [{ module: 'clienti', level: 'read' }, { module: 'comenzi', level: 'write' }])).toBe(false)
    expect(poateScrieClienti('operator', undefined)).toBe(false)
  })
})
