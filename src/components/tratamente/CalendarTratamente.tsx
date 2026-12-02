'use client'

import { useEffect, useMemo, useRef } from 'react'
import { DropdownMenu } from 'radix-ui'

import { adaptiv, kitFocus, kitTextAdaptiv as kitText } from '@/components/kit'
import { ETICHETA_PUNCT, ORDINE_PUNCTE, calendarTratamente, type Punct, type TipPunct } from '@/lib/tratamente/calendar'
import type { RandJurnal } from '@/lib/tratamente/jurnal'
import { ETICHETA_TIP } from '@/lib/tratamente/model'
import { ziCuDataRo } from '@/lib/tratamente/zile'
import { cn } from '@/lib/utils'

const CLASA_PUNCT: Record<TipPunct, string> = {
  stropire: 'bg-primary',
  sol: 'bg-info',
  planificat: 'border-2 border-primary bg-surface',
}

function Bulina({ tip }: { tip: TipPunct }) {
  return <span aria-hidden className={cn('inline-block size-2.5 shrink-0 rounded-full', CLASA_PUNCT[tip])} />
}

function etichetaSaptamana(start: string): string {
  return `${Number(start.slice(8, 10))}.${start.slice(5, 7)}`
}

function textCelula(puncte: Punct[]): string {
  return puncte.map((punct) => `${ETICHETA_PUNCT[punct.tip].toLocaleLowerCase('ro-RO')}${punct.chei.length > 1 ? ` × ${punct.chei.length}` : ''}`).join(', ')
}

export interface CalendarTratamenteProps {
  jurnal: readonly RandJurnal[]
  azi: string
  /** Id-urile parcelelor în ordinea din Parcele. */
  ordineParcele: readonly string[]
  numeParcele: ReadonlyMap<string, string>
  /** Clic pe o aplicare: o deschide (fișa din Aplicări). */
  onDeschide: (cheie: string) => void
}

/**
 * Calendarul tratamentelor pe desktop (promptul 36, §A3): parcelele pe rânduri, săptămânile anului pe coloane, câte un
 * punct pe tip (stropire, fertirigare / la sol, planificat). O celulă cu o singură aplicare o deschide direct; cu mai
 * multe, un meniu cu fiecare aplicare. Coloana parcelei rămâne lipită la stânga când tabelul se derulează.
 */
