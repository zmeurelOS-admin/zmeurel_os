import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ErrorState } from '@/components/app/ErrorState'
import { adaptiv, kitTextAdaptiv } from '@/components/kit/desktop/adaptiv'
import { Incarcare } from '@/components/kit/desktop/IncarcareDesktop'
import { KgField, useKeypadFields } from '@/components/kit/KgField'
import { NumericKeypad } from '@/components/kit/NumericKeypad'
import { kitText } from '@/components/kit/text'
import { buttonVariants } from '@/components/ui/button'

/**
 * Promptul 38, grupul A: variantele de desktop ale kitului. Sub 1024 px nu se schimbă nimic (doar clase `lg:`), iar
 * câmpul de kilograme pe desktop păstrează regulile tastaturii din aplicație: pe desktop tastatura de pe ecran nu se
 * arată (`lg:hidden`), se scrie de la tastatura calculatorului, prin aceeași componentă și aceeași logică.
 */

const clase = (text: string) => text.split(/\s+/).filter(Boolean)

describe('variantele de desktop sunt doar `lg:`', () => {
  it('fiecare clasă din `adaptiv` începe cu `lg:`', () => {
    for (const [zona, valoare] of Object.entries(adaptiv)) {
      for (const clasa of clase(valoare)) expect(`${zona}: ${clasa}`).toMatch(/^\w+: lg:/)
    }
  })

  it('`kitTextAdaptiv` = `kitText` neschimbat + clase `lg:`', () => {
    for (const [pas, valoare] of Object.entries(kitTextAdaptiv)) {
      const telefon = kitText[pas as keyof typeof kitText]
      expect(valoare.startsWith(telefon)).toBe(true)
      for (const clasa of clase(valoare.slice(telefon.length))) expect(clasa).toMatch(/^lg:/)
    }
  })

  it('butonul: mărimile de telefon își păstrează clasele, cele de desktop sunt sub `lg:`', () => {
    const touch = clase(buttonVariants({ variant: 'primary', size: 'touch' }))
    expect(touch).toEqual(expect.arrayContaining(['h-touch', 'rounded-box', 'px-5', 'text-[17px]', 'font-bold']))
    expect(touch).toEqual(expect.arrayContaining(['lg:h-d-control', 'lg:text-d-baza']))

    const principal = clase(buttonVariants({ variant: 'primary', size: 'touch-lg' }))
    expect(principal).toEqual(expect.arrayContaining(['h-touch-lg', 'text-[17px]', 'font-extrabold', 'lg:h-d-principal']))

    const iconita = clase(buttonVariants({ variant: 'quiet', size: 'icon-touch' }))
    expect(iconita).toEqual(expect.arrayContaining(['size-touch', 'rounded-full', 'lg:size-d-control']))

    // Butonul neutru: chenarul de 2 px pe telefon, de 1 px pe desktop.
    const neutru = clase(buttonVariants({ variant: 'neutral', size: 'touch' }))
    expect(neutru).toEqual(expect.arrayContaining(['border-2', 'lg:border']))

    // În afara lui `lg:`, mărimile de telefon nu au nicio clasă de desktop.
    for (const marime of ['touch', 'touch-lg', 'icon-touch'] as const) {
      const faraLg = clase(buttonVariants({ variant: 'neutral', size: marime })).filter((clasa) => !clasa.startsWith('lg:'))
      expect(faraLg.filter((clasa) => /(^|[-:])d-|text-d-|rounded-d/.test(clasa))).toEqual([])
    }
  })
})

// ─── KgField pe desktop ────────────────────────────────────────────────────────────────────────────────────────

function Cantar({ maxDecimals, maxIntegerDigits, integerOnly = false }: { maxDecimals?: number; maxIntegerDigits?: number; integerOnly?: boolean }) {
  const fields = useKeypadFields({ fields: ['cal1', 'cal2'] as const, maxDecimals, maxIntegerDigits })
  return (
    <>
      <KgField label="Calitatea 1" value={fields.values.cal1} active={fields.active === 'cal1'} onActivate={() => fields.setActive('cal1')} />
      <KgField label="Calitatea 2" size="md" value={fields.values.cal2} active={fields.active === 'cal2'} onActivate={() => fields.setActive('cal2')} />
      <NumericKeypad onKey={fields.press} integerOnly={integerOnly} />
      <output data-testid="valori">{JSON.stringify(fields.values)}</output>
      <button type="button" onClick={() => fields.setValue('cal1', 27.346)}>
        Valoare salvată
      </button>
      <button type="button" onClick={() => fields.setValue('cal2', 'nu e număr')}>
        Text nevalid
      </button>
      <button type="button" onClick={() => fields.setValue('cal1', 123456)}>
        Prea mare
      </button>
    </>
  )
}

const valori = () => JSON.parse(screen.getByTestId('valori').textContent ?? '{}') as Record<string, string>

/** Tastele de la tastatura calculatorului (pe desktop nu există tastatura de pe ecran). */
const scrie = (taste: string) => {
  for (const tasta of taste) act(() => void fireEvent.keyDown(window, { key: tasta }))
}

