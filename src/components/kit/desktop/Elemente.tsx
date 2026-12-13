'use client'

import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

import type { StatusTone } from '../StatusPill'
import { dText } from './text'

// ─── Pastila de stare ─────────────────────────────────────────────────────────

const TON_PASTILA: Record<StatusTone, string> = {
  neutral: 'bg-neutral-bg text-neutral-text',
  info: 'bg-info-bg text-info-text',
  success: 'bg-success-bg text-success-text',
  warning: 'bg-warning-bg text-warning-text',
  danger: 'bg-danger-bg text-danger-text',
}

/** `StatusPill` de desktop: 12 px, 18 px înălțime, aceleași tonuri. Nu e apăsabilă. */
export function PastilaStare({ tone = 'neutral', icon, children, className }: { tone?: StatusTone; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex min-h-[18px] max-w-full shrink-0 items-center gap-1 rounded-full px-2 font-semibold leading-tight [&_svg]:size-3',
        dText.eticheta,
        TON_PASTILA[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  )
}

// ─── Rândul din listă ─────────────────────────────────────────────────────────

export interface RandListaProps {
  /** Numele (clientul, parcela). Tăiat cu „…” când nu încape. */
  nume: ReactNode
  /** Valoarea din dreapta (suma, kg). */
  valoare?: ReactNode
  /** O linie de detalii, sub nume. */
  detalii?: ReactNode
  /** Starea (o `PastilaStare`), sub valoare. */
  stare?: ReactNode
  /** Iconiță mică înaintea numelui (prioritară). */
  semn?: ReactNode
  /** Valoarea în culoarea de avertizare (bani de încasat). */
  valoareAvertizare?: boolean
}

/**
 * Rândul standard al listei de desktop (promptul 37, §1): numele și valoarea pe prima linie, detaliile și starea pe a
 * doua (~56 px). Conținutul e text: rândul întreg e opțiunea (`VedereListaDetaliu`).
 */
export function RandLista({ nume, valoare, detalii, stare, semn, valoareAvertizare = false }: RandListaProps) {
  // Numele și detaliile se scurtează intenționat cu „…” (ca în prototip): textul întreg e în `title` și în fișă.
  const titlu = (nod: ReactNode) => (typeof nod === 'string' || typeof nod === 'number' ? String(nod) : undefined)
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-0.5">
      <span className={cn('flex min-w-0 items-center gap-1 font-semibold text-fg', dText.baza)}>
        {semn}
        <span className="min-w-0 truncate" data-text-scurtat="" title={titlu(nume)}>
          {nume}
        </span>
      </span>
      <span className={cn('whitespace-nowrap text-right font-semibold tabular-nums', dText.baza, valoareAvertizare ? 'text-warning-text' : 'text-fg')}>
        {valoare}
      </span>
      <span className={cn('min-w-0 truncate text-fg-muted', dText.secundar)} data-text-scurtat="" title={titlu(detalii)}>
        {detalii}
      </span>
      <span className="justify-self-end">{stare}</span>
    </div>
  )
}

// ─── Grila de detalii ─────────────────────────────────────────────────────────

export interface DetaliuGrila {
  cheie?: string
  eticheta: ReactNode
  valoare: ReactNode
  /** Câte coloane ocupă (2 sau 3); pe 2 coloane, cel mult 2. */
  lat?: 2 | 3
  ton?: 'avertizare' | 'succes' | 'pericol'
  /** Nu se arată (ex. bani la operator). */
  ascuns?: boolean
}

const TON_DETALIU = { avertizare: 'text-warning-text', succes: 'text-success-text', pericol: 'text-danger-text' } as const

/**
 * Cheie–valoare pe 3 coloane (2 sub 1280 px), cu bordură de 1 px între celule (promptul 37, §1, `.grid` din
 * prototip). Elementele ascunse lipsesc din DOM.
 */
export function GrilaDetalii({ elemente, className, coloane = 3 }: { elemente: readonly DetaliuGrila[]; className?: string; coloane?: 2 | 3 }) {
  const vizibile = elemente.filter((element) => !element.ascuns)
  if (vizibile.length === 0) return null
  return (
    <dl
      className={cn(
        'grid overflow-hidden rounded-d-caseta border border-border bg-surface',
        coloane === 3 ? 'grid-cols-2 xl:grid-cols-3' : 'grid-cols-2',
        // Bordura dintre celule: fiecare celulă are dreapta + jos; marginea exterioară o dă containerul (-1 px).
        '[&>div]:-mb-px [&>div]:-mr-px [&>div]:border-b [&>div]:border-r [&>div]:border-border',
        className,
      )}
    >
      {vizibile.map((element, index) => (
        <div
          key={element.cheie ?? index}
          className={cn('min-w-0 px-3 py-2', element.lat === 3 ? 'col-span-2 xl:col-span-3' : element.lat === 2 ? 'col-span-2' : '')}
        >
          <dt className={cn('text-fg-subtle', dText.eticheta)}>{element.eticheta}</dt>
          <dd className={cn('break-words font-semibold tabular-nums', dText.baza, element.ton ? TON_DETALIU[element.ton] : 'text-fg')}>{element.valoare}</dd>
        </div>
      ))}
    </dl>
  )
}

