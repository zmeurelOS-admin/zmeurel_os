import type { AnchorHTMLAttributes } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { RaportAnual } from '@/components/rapoarte/anual/RaportAnual'
import { RaportAnualDesktop } from '@/components/rapoarte/anual/RaportAnualDesktop'
import { calculeazaRaport, calitateDate, perioadaAn, recomandari, type DateAnual } from '@/lib/rapoarte/anual'

const push = vi.fn()
vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))
vi.mock('next/navigation', () => ({
  usePathname: () => '/rapoarte/anual',
  useRouter: () => ({ prefetch: vi.fn(), push, replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))

const goale: DateAnual = { vanzari: [], comenzi: [], recoltari: [], cheltuieli: [], investitii: [], culegatori: [], clienti: [] }

const cuDate: DateAnual = {
  ...goale,
  vanzari: [
    { id: 'v1', data: '2026-07-01', cantitate_kg: 100, pret_lei_kg: 30, status_plata: 'platit', client_id: null, comanda_id: null },
    { id: 'v2', data: '2026-07-02', cantitate_kg: 10, pret_lei_kg: 0, status_plata: 'neplatit', client_id: null, comanda_id: null },
  ],
  cheltuieli: [{ id: 'c1', data: '2026-07-01', categorie: 'Ambalaje', descriere: null, suma_lei: 500 }],
}

function construieste(date: DateAnual) {
  const perioada = perioadaAn(2026)
  const raport = calculeazaRaport(date, perioada)
  const calitate = calitateDate(date, raport)
  return { perioada, raport, calitate, recomandari: recomandari(raport, calitate) }
}

describe('raportul anual pe ecran (promptul 38-financiar, §4)', () => {
  it('telefon: fără vânzări (doar curentul plătit), datele sunt complete și nicio cifră nu e NaN / Infinity', () => {
    const doarCurent: DateAnual = { ...goale, cheltuieli: [{ id: 'c0', data: '2026-03-01', categorie: 'Curent', descriere: null, suma_lei: 120 }] }
    const { perioada, raport, calitate, recomandari: rec } = construieste(doarCurent)
    render(<RaportAnual raport={raport} calitate={calitate} recomandari={rec} perioada={perioada} onPerioada={vi.fn()} anCurent={2026} onPdf={vi.fn()} />)
    expect(screen.getByText('Datele sunt complete pentru perioada aleasă.')).toBeInTheDocument()
    expect(screen.queryByText(/NaN|Infinity/)).toBeNull()
  })

  it('telefon: vânzarea fără preț apare la calitatea datelor, iar „Descarcă PDF” cheamă tipărirea', async () => {
    const { perioada, raport, calitate, recomandari: rec } = construieste(cuDate)
    const onPdf = vi.fn()
    render(<RaportAnual raport={raport} calitate={calitate} recomandari={rec} perioada={perioada} onPerioada={vi.fn()} anCurent={2026} onPdf={onPdf} />)
    expect(calitate.completa).toBe(false)
    expect(screen.getAllByText(/date incomplete/).length).toBeGreaterThan(0)
    await userEvent.click(screen.getByRole('button', { name: /Descarcă PDF/ }))
    expect(onPdf).toHaveBeenCalledTimes(1)
  })

  it('telefon: anul următor nu se poate alege după anul curent', async () => {
    const { perioada, raport, calitate, recomandari: rec } = construieste(goale)
    const onPerioada = vi.fn()
    render(<RaportAnual raport={raport} calitate={calitate} recomandari={rec} perioada={perioada} onPerioada={onPerioada} anCurent={2026} onPdf={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /Anul dinainte/ }))
    expect(onPerioada).toHaveBeenCalledWith(expect.objectContaining({ tip: 'an', an: 2025 }))
    expect(screen.getByRole('button', { name: /Anul următor/ })).toBeDisabled()
  })

  it('materialul săditor se vede ca „neinclus”, pe telefon și pe desktop (promptul 40)', () => {
    const { perioada, raport, calitate, recomandari: rec } = construieste({
      ...cuDate,
      butasi: [{ id: 'b1', status: 'livrata', total_lei: 5409, data_livrare_estimata: '2026-04-01', data_comanda: null }],
    })
    expect(raport.indicatori.venituri).toBe(3000)
    const telefon = render(<RaportAnual raport={raport} calitate={calitate} recomandari={rec} perioada={perioada} onPerioada={vi.fn()} anCurent={2026} onPdf={vi.fn()} />)
    expect(screen.getByRole('list', { name: 'Material săditor' })).toHaveTextContent(/Material săditor, neinclus.*1 comandă livrată.*5\.409 lei/)
    telefon.unmount()
    render(<RaportAnualDesktop raport={raport} calitate={calitate} recomandari={rec} perioada={perioada} />)
    expect(screen.getByText('Material săditor: 5.409 lei, neinclus.')).toBeInTheDocument()
    // Cifrele sunt înaintea calității datelor.
    const cifre = screen.getByRole('region', { name: /Indicatorii/ })
    expect(cifre.compareDocumentPosition(screen.getByRole('table', { name: 'Ce lipsește din date' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('desktop: tabelul calității are linkul spre corectare, iar cheltuielile au totalul', () => {
    const { perioada, raport, calitate, recomandari: rec } = construieste(cuDate)
    render(<RaportAnualDesktop raport={raport} calitate={calitate} recomandari={rec} perioada={perioada} />)
    const tabel = screen.getByRole('table', { name: 'Ce lipsește din date' })
    expect(within(tabel).getAllByRole('link').length).toBeGreaterThan(0)
    expect(screen.getByRole('table', { name: 'Cheltuielile pe categorii' })).toHaveTextContent('Ambalaje')
  })
})
