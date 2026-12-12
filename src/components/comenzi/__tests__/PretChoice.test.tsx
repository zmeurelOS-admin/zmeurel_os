import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ComandaChoice, ComandaDetaliiStep } from '@/components/comenzi/ComandaDetaliiStep'
import { praguriPret } from '@/lib/bani/pret-verificare'
import type { ComandaOrderKind } from '@/lib/supabase/queries/comenzi'

const praguri = praguriPret(30)

function renderPret(options: { orderKind?: ComandaOrderKind; pret?: number; cuPierdere?: boolean } = {}) {
  const onPret = vi.fn()
  render(
    <ComandaChoice
      choice="pret"
      todayIso="2026-12-02"
      date="2026-12-03"
      onDate={vi.fn()}
      adresa=""
      adresaClient={null}
      onAdresa={vi.fn()}
      pretLeiKg={options.pret ?? 30}
      pretStandard={30}
      pretNegociat={null}
      orderKind={options.orderKind ?? 'manual'}
      onPret={onPret}
      praguri={praguri}
      pretConfirmat={null}
      cuPierdere={options.cuPierdere ?? true}
      nota=""
      onNota={vi.fn()}
    />,
  )
  return { onPret, user: userEvent.setup() }
}

const pretInput = () => screen.getByLabelText('Preț (lei pe kilogram)')
const gata = () => screen.getByRole('button', { name: 'Gata' })

describe('PretChoice (promptul 38-financiar, §1)', () => {
  it('implicit e vânzare: fără „Cadou” / „Consum” la vedere, iar fără preț nu merge „Gata”', async () => {
    const { user } = renderPret()
    expect(screen.queryByText('Gratuit / cadou')).toBeNull()
    await user.clear(pretInput())
    expect(gata()).toBeDisabled()
  })

  it('„Fără bani…” arată cele trei motive, fiecare cu explicația lui', async () => {
    const { user, onPret } = renderPret()
    await user.click(screen.getByRole('button', { name: 'Fără bani…' }))
    expect(screen.getByText('Gratuit / cadou')).toBeTruthy()
    expect(screen.getByText('Consum propriu')).toBeTruthy()
    expect(screen.getByText('Pierdere')).toBeTruthy()
    expect(screen.getByText(/Fructe stricate sau aruncate/)).toBeTruthy()
    await user.click(screen.getByText('Pierdere'))
    await user.click(gata())
    expect(onPret).toHaveBeenCalledWith({ pret: 0, orderKind: 'pierdere', confirmat: null })
  })

  it('fără migrare, „Pierdere” nu apare', async () => {
    const { user } = renderPret({ cuPierdere: false })
    await user.click(screen.getByRole('button', { name: 'Fără bani…' }))
    expect(screen.queryByText('Pierdere')).toBeNull()
  })

  it('3 lei/kg cere „Sigur?” și „Da, e corect” înainte de „Gata”', async () => {
    const { user, onPret } = renderPret()
    await user.clear(pretInput())
    await user.type(pretInput(), '3')
    expect(screen.getByText('Sigur? Prețul e foarte mic')).toBeTruthy()
    expect(gata()).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Da, e corect' }))
    expect(gata()).toBeEnabled()
    await user.click(gata())
    expect(onPret).toHaveBeenCalledWith({ pret: 3, orderKind: 'manual', confirmat: 3 })
  })

  it('un preț obișnuit trece fără întrebare', async () => {
    const { user, onPret } = renderPret()
    await user.clear(pretInput())
    await user.type(pretInput(), '35')
    expect(screen.queryByText(/Sigur\?/)).toBeNull()
    await user.click(gata())
    expect(onPret).toHaveBeenCalledWith({ pret: 35, orderKind: 'manual', confirmat: null })
  })
})

describe('ComandaDetaliiStep — prețul ciudat neconfirmat', () => {
  it('arată „Sigur?” cu „Da, e corect” sub rezumat', async () => {
    const onConfirmaPret = vi.fn()
    render(
      <ComandaDetaliiStep
        clientName="Ana"
        todayIso="2026-12-02"
        cantitateKg={10}
        onCantitate={vi.fn()}
        date="2026-12-03"
        onDate={vi.fn()}
        adresa=""
        pretLeiKg={3}
        pretSursa="negociat"
        orderKind="manual"
        avertismentPret={{ titlu: 'Sigur? Prețul e foarte mic', detaliu: '3 lei/kg e mult sub prețul standard (30 lei/kg).' }}
        onConfirmaPret={onConfirmaPret}
        nota=""
        prioritara={null}
        onPrioritara={vi.fn()}
        onOpenChoice={vi.fn()}
        saveError={null}
      />,
    )
    await userEvent.setup().click(screen.getByRole('button', { name: 'Da, e corect' }))
    expect(onConfirmaPret).toHaveBeenCalled()
  })

  it('pierderea apare cu numele ei și 0 lei', () => {
    render(
      <ComandaDetaliiStep
        clientName="Ana"
        todayIso="2026-12-02"
        cantitateKg={4}
        onCantitate={vi.fn()}
        date="2026-12-02"
        onDate={vi.fn()}
        adresa=""
        pretLeiKg={30}
        pretSursa="standard"
        orderKind="pierdere"
        nota=""
        prioritara={null}
        onPrioritara={vi.fn()}
        onOpenChoice={vi.fn()}
        saveError={null}
      />,
    )
    expect(screen.getByText('Pierdere · 0 lei')).toBeTruthy()
  })
})
