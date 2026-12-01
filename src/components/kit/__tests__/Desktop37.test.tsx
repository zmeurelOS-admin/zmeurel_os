import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const desktop = vi.hoisted(() => ({ este: true }))
vi.mock('@/lib/ui/useEsteDesktop', () => ({ useEsteDesktop: () => desktop.este }))

import { AntetPagina } from '@/components/kit/desktop/AntetPagina'
import { BaraUnelte, CorpDesktop, elementePliate } from '@/components/kit/desktop/BaraUnelte'
import { FileDesktop } from '@/components/kit/desktop/Controale'
import { BandaCifre, GrilaDetalii, RandLista, TabelMic } from '@/components/kit/desktop/Elemente'
import { ordoneazaMeniu } from '@/components/kit/desktop/Meniu'
import { VedereListaDetaliu } from '@/components/kit/desktop/VedereListaDetaliu'

afterEach(() => {
  desktop.este = true
})

describe('componentele de desktop (promptul 37, §1)', () => {
  it('elementePliate: filtre → sortare → mesaj, doar cele prezente', () => {
    expect(elementePliate(['filtre', 'sortare', 'mesaj'], 0)).toEqual([])
    expect(elementePliate(['filtre', 'sortare', 'mesaj'], 1)).toEqual(['filtre'])
    expect(elementePliate(['sortare', 'mesaj'], 1)).toEqual(['sortare'])
    expect(elementePliate(['filtre', 'mesaj'], 3)).toEqual(['filtre', 'mesaj'])
  })

  it('BaraUnelte: ce nu încape trece în „Filtre”, bara rămâne un rând', async () => {
    // jsdom nu are așezare: simulăm o bară îngustă care încape abia după ce pleacă filtrele și sortarea.
    let latimeContinut = 900
    const scroll = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      if (!this.hasAttribute('data-bara-unelte')) return 0
      const areFiltre = this.textContent?.includes('WhatsApp')
      const areSortare = this.textContent?.includes('Cele mai noi')
      latimeContinut = 500 + (areFiltre ? 250 : 0) + (areSortare ? 150 : 0)
      return latimeContinut
    })
    const client = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.hasAttribute('data-bara-unelte') ? 560 : 0
    })
    render(
      <BaraUnelte
        file={<span>De livrat</span>}
        sortare={<button type="button">Cele mai noi</button>}
        filtre={<button type="button">WhatsApp 2</button>}
        mesaj={<span>Din sezonul trecut</span>}
        vedere={<span>Listă</span>}
      />,
    )
    const bara = screen.getByRole('toolbar', { name: 'Unelte' })
    // Plierea se face la cadrul următor (măsurarea după desenare).
    await waitFor(() => expect(within(bara).queryByText('Cele mai noi')).toBeNull())
    expect(within(bara).queryByText('WhatsApp 2')).toBeNull()
    expect(within(bara).queryByText('Cele mai noi')).toBeNull()
    expect(within(bara).getByText('Din sezonul trecut')).toBeTruthy()
    expect(within(bara).getByRole('button', { name: 'Filtre' })).toBeTruthy()
    await waitFor(() => expect(latimeContinut).toBeLessThanOrEqual(560))
    scroll.mockRestore()
    client.mockRestore()
  })

  it('BaraUnelte: când totul încape, fără „Filtre”', () => {
    render(<BaraUnelte file={<span>Toate</span>} filtre={<button type="button">WhatsApp</button>} />)
    expect(screen.queryByRole('button', { name: 'Filtre' })).toBeNull()
    expect(screen.getByRole('button', { name: 'WhatsApp' })).toBeTruthy()
  })

  it('FileDesktop: tablist, numerele, săgețile', () => {
    const onValueChange = vi.fn()
    render(
      <FileDesktop
        aria-label="Ce comenzi arăt"
        value="a"
        onValueChange={onValueChange}
        options={[
          { value: 'a', label: 'De livrat', count: 2 },
          { value: 'b', label: 'Toate', count: 4 },
        ]}
      />,
    )
    const file = screen.getAllByRole('tab')
    expect(file.map((fila) => fila.textContent)).toEqual(['De livrat2', 'Toate4'])
    expect(file[0].getAttribute('aria-selected')).toBe('true')
    fireEvent.keyDown(screen.getByRole('tablist'), { key: 'ArrowRight' })
    expect(onValueChange).toHaveBeenCalledWith('b')
  })

  it('GrilaDetalii: elementele ascunse lipsesc, lățimea pe coloane', () => {
    const { container } = render(
      <GrilaDetalii
        elemente={[
          { eticheta: 'Livrare', valoare: '1 mar.' },
          { eticheta: 'Adresă', valoare: 'Buzău', lat: 2 },
          { eticheta: 'De încasat', valoare: '900 lei', ton: 'avertizare', ascuns: true },
        ]}
      />,
    )
    expect(screen.getByText('Livrare')).toBeTruthy()
    expect(screen.queryByText('De încasat')).toBeNull()
    expect(container.querySelector('dl')?.className).toContain('xl:grid-cols-3')
    expect(screen.getByText('Adresă').parentElement?.className).toContain('col-span-2')
  })

  it('RandLista și TabelMic: numele, valoarea, totalul', () => {
    render(
      <>
        <RandLista nume="Ilie Cati" valoare="900 lei" detalii="Delniwa · 300 buc" />
        <TabelMic
          eticheta="Soiurile"
          cheie={(rand) => rand.soi}
          randuri={[
            { soi: 'Delniwa', buc: 300 },
            { soi: 'Mure', buc: 5 },
          ]}
          coloane={[
            { id: 'soi', titlu: 'Soi', afisare: (rand) => rand.soi },
            { id: 'buc', titlu: 'Bucăți', afisare: (rand) => rand.buc, dreapta: true, total: 305 },
          ]}
        />
      </>,
    )
    expect(screen.getByText('Ilie Cati')).toBeTruthy()
    const tabel = screen.getByRole('table', { name: 'Soiurile' })
    expect(within(tabel).getByText('Total')).toBeTruthy()
    expect(within(tabel).getByText('305')).toBeTruthy()
  })

  it('BandaCifre: a treia cifră se ascunde sub 1400 px (prin clasă), cele ascunse lipsesc', () => {
    render(
      <BandaCifre
        cifre={[
          { valoare: '4', eticheta: 'comenzi' },
          { valoare: '410', eticheta: 'butași' },
          { valoare: '915 lei', eticheta: 'de încasat', ton: 'avertizare' },
          { valoare: 'x', eticheta: 'bani', ascuns: true },
        ]}
      />,
    )
    expect(screen.getByText('915 lei').parentElement?.className).toContain('hidden min-[1400px]:flex')
    expect(screen.queryByText('bani')).toBeNull()
  })

  it('AntetPagina: pe desktop titlul și acțiunea; sub 1024 px nimic', () => {
    const onClick = vi.fn()
    const { unmount } = render(<AntetPagina titlu="Comenzi" actiune={{ label: 'Comandă nouă', onClick }} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Comenzi' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Comandă nouă/ }))
    expect(onClick).toHaveBeenCalled()
    unmount()
    desktop.este = false
    const { container } = render(<AntetPagina titlu="Comenzi" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('VedereListaDetaliu în CorpDesktop: lista și fișa umplu înălțimea, fiecare cu derularea ei', () => {
    render(
      <CorpDesktop>
        <VedereListaDetaliu
          elemente={[{ id: 'a' }]}
          cheie={(el) => el.id}
          idAles={null}
          onAlege={() => undefined}
          randeazaRand={(el) => el.id}
          randeazaFisa={(el) => <h2>Fișa {el.id}</h2>}
          etichetaLista="Lista"
        />
      </CorpDesktop>,
    )
    const fisa = screen.getByRole('heading', { name: 'Fișa a' }).parentElement
    expect(fisa?.className).toContain('overflow-y-auto')
    expect(screen.getByRole('listbox').className).toContain('overflow-y-auto')
  })

  it('ordoneazaMeniu: periculoasele la final', () => {
    expect(ordoneazaMeniu([{ k: 's', pericol: true }, { k: 'a' }, { k: 'b' }]).map((x) => x.k)).toEqual(['a', 'b', 's'])
  })
})

