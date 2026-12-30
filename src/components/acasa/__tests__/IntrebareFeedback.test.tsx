import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { IntrebareFeedback } from '@/components/acasa/IntrebareFeedback'

const mocks = vi.hoisted(() => ({
  trebuie: vi.fn(async () => true),
  telefon: vi.fn(async () => '0740 000 000'),
  trimite: vi.fn(async () => undefined),
  auth: { userId: 'u1', email: 'ion@example.test', isSuperAdmin: false },
}))
vi.mock('@/lib/supabase/queries/feedback', () => ({
  trebuieIntrebat: mocks.trebuie,
  telefonDinProfil: mocks.telefon,
  trimiteFeedback: mocks.trimite,
}))
vi.mock('@/components/app/DashboardAuthContext', () => ({ useDashboardAuth: () => mocks.auth }))
vi.mock('@/lib/ui/toast', () => ({ toast: { success: vi.fn() } }))

function arata(proprietar = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <IntrebareFeedback proprietar={proprietar} />
    </QueryClientProvider>,
  )
}

const card = () => screen.queryByTestId('intrebare-feedback')

beforeEach(() => {
  mocks.trebuie.mockClear()
  mocks.trimite.mockReset().mockResolvedValue(undefined)
  mocks.trebuie.mockResolvedValue(true)
  mocks.auth = { userId: 'u1', email: 'ion@example.test', isSuperAdmin: false }
})

describe('întrebarea de feedback (promptul 50)', () => {
  it('nu întreabă în demo, la superadmin și la operator', () => {
    mocks.auth.email = 'x@demo.caietulfermei.local'
    arata().unmount()
    mocks.auth = { userId: 'u1', email: 'ion@example.test', isSuperAdmin: true }
    arata().unmount()
    mocks.auth.isSuperAdmin = false
    arata(false)
    expect(mocks.trebuie).not.toHaveBeenCalled()
    expect(card()).toBeNull()
  })

  it('nu apare când baza spune nu (ziua 1 sau 2, sau deja răspuns)', async () => {
    mocks.trebuie.mockResolvedValue(false)
    arata()
    await waitFor(() => expect(mocks.trebuie).toHaveBeenCalled())
    expect(card()).toBeNull()
  })

  it('„Nu acum” închide definitiv', async () => {
    const user = userEvent.setup()
    arata()
    await user.click(await screen.findByRole('button', { name: 'Nu acum' }))
    expect(mocks.trimite).toHaveBeenCalledWith('u1', { stare: 'nu_acum' })
    expect(card()).toBeNull()
  })

  it('telefonul apare doar la „Da”, completat din profil', async () => {
    const user = userEvent.setup()
    arata()
    expect((await screen.findByRole('button', { name: 'Gata' })).hasAttribute('disabled')).toBe(true)
    await user.type(screen.getByLabelText('Ce te-a încurcat'), 'stocul')
    expect(screen.queryByLabelText('Numărul tău')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Da' }))
    await waitFor(() => expect((screen.getByLabelText('Numărul tău') as HTMLInputElement).value).toBe('0740 000 000'))
    await user.click(screen.getByRole('button', { name: 'Gata' }))
    expect(mocks.trimite).toHaveBeenCalledWith('u1', { stare: 'raspuns', mesaj: 'stocul', potSuna: true, telefon: '0740 000 000' })
    expect(card()).toBeNull()
  })

  it('dacă salvarea pică, textul rămâne', async () => {
    const user = userEvent.setup()
    mocks.trimite.mockRejectedValue(new Error('fără rețea'))
    arata()
    await user.type(await screen.findByLabelText('Ce te-a încurcat'), 'ceva')
    await user.click(screen.getByRole('button', { name: 'Gata' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect((screen.getByLabelText('Ce te-a încurcat') as HTMLTextAreaElement).value).toBe('ceva')
  })
})
