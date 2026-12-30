import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AlegerileTale } from '@/components/masurare/AlegerileTale'
import { BannerAcord, intrebariRamase } from '@/components/masurare/BannerAcord'
import { CHEIE_ACORD, __uitaAcordulPentruTeste } from '@/lib/masurare/acord'

let cale = '/'
vi.mock('next/navigation', () => ({ usePathname: () => cale }))

beforeEach(() => {
  cale = '/'
  window.localStorage.clear()
  __uitaAcordulPentruTeste()
})

describe('întrebarea de acord (promptul 50)', () => {
  it('măsurarea se întreabă cât cere acord; Meta doar cu pixel', () => {
    expect(intrebariRamase({}, true, false)).toEqual(['masurare'])
    expect(intrebariRamase({}, true, true)).toEqual(['masurare', 'marketing'])
    expect(intrebariRamase({ masurare: 'nu' }, true, true)).toEqual(['marketing'])
    expect(intrebariRamase({ masurare: 'da' }, true, false)).toEqual([])
    expect(intrebariRamase({}, false, false)).toEqual([])
    expect(intrebariRamase({}, false, true)).toEqual(['marketing'])
  })

  it.each(['Refuz', 'Accept'])('„%s” ține minte alegerea și închide banda', async (buton) => {
    render(<BannerAcord />)
    await userEvent.click(screen.getByRole('button', { name: buton }))
    expect(screen.queryByTestId('banner-acord')).toBeNull()
    expect(JSON.parse(window.localStorage.getItem(CHEIE_ACORD)!)).toEqual({ masurare: buton === 'Accept' ? 'da' : 'nu' })
  })

  it('„Refuz” și „Accept” arată la fel', () => {
    render(<BannerAcord />)
    expect(screen.getByRole('button', { name: 'Refuz' }).className).toBe(screen.getByRole('button', { name: 'Accept' }).className)
  })

  it('nu apare în aplicație și nici pe raportul public', () => {
    for (const alta of ['/dashboard', '/a/token', '/invite/x']) {
      cale = alta
      const { unmount } = render(<BannerAcord />)
      expect(screen.queryByTestId('banner-acord')).toBeNull()
      unmount()
    }
  })

  it('din Confidențialitate te răzgândești', async () => {
    render(<AlegerileTale />)
    expect(screen.getByTestId('acord-masurare').textContent).toContain('n-ai ales')
    await userEvent.click(screen.getByRole('button', { name: 'Accept' }))
    expect(screen.getByTestId('acord-masurare').textContent).toBe('pornită')
    await act(async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Refuz' }))
    })
    expect(screen.getByTestId('acord-masurare').textContent).toBe('oprită')
  })
})
