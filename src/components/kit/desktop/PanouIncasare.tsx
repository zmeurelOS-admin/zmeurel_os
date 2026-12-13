'use client'

import { useId, useState, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { formatLeiScurt, valideazaIncasare } from '@/lib/incasari/incasare'
import { cn } from '@/lib/utils'

import { CampDesktop, EtichetaCamp } from './Controale'
import { dText } from './text'

export interface PanouIncasareProps {
  total: number
  /** Cât s-a primit până acum. */
  primit: number
  rest: number
  /** Ziua de azi (ISO): data implicită, maximul din calendar. */
  aziIso: string
  /** Salvează plata; aruncă la eroare (mesajul apare în panou). */
  onIncaseaza: (plata: { sumaLei: number; dataIso: string; completeaza: boolean }) => Promise<void>
  onRenunta: () => void
  /** Eroarea venită de la salvare (ex. „Comanda s-a schimbat între timp, reîncarcă”). */
  eroare?: string | null
  /** Se salvează. */
  ocupat?: boolean
  /** Câmpuri în plus, sub sumă (metoda și documentul, promptul 43). */
  extra?: ReactNode
}

const formatSuma = (lei: number) => lei.toLocaleString('ro-RO', { minimumFractionDigits: 0, maximumFractionDigits: 2, useGrouping: false })

/**
 * Panoul „Încasează” (promptul 37, §5): tot restul (precompletat) sau o sumă parțială, cu data. Pe desktop, în
 * fereastra centrată a `BottomSheet`. Suma se verifică față de rest (`valideazaIncasare`, aceleași reguli ca RPC-ul).
 */
export function PanouIncasare({ total, primit, rest, aziIso, onIncaseaza, onRenunta, eroare, ocupat = false, extra }: PanouIncasareProps) {
  const baza = useId()
  const [sumaText, setSumaText] = useState(() => formatSuma(rest))
  const [dataIso, setDataIso] = useState(aziIso)
  const [atins, setAtins] = useState(false)
  const rezultat = valideazaIncasare(sumaText, rest)
  const mesajSuma = atins && !rezultat.ok ? rezultat.mesaj : null

  const trimite = async () => {
    setAtins(true)
    if (!rezultat.ok || ocupat || !dataIso) return
    await onIncaseaza({ sumaLei: rezultat.suma, dataIso, completeaza: rezultat.completeaza })
  }

  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        void trimite()
      }}
    >
      <p className={cn('text-fg-muted', dText.baza)}>
        Total {formatLeiScurt(total)} · încasat {formatLeiScurt(primit)} · rest <span className="font-semibold text-warning-text">{formatLeiScurt(rest)}</span>
      </p>
      <div className="grid grid-cols-2 gap-3">
        <EtichetaCamp eticheta="Suma încasată" htmlFor={`${baza}-suma`} eroare={mesajSuma}>
          <CampDesktop
            id={`${baza}-suma`}
            inputMode="decimal"
            autoComplete="off"
            sufix="lei"
            value={sumaText}
            aria-invalid={mesajSuma ? true : undefined}
            onChange={(event) => setSumaText(event.target.value)}
            onBlur={() => setAtins(true)}
          />
        </EtichetaCamp>
        <EtichetaCamp eticheta="Data" htmlFor={`${baza}-data`}>
          <CampDesktop id={`${baza}-data`} type="date" max={aziIso} value={dataIso} onChange={(event) => setDataIso(event.target.value)} required />
        </EtichetaCamp>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="quiet" size="d" onClick={() => setSumaText(formatSuma(rest))}>
          Tot restul ({formatLeiScurt(rest)})
        </Button>
        {rezultat.ok && !rezultat.completeaza ? (
          <span className={cn('text-fg-subtle', dText.secundar)}>Rămân {formatLeiScurt(rezultat.restDupa)} de încasat</span>
        ) : null}
      </div>
      {extra}
      {eroare ? (
        <p role="alert" className={cn('rounded-d border border-danger-border bg-danger-bg px-3 py-2 text-danger-text', dText.baza)}>
          {eroare}
        </p>
      ) : null}
      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="neutral" size="d" onClick={onRenunta}>
          Renunță
        </Button>
        <Button type="submit" variant="primary" size="d" loading={ocupat} disabled={!dataIso}>
          {rezultat.ok && rezultat.completeaza ? 'Încasează tot' : 'Încasează'}
        </Button>
      </div>
    </form>
  )
}
