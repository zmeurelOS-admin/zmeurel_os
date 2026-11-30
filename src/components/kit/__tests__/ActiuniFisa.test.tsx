import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { ActiuniFisa } from '@/components/kit/desktop/ActiuniFisa'

describe('ActiuniFisa (promptul 36, §A1)', () => {
  it('rândul: principala, apoi acțiunile din rând; meniul „⋯” cu eticheta dată', () => {
    const onPrincipala = vi.fn()
    render(
      <ActiuniFisa
        principala={{ cheie: 'p', eticheta: 'Pune în livrare', onClick: onPrincipala }}
        rand={[
          { cheie: 'e', eticheta: 'Editează', onClick: vi.fn() },
          { cheie: 'w', eticheta: 'WhatsApp', href: 'https://wa.me/40744', extern: true },
        ]}
        meniu={[{ cheie: 's', eticheta: 'Șterge', pericol: true, onClick: vi.fn() }]}
        etichetaMeniu="Mai multe acțiuni pentru comandă"
      />,
    )
    const butoane = screen.getAllByRole('button')
    expect(butoane.map((b) => b.getAttribute('aria-label') ?? b.textContent)).toEqual([
      'Pune în livrare',
      'Editează',
      'Mai multe acțiuni pentru comandă',
    ])
    expect(screen.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('target', '_blank')
    fireEvent.click(screen.getByRole('button', { name: 'Pune în livrare' }))
    expect(onPrincipala).toHaveBeenCalled()
  })

  it('meniul se deschide de la tastatură; periculoasele stau la sfârșit; o alegere cheamă acțiunea', async () => {
    const onSterge = vi.fn()
    render(
      <ActiuniFisa
        meniu={[
          { cheie: 's', eticheta: 'Șterge', pericol: true, onClick: onSterge },
          { cheie: 'r', eticheta: 'Redeschide comanda', onClick: vi.fn() },
        ]}
      />,
    )
    fireEvent.keyDown(screen.getByRole('button', { name: 'Mai multe acțiuni' }), { key: 'Enter' })
    const elemente = await screen.findAllByRole('menuitem')
    expect(elemente.map((el) => el.textContent)).toEqual(['Redeschide comanda', 'Șterge'])
    fireEvent.click(elemente[1])
    expect(onSterge).toHaveBeenCalled()
  })

  it('fără nicio acțiune nu desenează nimic', () => {
    const { container } = render(<ActiuniFisa />)
    expect(container).toBeEmptyDOMElement()
  })
})