// ─── Caseta fișei ─────────────────────────────────────────────────────────────

export interface CasetaFisaProps {
  titlu?: ReactNode
  /** În dreapta titlului: o legătură („Fișa clientului”) sau un buton mic. */
  dreapta?: ReactNode
  children: ReactNode
  /** Conținutul primește padding (implicit). `false` pentru tabele și liste care își au marginile lor. */
  padding?: boolean
  className?: string
}

/** Titlul unei casete (sau al unei secțiuni dintr-o casetă: Istoric / Notă). */
export function TitluCaseta({ children, dreapta, separat = false }: { children: ReactNode; dreapta?: ReactNode; separat?: boolean }) {
  return (
    <div className={cn('flex min-h-[34px] items-center justify-between gap-2 border-b border-border px-3 py-1.5', separat && 'border-t')}>
      <h3 className={cn('font-semibold text-fg-muted', dText.baza)}>{children}</h3>
      {dreapta ? <div className={cn('flex shrink-0 items-center gap-2', dText.secundar)}>{dreapta}</div> : null}
    </div>
  )
}

/**
 * Caseta din fișa de desktop (promptul 37, §1): titlu mic, conținutul dedesubt, bordură de 1 px, raza de 9 px.
 * Înlocuiește cardurile mari de telefon pe desktop.
 */
export function CasetaFisa({ titlu, dreapta, children, padding = true, className }: CasetaFisaProps) {
  return (
    <section className={cn('min-w-0 overflow-hidden rounded-d-caseta border border-border bg-surface', className)}>
      {titlu || dreapta ? <TitluCaseta dreapta={dreapta}>{titlu}</TitluCaseta> : null}
      <div className={cn(padding && 'p-3', dText.baza, 'text-fg')}>{children}</div>
    </section>
  )
}

// ─── Tabelul mic ──────────────────────────────────────────────────────────────

export interface ColoanaMica<T> {
  id: string
  titlu: ReactNode
  afisare: (rand: T) => ReactNode
  dreapta?: boolean
  /** Celula din rândul de total. */
  total?: ReactNode
  className?: string
}

