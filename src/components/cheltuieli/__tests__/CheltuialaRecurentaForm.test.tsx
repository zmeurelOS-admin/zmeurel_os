import type { ReactElement } from 'react'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'

/** Promptul 38-financiar, §3: „Cheltuială recurentă” pe telefon (pași) — sumele, „La fel în lunile următoare”, rezumatul, cheia. */

const mocks = vi.hoisted(() => ({
  creeazaRegula: vi.fn(),
  modificaRegula: vi.fn(),
}))

vi.mock('@/lib/ui/useEsteDesktop', () => ({ useEsteDesktop: () => false }))
vi.mock('@/lib/analytics/trackEvent', () => ({ trackEvent: vi.fn() }))
vi.mock('@/lib/supabase/queries/cheltuieli-recurente', () => ({
  creeazaRegula: mocks.creeazaRegula,
  modificaRegula: mocks.modificaRegula,
}))

import { CheltuialaRecurentaForm } from '@/components/cheltuieli/CheltuialaRecurentaForm'
import { cheieLuna, luniDeGenerat, type RegulaRecurenta } from '@/lib/cheltuieli/recurente'

function randeaza(element: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>{element}</QueryClientProvider>)
}

afterEach(async () => {
  cleanup()
  mocks.creeazaRegula.mockReset()
  mocks.modificaRegula.mockReset()
  await new Promise((resolve) => setTimeout(resolve, 5))
})

describe('Cheltuială recurentă', () => {
  it('combustibil 700 lei din ianuarie, la fel în lunile următoare: 12 cheltuieli, 8.400 lei, cu cheia formularului', async () => {
    mocks.creeazaRegula.mockResolvedValue({})
    const user = userEvent.setup()
    randeaza(<CheltuialaRecurentaForm open onOpenChange={() => undefined} todayIso="2026-12-02" randuri={[]} />)

    await user.click(screen.getByRole('radio', { name: /Combustibil/ }))
    const mai = screen.getByRole('button', { name: 'Mai departe' }) as HTMLButtonElement
    expect(mai.disabled).toBe(true)
    await user.type(screen.getByLabelText('Descriere'), 'Motorină livrări')
    await user.click(screen.getByRole('button', { name: 'Mai departe' }))

    expect((screen.getByRole('button', { name: 'Mai departe' }) as HTMLButtonElement).disabled).toBe(true)
    await user.type(screen.getByLabelText('Ianuarie (lei)'), '700')
    await user.click(screen.getByRole('button', { name: 'La fel în lunile următoare' }))
    expect((screen.getByLabelText('Decembrie (lei)') as HTMLInputElement).value).toBe('700')
    await user.click(screen.getByRole('button', { name: 'Mai departe' }))

    expect(screen.getByText('12 cheltuieli · 8.400 lei')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Salvează 8.400 lei' }))
    await waitFor(() => expect(mocks.creeazaRegula).toHaveBeenCalledTimes(1))
    const [cheie, input] = mocks.creeazaRegula.mock.calls[0]!
    expect(cheie).toMatch(/^[0-9a-f-]{36}$/)
    expect(input).toMatchObject({ categorie: 'Combustibil', descriere: 'Motorină livrări', an: 2026, mod: 'lunar', suma_anuala: null })
    expect(input.valori_luni).toEqual(Array(12).fill(700))
    expect(await screen.findByText(/Motorină livrări · 12 cheltuieli, 8\.400 lei în 2026/)).toBeInTheDocument()
  })

  it('suma pe an: 1.000 lei → 83,33 pe lună, decembrie 83,37', async () => {
    mocks.creeazaRegula.mockResolvedValue({})
    const user = userEvent.setup()
    randeaza(<CheltuialaRecurentaForm open onOpenChange={() => undefined} todayIso="2026-12-02" randuri={[]} />)
    await user.click(screen.getByRole('radio', { name: /Curent/ }))
    await user.type(screen.getByLabelText('Descriere'), 'Curent pompă')
    await user.click(screen.getByRole('button', { name: 'Mai departe' }))
    await user.click(screen.getByRole('tab', { name: 'Sumă pe an' }))
    await user.type(screen.getByLabelText('Suma pe an (lei)'), '1000')
    expect(screen.getByText(/83,33 lei pe lună, în decembrie 83,37 lei/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Mai departe' }))
    await user.click(screen.getByRole('button', { name: 'Salvează 1.000 lei' }))
    await waitFor(() => expect(mocks.creeazaRegula).toHaveBeenCalledTimes(1))
    expect(mocks.creeazaRegula.mock.calls[0]![1]).toMatchObject({ mod: 'anual', suma_anuala: 1000 })
  })

  it('la modificare spune ce luni modificate de mână rămân', async () => {
    const regula: RegulaRecurenta = {
      id: '2f1c9e7a-1b2c-4d3e-8f90-0000000000a0',
      categorie: 'Combustibil',
      descriere: 'Motorină livrări',
      furnizor: null,
      an: 2026,
      mod: 'lunar',
      valori_luni: Array(12).fill(700),
      suma_anuala: null,
    }
    const randuri = luniDeGenerat(regula).map((luna) => ({
      id: `r${luna.luna}`,
      client_sync_id: luna.client_sync_id,
      data: luna.data,
      categorie: luna.categorie,
      descriere: luna.descriere,
      furnizor: luna.furnizor,
      suma_lei: luna.luna === 7 ? 2600 : luna.suma_lei,
      regula_recurenta_id: regula.id,
    }))
    expect(randuri[0]!.client_sync_id).toBe(cheieLuna(regula.id, 1))
    mocks.modificaRegula.mockResolvedValue({ creeaza: [], actualizeaza: [], sterge: [], deMana: [7] })
    const user = userEvent.setup()
    randeaza(<CheltuialaRecurentaForm open onOpenChange={() => undefined} todayIso="2026-12-02" editing={regula} randuri={randuri} />)
    // Pornește pe sume.
    await user.clear(screen.getByLabelText('Iunie (lei)'))
    await user.type(screen.getByLabelText('Iunie (lei)'), '1500')
    await user.click(screen.getByRole('button', { name: 'Mai departe' }))
    expect(screen.getByText('O lună modificată de mână rămâne cum e')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Salvează modificările' }))
    await waitFor(() => expect(mocks.modificaRegula).toHaveBeenCalledTimes(1))
    expect(await screen.findByText(/O lună modificată de mână a rămas cum era/)).toBeInTheDocument()
  })
})