export function CalendarTratamente({ jurnal, azi, ordineParcele, numeParcele, onDeschide }: CalendarTratamenteProps) {
  const an = Number(azi.slice(0, 4))
  const calendar = useMemo(() => calendarTratamente(jurnal, { azi, an, ordineParcele }), [an, azi, jurnal, ordineParcele])
  const peCheie = useMemo(() => new Map(jurnal.map((rand) => [rand.key, rand])), [jurnal])
  const nume = (id: string) => numeParcele.get(id) ?? 'Parcelă'
  const derulare = useRef<HTMLDivElement>(null)

  // La deschidere, săptămâna curentă se vede (cu câteva săptămâni dinainte), fără derulare de mână.
  useEffect(() => {
    const cutie = derulare.current
    const curenta = cutie?.querySelector<HTMLElement>('th[aria-current="date"]')
    const primaColoana = cutie?.querySelector<HTMLElement>('thead th')
    if (!cutie || !curenta) return
    cutie.scrollLeft = Math.max(0, curenta.offsetLeft - (primaColoana?.offsetWidth ?? 0) - curenta.offsetWidth * 8)
  }, [calendar])

  return (
    <div className="space-y-3">
      <div className={cn('flex flex-wrap items-center gap-x-5 gap-y-2 text-fg-muted', kitText.secondary)} aria-label="Legenda">
        {ORDINE_PUNCTE.map((tip) => (
          <span key={tip} className="inline-flex items-center gap-2">
            <Bulina tip={tip} />
            {ETICHETA_PUNCT[tip]}
          </span>
        ))}
        <span>· Săptămânile din {an}, de luni.</span>
      </div>

      {calendar.randuri.length === 0 ? (
        <p className={cn('rounded-box border border-border bg-surface p-4 text-fg-muted', kitText.secondary)}>Niciun tratament cu dată în {an}.</p>
      ) : (
        <div ref={derulare} className="overflow-x-auto rounded-box border border-border bg-surface">
          <table className="border-separate border-spacing-0">
            <caption className="sr-only">Tratamentele pe parcele și săptămâni, {an}</caption>
            <thead>
              <tr>
                <th scope="col" className={cn('sticky left-0 z-10 min-w-48 border-b border-r border-border bg-surface px-3 py-2 text-left font-bold text-fg', kitText.secondary)}>
                  Parcelă
                </th>
                {calendar.saptamani.map((saptamana) => (
                  <th
                    key={saptamana.start}
                    scope="col"
                    className={cn(
                      'min-w-12 border-b border-border px-1 py-2 text-center font-semibold text-fg-muted',
                      kitText.helper,
                      saptamana.curenta && 'bg-primary-soft text-fg',
                    )}
                    aria-current={saptamana.curenta ? 'date' : undefined}
                  >
                    {etichetaSaptamana(saptamana.start)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {calendar.randuri.map((rand) => (
                <tr key={rand.parcelaId}>
                  <th scope="row" className={cn('sticky left-0 z-10 border-b border-r border-border-subtle bg-surface px-3 py-1 text-left font-semibold text-fg', kitText.secondary)}>
                    {nume(rand.parcelaId)}
                  </th>
                  {rand.celule.map((puncte, index) => {
                    const saptamana = calendar.saptamani[index]
                    const chei = puncte.flatMap((punct) => punct.chei)
                    const eticheta = `${nume(rand.parcelaId)}, săptămâna din ${etichetaSaptamana(saptamana.start)}: ${textCelula(puncte)}`
                    const continut = (
                      <span className="flex items-center justify-center gap-1">
                        {puncte.map((punct) => (
                          <span key={punct.tip} className="inline-flex items-center gap-0.5">
                            <Bulina tip={punct.tip} />
                            {punct.chei.length > 1 ? <span className={cn('font-bold text-fg', kitText.helper)}>{punct.chei.length}</span> : null}
                          </span>
                        ))}
                      </span>
                    )
                    const clasaButon = cn('flex h-touch w-full min-w-12 items-center justify-center rounded-control hover:bg-surface-muted', adaptiv.controlFix, kitFocus)
                    return (
                      <td key={saptamana.start} className={cn('border-b border-border-subtle p-0.5', saptamana.curenta && 'bg-primary-soft')}>
                        {chei.length === 0 ? null : chei.length === 1 ? (
                          <button type="button" className={clasaButon} aria-label={eticheta} onClick={() => onDeschide(chei[0])}>
                            {continut}
                          </button>
                        ) : (
                          <DropdownMenu.Root modal={false}>
                            <DropdownMenu.Trigger asChild>
                              <button type="button" className={clasaButon} aria-label={eticheta}>
                                {continut}
                              </button>
                            </DropdownMenu.Trigger>
                            <DropdownMenu.Portal>
                              <DropdownMenu.Content align="start" sideOffset={4} className="z-popover min-w-64 max-w-sm rounded-box border border-border bg-surface p-1.5 shadow-2">
                                {chei.map((cheie) => {
                                  const aplicare = peCheie.get(cheie)
                                  if (!aplicare) return null
                                  return (
                                    <DropdownMenu.Item
                                      key={cheie}
                                      onSelect={() => onDeschide(cheie)}
                                      className={cn('flex min-h-touch cursor-pointer items-center gap-3 rounded-control px-3 py-2 text-fg outline-none data-[highlighted]:bg-surface-muted', adaptiv.control, kitText.base)}
                                    >
                                      <Bulina tip={aplicare.stare === 'planificat' ? 'planificat' : aplicare.tip === 'fertirigare' || aplicare.tip === 'sol' ? 'sol' : 'stropire'} />
                                      <span className="min-w-0 flex-1 break-words">
                                        {ETICHETA_TIP[aplicare.tip]} · {aplicare.zi ? ziCuDataRo(aplicare.zi) : 'fără dată'}
                                        {aplicare.stare === 'planificat' ? ' · planificat' : ''}
                                      </span>
                                    </DropdownMenu.Item>
                                  )
                                })}
                              </DropdownMenu.Content>
                            </DropdownMenu.Portal>
                          </DropdownMenu.Root>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