/** Tabel simplu într-o casetă (promptul 37, §1): cap 12 px, celule 13.5 px, rândul de total îngroșat. */
export function TabelMic<T>({
  coloane,
  randuri,
  cheie,
  eticheta,
  faraCap = false,
  capFix = false,
  gol,
  onDeschide,
}: {
  coloane: ReadonlyArray<ColoanaMica<T>>
  randuri: readonly T[]
  cheie: (rand: T, index: number) => string
  eticheta: string
  faraCap?: boolean
  /** Capul rămâne sus când tabelul derulează în panoul lui (tabelele lungi). */
  capFix?: boolean
  gol?: ReactNode
  onDeschide?: (rand: T) => void
}) {
  const areTotal = coloane.some((coloana) => coloana.total !== undefined)
  if (randuri.length === 0 && gol) return <div className={cn('p-3 text-fg-muted', dText.baza)}>{gol}</div>
  return (
    <table aria-label={eticheta} className={cn('w-full border-collapse text-fg', dText.baza)}>
      {faraCap ? null : (
        <thead className={capFix ? 'sticky top-0 z-10 bg-surface-muted' : undefined}>
          <tr>
            {coloane.map((coloana) => (
              <th
                key={coloana.id}
                scope="col"
                className={cn('border-b border-border px-3 py-1.5 font-semibold text-fg-subtle', dText.eticheta, coloana.dreapta ? 'text-right' : 'text-left')}
              >
                {coloana.titlu}
              </th>
            ))}
          </tr>
        </thead>
      )}
      <tbody>
        {randuri.map((rand, index) => (
          <tr
            key={cheie(rand, index)}
            onClick={onDeschide ? () => onDeschide(rand) : undefined}
            className={cn('border-b border-border last:border-b-0', onDeschide && 'cursor-pointer hover:bg-surface-muted')}
          >
            {coloane.map((coloana) => (
              <td key={coloana.id} className={cn('px-3 py-[7px] align-top', coloana.dreapta && 'text-right tabular-nums', coloana.className)}>
                {coloana.afisare(rand)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
      {areTotal ? (
        <tfoot>
          <tr className="border-t border-border font-bold">
            {coloane.map((coloana, index) => (
              <td key={coloana.id} className={cn('px-3 py-[7px]', coloana.dreapta && 'text-right tabular-nums')}>
                {coloana.total ?? (index === 0 ? 'Total' : null)}
              </td>
            ))}
          </tr>
        </tfoot>
      ) : null}
    </table>
  )
}

// ─── Istoricul ────────────────────────────────────────────────────────────────

export interface PasIstoric {
  cheie?: string
  cand: ReactNode
  ce: ReactNode
  /** Un pas care urmează (programat): textul estompat. */
  viitor?: boolean
}

/** Lista „Istoric” din fișă: data în stânga (58 px), textul în dreapta. */
export function IstoricMic({ pasi, className }: { pasi: readonly PasIstoric[]; className?: string }) {
  return (
    <ol className={cn('grid gap-1.5 px-3 py-2', dText.secundar, className)}>
      {pasi.map((pas, index) => (
        <li key={pas.cheie ?? index} className="flex gap-2">
          <span className="w-[64px] shrink-0 text-fg-subtle">{pas.cand}</span>
          <span className={cn('min-w-0 break-words', pas.viitor ? 'text-fg-subtle' : 'text-fg')}>{pas.ce}</span>
        </li>
      ))}
    </ol>
  )
}

// ─── Cifrele ──────────────────────────────────────────────────────────────────

export interface CifraBanda {
  cheie?: string
  valoare: ReactNode
  eticheta: ReactNode
  ton?: 'avertizare' | 'pericol' | 'succes'
  ascuns?: boolean
}

const TON_CIFRA = { avertizare: 'text-warning-text', pericol: 'text-danger-text', succes: 'text-success-text' } as const

/**
 * Banda de cifre din antetul de desktop (promptul 37, §2): 2–4 cifre pe o linie, cifra de 15 px și eticheta mică.
 * Sub 1400 px se arată doar primele două (restul încap rar lângă titlu, comutatoare și acțiuni).
 */
export function BandaCifre({ cifre, className }: { cifre: readonly CifraBanda[]; className?: string }) {
  const vizibile = cifre.filter((cifra) => !cifra.ascuns)
  if (vizibile.length === 0) return null
  return (
    <dl className={cn('flex min-w-0 items-baseline gap-[18px] whitespace-nowrap text-fg-muted', dText.secundar, className)} aria-label="Pe scurt">
      {vizibile.map((cifra, index) => (
        <div key={cifra.cheie ?? index} className={cn('flex items-baseline gap-1', index >= 2 && 'hidden min-[1400px]:flex')}>
          <dd className={cn('font-bold', dText.cifra, cifra.ton ? TON_CIFRA[cifra.ton] : 'text-fg')}>{cifra.valoare}</dd>
          <dt>{cifra.eticheta}</dt>
        </div>
      ))}
    </dl>
  )
}

/** Placă joasă (≤ 64 px) pentru tablouri (Acasă, Bani): cifra de 18 px, eticheta de 12.5 px. Înlocuiește `StatTile`. */
export function PlacaCifra({ valoare, eticheta, ton, unitate, className }: { valoare: ReactNode; eticheta: ReactNode; unitate?: string; ton?: 'avertizare' | 'pericol' | 'succes' | 'principal'; className?: string }) {
  return (
    <div
      className={cn(
        'flex min-h-[56px] min-w-0 flex-col justify-center rounded-d-caseta border px-3 py-2',
        ton === 'principal' ? 'border-primary bg-primary text-primary-contrast' : 'border-border bg-surface',
        className,
      )}
    >
      <span
        data-text-scurtat=""
        title={typeof valoare === 'string' ? valoare : undefined}
        className={cn(
          'truncate font-bold tabular-nums',
          dText.titlu,
          ton === 'principal' ? '' : ton ? TON_CIFRA[ton] : 'text-fg',
        )}
      >
        {valoare}
        {unitate ? <span className={cn('ml-1 font-semibold', dText.baza)}>{unitate}</span> : null}
      </span>
      <span
        data-text-scurtat=""
        title={typeof eticheta === 'string' ? eticheta : undefined}
        className={cn('truncate', dText.secundar, ton === 'principal' ? 'opacity-85' : 'text-fg-muted')}
      >
        {eticheta}
      </span>
    </div>
  )
}
