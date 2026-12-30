import { useEffect, useState } from 'react'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { StepForm, arataPeOPagina, useStepForm, type StepFormApi } from '@/components/kit/StepForm'
import type { FormTrackEvent } from '@/components/kit/lib/step-form'
import { dezinstaleazaCloseWatcher, instaleazaCloseWatcher } from '@/test/helpers/close-watcher'

const mocks = vi.hoisted(() => ({ trackEvent: vi.fn(), idCounter: { value: 0 }, desktop: { value: true } }))

vi.mock('@/lib/analytics/trackEvent', () => ({ trackEvent: mocks.trackEvent }))
vi.mock('@/lib/offline/generateClientId', () => ({
  generateClientId: () => {
    mocks.idCounter.value += 1
    return `cheie-${mocks.idCounter.value}`
  },
}))
vi.mock('@/lib/ui/useEsteDesktop', () => ({ useEsteDesktop: () => mocks.desktop.value }))

const evenimente = () => mocks.trackEvent.mock.calls.map((call) => (call[0] as FormTrackEvent).eventName)

const ultim: { form: StepFormApi | null } = { form: null }
const chei: string[] = []

/** Formular de test cu doi pași; pe desktop, ca secțiuni. „Salvează” reușește sau pică după `pica`. */
function Harness({ pica = false, cuGarda = false }: { pica?: boolean; cuGarda?: boolean }) {
  const [open, setOpen] = useState(false)
  const [nume, setNume] = useState('')
  const [confirmare, setConfirmare] = useState(false)
  const form = useStepForm({ steps: ['client', 'detalii'], open, analytics: { moduleName: 'test' } })
  useEffect(() => {
    ultim.form = form
  })
  const salveaza = () => {
    chei.push(form.clientSyncId)
    if (pica) form.markFailed()
    else form.markSuccess()
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Deschide
      </button>
      <StepForm
        form={form}
        open={open}
        onOpenChange={setOpen}
        title="Comandă nouă"
        closeGuard={
          cuGarda
            ? () => {
                if (nume && !confirmare) {
                  setConfirmare(true)
                  return true
                }
                return false
              }
            : undefined
        }
        footer={form.stepKey === 'detalii' ? { primary: { label: 'Salvează', onClick: salveaza } } : null}
        salvare={{ primary: { label: 'Salvează', onClick: salveaza } }}
        sectiuni={[
          {
            key: 'client',
            titlu: 'Clientul',
            gata: nume.length > 0,
            continut: <input aria-label="Numele clientului" value={nume} onChange={(event) => setNume(event.target.value)} />,
          },
          { key: 'detalii', titlu: 'Detalii', continut: <p>Cantitatea și ziua</p> },
        ]}
        success={<p>Comandă salvată</p>}
      >
        {form.stepKey === 'client' ? <p>Pasul clientului</p> : <p>Pasul detaliilor</p>}
      </StepForm>
      {confirmare ? <p>Renunți?</p> : null}
    </>
  )
}

beforeEach(() => {
  instaleazaCloseWatcher()
  mocks.trackEvent.mockClear()
  mocks.idCounter.value = 0
  mocks.desktop.value = true
  chei.length = 0
  ultim.form = null
})

afterEach(async () => {
  cleanup()
  await new Promise((resolve) => setTimeout(resolve, 5))
  dezinstaleazaCloseWatcher()
})

