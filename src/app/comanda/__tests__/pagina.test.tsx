import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import manifest from '@/app/manifest'

import { esteHostExtrasezon, hosturiExtrasezon, LINK_ANUNT, LINK_BUTASI, LINK_TELEFON } from '../magazin'
import ComandaPage from '../page'

const antete = vi.hoisted(() => ({ host: '' }))
vi.mock('next/headers', () => ({ headers: async () => new Headers({ host: antete.host }) }))

describe('pagina „Revenim în sezon”', () => {
  it('are titlul, textul, WhatsApp, telefonul și rândul despre butași', () => {
    render(<ComandaPage />)

    expect(screen.getByRole('heading', { level: 1, name: 'Revenim în sezon' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2, name: 'Butași de zmeură' })).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Zmeură coaptă pe lăstar' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Anunță-mă când începe' }).getAttribute('href')).toBe(LINK_ANUNT)
    expect(screen.getByRole('link', { name: 'Sau sună la 0752 953 048' }).getAttribute('href')).toBe(LINK_TELEFON)
    expect(screen.getByRole('link', { name: 'Întreabă de butași' }).getAttribute('href')).toBe(LINK_BUTASI)
    expect(screen.getByText(/se coace din nou în iunie/)).toBeTruthy()
    expect(screen.getByText(/Văratec, Suceava/)).toBeTruthy()
  })

  it('nu cere nimic: fără formulare, câmpuri sau butoane', () => {
    const { container } = render(<ComandaPage />)
    expect(container.querySelector('form, input, textarea, select, button')).toBeNull()
  })

  it('linkurile sunt exact cele din mockup', () => {
    expect(LINK_ANUNT).toBe(
      'https://wa.me/40752953048?text=Bun%C4%83%20ziua!%20Anun%C8%9Ba%C8%9Bi-m%C4%83%20c%C3%A2nd%20%C3%AEncepe%20zmeura.',
    )
    expect(LINK_BUTASI).toBe(
      'https://wa.me/40752953048?text=Bun%C4%83%20ziua!%20M%C4%83%20intereseaz%C4%83%20buta%C8%99ii%20de%20zmeur%C4%83.',
    )
    expect(LINK_TELEFON).toBe('tel:+40752953048')
  })
})

describe('domeniile paginii', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('cele trei domenii, cu sau fără port; nu platforma și nu localhost', () => {
    for (const host of ['zmeurel.ro', 'www.zmeurel.ro', 'comanda.zmeurel.ro', 'ZMEUREL.RO:443']) {
      expect(esteHostExtrasezon(host)).toBe(true)
    }
    for (const host of ['caietulfermei.ro', 'www.caietulfermei.ro', 'app.zmeurel.ro', 'localhost:3000', 'x.vercel.app', null]) {
      expect(esteHostExtrasezon(host)).toBe(false)
    }
  })

  it('SHOP_DOMAIN, dacă e pus, se adaugă', () => {
    expect(hosturiExtrasezon(' Magazin.Exemplu.ro ')).toContain('magazin.exemplu.ro')
    expect(hosturiExtrasezon(undefined)).toHaveLength(3)
    vi.stubEnv('SHOP_DOMAIN', 'magazin.exemplu.ro')
    expect(esteHostExtrasezon('magazin.exemplu.ro')).toBe(true)
    expect(esteHostExtrasezon('comanda.zmeurel.ro')).toBe(true)
  })

  it('manifestul de acolo e al afacerii, fără comenzi; identitatea iconiței instalate rămâne', async () => {
    for (const host of ['zmeurel.ro', 'www.zmeurel.ro', 'comanda.zmeurel.ro']) {
      antete.host = host
      const m = await manifest()
      expect(m).toMatchObject({ id: '/', start_url: '/', display: 'standalone', name: 'Zmeurel' })
      expect(m.description).not.toMatch(/comand|2026|proaspete/i)
    }
    antete.host = 'caietulfermei.ro'
    expect(await manifest()).toMatchObject({ id: '/start', name: 'Caietul Fermei' })
  })
})