describe('KgField pe desktop: aceleași reguli ca tastatura din aplicație', () => {
  const original = window.matchMedia
  beforeEach(() => {
    // Desktop: (min-width: 1024px) se potrivește.
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('min-width: 1024px'),
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }))
  })
  afterEach(() => {
    window.matchMedia = original
  })

  it('tastatura de pe ecran e ascunsă pe desktop, câmpul e pe un rând de 32 px', () => {
    render(<Cantar />)
    expect(screen.getByRole('group', { name: 'Tastatură numerică' })).toHaveClass('lg:hidden')
    expect(screen.getByRole('button', { name: /Calitatea 1/ })).toHaveClass('lg:min-h-d-control', 'lg:flex-row')
  })

  it('pornește gol, fără valoare propusă', () => {
    render(<Cantar />)
    expect(valori()).toEqual({ cal1: '', cal2: '' })
    expect(screen.getByRole('button', { name: 'Calitatea 1, necompletat, activ' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Calitatea 2, necompletat' })).toBeInTheDocument()
  })

  it('zecimale: virgula sau punctul de la tastatură, cel mult 2 zecimale (implicit)', () => {
    render(<Cantar />)
    scrie('12.345')
    expect(valori().cal1).toBe('12,34')
    scrie(',')
    expect(valori().cal1).toBe('12,34')
  })

  it('zecimale: cu `maxDecimals = 1` a doua zecimală nu intră; cu numere întregi virgula e ignorată', () => {
    const { unmount } = render(<Cantar maxDecimals={1} />)
    scrie('7,25')
    expect(valori().cal1).toBe('7,2')
    unmount()
    render(<Cantar maxDecimals={0} integerOnly />)
    scrie('4,5')
    expect(valori().cal1).toBe('45')
  })

  it('cifre maxime: implicit 4 cifre întregi, sau limita dată', () => {
    const { unmount } = render(<Cantar />)
    scrie('123456')
    expect(valori().cal1).toBe('1234')
    unmount()
    render(<Cantar maxIntegerDigits={2} />)
    scrie('987,5')
    expect(valori().cal1).toBe('98,5')
  })

  it('zero de început, Backspace și câmpul activ, ca pe telefon', async () => {
    const user = userEvent.setup()
    render(<Cantar />)
    scrie('05')
    expect(valori().cal1).toBe('5')
    act(() => void fireEvent.keyDown(window, { key: 'Backspace' }))
    expect(valori().cal1).toBe('')
    await user.click(screen.getByRole('button', { name: /Calitatea 2/ }))
    scrie('3,5')
    expect(valori()).toEqual({ cal1: '', cal2: '3,5' })
  })

  it('`fields.setValue` pentru valorile existente: rotunjit la zecimalele câmpului, nevalid sau prea mare → gol', async () => {
    const user = userEvent.setup()
    render(<Cantar />)
    await user.click(screen.getByRole('button', { name: 'Valoare salvată' }))
    expect(valori().cal1).toBe('27,35')
    expect(screen.getByRole('button', { name: 'Calitatea 1, 27,35 kg, activ' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Text nevalid' }))
    expect(valori().cal2).toBe('')
    await user.click(screen.getByRole('button', { name: 'Prea mare' }))
    expect(valori().cal1).toBe('')
  })

  it('nu scrie când focusul e într-un câmp text sau cu Ctrl apăsat', () => {
    render(
      <>
        <Cantar />
        <input aria-label="Notă" />
      </>,
    )
    const nota = screen.getByRole('textbox', { name: 'Notă' })
    act(() => void fireEvent.keyDown(nota, { key: '5' }))
    act(() => void fireEvent.keyDown(window, { key: '6', ctrlKey: true }))
    expect(valori().cal1).toBe('')
  })
})

// ─── Încărcarea și eroarea paginilor (grupul E–F) ─────────────────────────────────────────────────────────────

describe('încărcarea paginilor: două noduri, alese din CSS', () => {
  it('scheletul de telefon rămâne neschimbat sub 1024 px, cel de desktop apare doar de la 1024 px', () => {
    const { container } = render(
      <Incarcare varianta="lista" eticheta="Se încarcă comenzile">
        <div data-testid="telefon" className="mx-auto w-full max-w-modul p-4" />
      </Incarcare>,
    )
    const telefon = screen.getByTestId('telefon')
    expect(telefon.parentElement).toHaveClass('lg:hidden')
    expect(telefon).toHaveClass('mx-auto', 'w-full', 'max-w-modul', 'p-4')
    const desktop = container.querySelector('[data-incarcare-desktop]')
    expect(desktop).toHaveClass('hidden', 'lg:flex')
    expect(desktop).toHaveAttribute('aria-label', 'Se încarcă comenzile')
  })

  it('pagina de eroare: clasele de telefon rămân, cele de desktop sunt sub `lg:`', () => {
    render(<ErrorState title="Ceva nu a funcționat corect" onRetry={() => undefined} />)
    const titlu = screen.getByText('Ceva nu a funcționat corect')
    expect(titlu).toHaveClass('text-lg', 'lg:text-d-cifra')
    const buton = screen.getByRole('button', { name: 'Reîncearcă' })
    expect(buton).toHaveClass('agri-cta', 'w-full', 'lg:h-d-principal', 'lg:w-auto')
    expect(buton).toHaveAttribute('data-kit', 'adaptiv')
  })
})