describe('StepForm pe o singură pagină (promptul 35, §9)', () => {
  it('doar pe desktop și doar cu secțiuni', () => {
    expect(arataPeOPagina([{ key: 'a', titlu: 'A', continut: null }], true)).toBe(true)
    expect(arataPeOPagina([{ key: 'a', titlu: 'A', continut: null }], false)).toBe(false)
    expect(arataPeOPagina(undefined, true)).toBe(false)
    expect(arataPeOPagina([], true)).toBe(false)
  })

  it('arată toate secțiunile pe o pagină; „Salvează” e blocat până sunt toate gata', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Deschide' }))
    expect(screen.getByRole('region', { name: 'Clientul' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Detalii' })).toBeTruthy()
    expect(screen.queryByText('Pasul clientului')).toBeNull()
    expect(screen.queryByRole('progressbar')).toBeNull()
    const salveaza = screen.getByRole('button', { name: 'Salvează' })
    expect(salveaza.hasAttribute('disabled')).toBe(true)
    await user.type(screen.getByRole('textbox', { name: 'Numele clientului' }), 'Ana')
    expect(screen.getByRole('button', { name: 'Salvează' }).hasAttribute('disabled')).toBe(false)
  })

  it('analytics și ecranul de reușită exact ca pe pași: open_create_form → create_success, fără form_abandoned', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Deschide' }))
    await user.type(screen.getByRole('textbox', { name: 'Numele clientului' }), 'Ana')
    await user.click(screen.getByRole('button', { name: 'Salvează' }))
    expect(screen.getByText('Comandă salvată')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Salvează' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Închide' }))
    expect(evenimente()).toEqual(['open_create_form', 'create_success'])
  })

  it('eroarea: create_failed, aceeași cheie la reîncercare; închiderea fără salvare: form_abandoned', async () => {
    const user = userEvent.setup()
    render(<Harness pica />)
    await user.click(screen.getByRole('button', { name: 'Deschide' }))
    await user.type(screen.getByRole('textbox', { name: 'Numele clientului' }), 'Ana')
    await user.click(screen.getByRole('button', { name: 'Salvează' }))
    await user.click(screen.getByRole('button', { name: 'Salvează' }))
    expect(chei).toHaveLength(2)
    expect(chei[1]).toBe(chei[0])
    expect(ultim.form?.clientSyncId).toBe(chei[0])
    await user.click(screen.getByRole('button', { name: 'Închide' }))
    expect(evenimente()).toEqual(['open_create_form', 'create_failed', 'create_failed', 'form_abandoned'])
  })

  it('cheia e alta la următoarea deschidere, ca pe pași', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Deschide' }))
    const prima = ultim.form?.clientSyncId
    await user.click(screen.getByRole('button', { name: 'Închide' }))
    await user.click(screen.getByRole('button', { name: 'Deschide' }))
    expect(ultim.form?.clientSyncId).not.toBe(prima)
  })

  it('closeGuard prinde X și Esc, ca pe pași', async () => {
    const user = userEvent.setup()
    render(<Harness cuGarda />)
    await user.click(screen.getByRole('button', { name: 'Deschide' }))
    await user.type(screen.getByRole('textbox', { name: 'Numele clientului' }), 'Ana')
    await user.click(screen.getByRole('button', { name: 'Închide' }))
    expect(screen.getByText('Renunți?')).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Clientul' })).toBeTruthy()
    await act(async () => {
      await user.keyboard('{Escape}')
    })
    expect(screen.queryByRole('region', { name: 'Clientul' })).toBeNull()
    expect(evenimente()).toEqual(['open_create_form', 'form_abandoned'])
  })

  it('secțiunea atinsă ultima e pasul la care s-a oprit (promptul 50)', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Deschide' }))
    await user.click(screen.getByText('Cantitatea și ziua'))
    await user.click(screen.getByLabelText('Numele clientului'))
    await user.click(screen.getByText('Cantitatea și ziua'))
    await user.click(screen.getByRole('button', { name: 'Închide' }))
    expect(evenimente()).toEqual(['open_create_form', 'form_step', 'form_abandoned'])
    const trimise = mocks.trackEvent.mock.calls.map((call) => (call[0] as FormTrackEvent).metadata)
    expect(trimise.map((metadata) => metadata?.step)).toEqual(['client', 'detalii', 'detalii'])
    expect(new Set(trimise.map((metadata) => metadata?.deschidere)).size).toBe(1)
  })

  it('pe telefon secțiunile se ignoră: pașii rămân pași', async () => {
    mocks.desktop.value = false
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Deschide' }))
    expect(screen.getByText('Pasul clientului')).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Clientul' })).toBeNull()
    expect(screen.getByRole('progressbar')).toBeTruthy()
  })
})
