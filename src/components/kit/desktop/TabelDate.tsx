'use client'

import { useMemo, useState, type ReactNode } from 'react'
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState,
  type SortingState,
} from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ArrowUpDown, Download } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { catreCsv, descarcaCsv, numeFisierCsv, type CelulaCsv } from '@/lib/export/csv'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'
import { cn } from '@/lib/utils'

import { useCorpDesktop } from './BaraUnelte'
import { dFocus, dText } from './text'

export interface ColoanaTabel<T> {
  id: string
  titlu: string
  /** Valoarea pentru sortare și export. */
  valoare: (rand: T) => string | number | null
  /** Ce se arată în celulă (implicit valoarea). */
  afisare?: (rand: T) => ReactNode
  aliniere?: 'stanga' | 'dreapta'
  /** Celula din rândul de totaluri (primește rândurile afișate). */
  total?: (randuri: readonly T[]) => ReactNode
  /** Valoarea din CSV, dacă diferă (ex. număr brut în loc de „1.250 lei”). `false` = coloana nu intră în export. */
  csv?: ((rand: T) => CelulaCsv) | false
  /** Fără sortare pe coloana asta. */
  faraSortare?: boolean
}

export interface TabelDateProps<T> {
  coloane: ReadonlyArray<ColoanaTabel<T>>
  randuri: readonly T[]
  cheie: (rand: T) => string
  /** Numele tabelului pentru cititoarele de ecran (ex. „Comenzile”). */
  eticheta: string
  /** Clic pe un rând: deschide elementul (în Listă, cu `?id=`). */
  onDeschide?: (rand: T) => void
  /** Bife pe rânduri + bara de acțiuni în bloc. */
  selectie?: boolean
  /** Acțiunile în bloc pentru rândurile bifate (apare doar cu cel puțin o bifă). */
  actiuniBloc?: (selectate: T[], golesteSelectia: () => void) => ReactNode
  /** Baza numelui fișierului exportat (`comenzi` → `comenzi-2026-11-28.csv`). Lipsă = fără buton de export. */
  numeExport?: string
  /** Ziua de azi (ISO), pentru numele fișierului. */
  aziIso?: string
  /** Rânduri pe pagină când sunt multe (implicit 100, de la 500 de rânduri în sus). */
  pePagina?: number
  /** Deasupra tabelului, în stânga barei (ex. filtrele). */
  sus?: ReactNode
  /** Tabelul gol. */
  gol?: ReactNode
  className?: string
}

const PRAG_PAGINI = 500

/** Rândurile și capul pentru CSV, în ordinea afișată. Pur, testat. */
export function randuriCsv<T>(coloane: ReadonlyArray<ColoanaTabel<T>>, randuri: readonly T[]): { cap: string[]; randuri: CelulaCsv[][] } {
  const exportate = coloane.filter((coloana) => coloana.csv !== false)
  return {
    cap: exportate.map((coloana) => coloana.titlu),
    randuri: randuri.map((rand) => exportate.map((coloana) => (typeof coloana.csv === 'function' ? coloana.csv(rand) : coloana.valoare(rand)))),
  }
}

/**
 * Tabelul pe toată lățimea (promptul 35, §4): coloane sortabile, totaluri jos, selecție multiplă cu acțiuni în bloc,
 * export CSV (descărcare din browser). Peste `@tanstack/react-table` (deja în proiect).
 */
export function TabelDate<T>({
  coloane,
  randuri,
  cheie,
  eticheta,
  onDeschide,
  selectie = false,
  actiuniBloc,
  numeExport,
  aziIso,
  pePagina = 100,
  sus,
  gol,
  className,
}: TabelDateProps<T>) {
  const [sortare, setSortare] = useState<SortingState>([])
  const [bife, setBife] = useState<RowSelectionState>({})
  const [pagina, setPagina] = useState(0)
  const esteDesktop = useEsteDesktop()
  const plin = useCorpDesktop() === 'plin'

  const definitii = useMemo<ColumnDef<T>[]>(
    () =>
      coloane.map((coloana) => ({
        id: coloana.id,
        accessorFn: (rand: T) => coloana.valoare(rand),
        header: coloana.titlu,
        enableSorting: !coloana.faraSortare,
        sortUndefined: 'last',
        sortingFn: (a, b, id) => {
          const x = a.getValue<string | number | null>(id)
          const y = b.getValue<string | number | null>(id)
          if (x === y) return 0
          if (x === null || x === '') return 1
          if (y === null || y === '') return -1
          if (typeof x === 'number' && typeof y === 'number') return x - y
          return String(x).localeCompare(String(y), 'ro', { numeric: true, sensitivity: 'base' })
        },
      })),
    [coloane],
  )

  // TanStack Table întoarce funcții nememoizabile; componenta nu e memoizată de React Compiler, deci e în regulă.
  // eslint-disable-next-line react-hooks/incompatible-library
  const tabel = useReactTable({
    data: randuri as T[],
    columns: definitii,
    state: { sorting: sortare, rowSelection: bife },
    onSortingChange: setSortare,
    onRowSelectionChange: setBife,
    getRowId: (rand) => cheie(rand),
    enableRowSelection: selectie,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  const toate = tabel.getRowModel().rows
  const cuPagini = toate.length > PRAG_PAGINI
  const nrPagini = cuPagini ? Math.ceil(toate.length / pePagina) : 1
  const paginaEfectiva = Math.min(pagina, nrPagini - 1)
  const vizibile = cuPagini ? toate.slice(paginaEfectiva * pePagina, (paginaEfectiva + 1) * pePagina) : toate
  const afisate = toate.map((rand) => rand.original)
  const selectate = tabel.getSelectedRowModel().rows.map((rand) => rand.original)
  const golesteSelectia = () => setBife({})
  const areTotaluri = coloane.some((coloana) => coloana.total)

  const exporta = () => {
    if (!numeExport) return
    const sursa = selectate.length > 0 ? afisate.filter((rand) => selectate.includes(rand)) : afisate
    const date = randuriCsv(coloane, sursa)
    descarcaCsv(numeFisierCsv(numeExport, aziIso ?? new Date().toISOString().slice(0, 10)), catreCsv(date.cap, date.randuri))
  }

  const toateBifate = toate.length > 0 && toate.every((rand) => rand.getIsSelected())
  const catevaBifate = !toateBifate && toate.some((rand) => rand.getIsSelected())

  if (!esteDesktop) return null

  const areBara = Boolean(sus) || Boolean(numeExport) || (selectie && selectate.length > 0)

  return (
    <div className={cn('hidden lg:flex lg:flex-col', plin ? 'h-full min-h-0' : 'gap-2', className)} data-tabel-date="">
      {areBara ? (
        <div className={cn('flex shrink-0 flex-nowrap items-center gap-2.5', plin ? 'h-d-unelte border-b border-border px-5' : 'min-h-d-unelte')}>
          <div className="flex min-w-0 flex-1 items-center gap-2.5">{sus}</div>
          {selectie && selectate.length > 0 ? (
            <>
              <span className={cn('shrink-0 whitespace-nowrap font-semibold text-fg', dText.baza)}>{selectate.length} selectate</span>
              {actiuniBloc?.(selectate, golesteSelectia)}
              <Button type="button" variant="quiet" size="d" onClick={golesteSelectia}>
                Deselectează
              </Button>
            </>
          ) : null}
          {numeExport ? (
            <Button type="button" variant="neutral" size="d" onClick={exporta} disabled={afisate.length === 0}>
              <Download aria-hidden />
              {selectate.length > 0 ? 'Exportă selectatele' : 'Exportă CSV'}
            </Button>
          ) : null}
        </div>
      ) : null}

      {toate.length === 0 ? (
        <div className={cn('p-4', !plin && 'rounded-d-caseta border border-border bg-surface')}>{gol}</div>
      ) : (
        <div className={cn('overflow-auto bg-surface', plin ? 'min-h-0 flex-1' : 'rounded-d-caseta border border-border')}>
          <table aria-label={eticheta} className={cn('w-full border-collapse text-fg', dText.baza)}>
            <thead className="sticky top-0 z-10 bg-surface-muted">
              <tr>
                {selectie ? (
                  <th scope="col" className="w-10 border-b border-border px-3 text-left">
                    <input
                      type="checkbox"
                      aria-label="Selectează toate rândurile"
                      checked={toateBifate}
                      ref={(el) => {
                        if (el) el.indeterminate = catevaBifate
                      }}
                      onChange={(event) => tabel.toggleAllRowsSelected(event.target.checked)}
                      className={cn('size-4 accent-primary', dFocus)}
                    />
                  </th>
                ) : null}
                {tabel.getHeaderGroups()[0].headers.map((header) => {
                  const coloana = coloane.find((item) => item.id === header.column.id)
                  const dreapta = coloana?.aliniere === 'dreapta'
                  const directie = header.column.getIsSorted()
                  const sortabila = header.column.getCanSort()
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={directie === 'asc' ? 'ascending' : directie === 'desc' ? 'descending' : sortabila ? 'none' : undefined}
                      className={cn('whitespace-nowrap border-b border-border px-3 font-semibold text-fg-subtle', dText.eticheta, dreapta ? 'text-right' : 'text-left')}
                    >
                      {sortabila ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className={cn('inline-flex h-d-control items-center gap-1 rounded font-semibold hover:text-fg', dreapta && 'flex-row-reverse', dFocus)}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {directie === 'asc' ? (
                            <ArrowUp className="size-3.5" aria-hidden />
                          ) : directie === 'desc' ? (
                            <ArrowDown className="size-3.5" aria-hidden />
                          ) : (
                            <ArrowUpDown className="size-3.5 opacity-50" aria-hidden />
                          )}
                        </button>
                      ) : (
                        <span className="inline-flex h-d-control items-center">{flexRender(header.column.columnDef.header, header.getContext())}</span>
                      )}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {vizibile.map((rand) => (
                <tr
                  key={rand.id}
                  onClick={onDeschide ? () => onDeschide(rand.original) : undefined}
                  className={cn('border-b border-border-subtle', onDeschide && 'cursor-pointer hover:bg-surface-muted', rand.getIsSelected() && 'bg-primary-soft')}
                >
                  {selectie ? (
                    <td className="px-3 py-[7px]" onClick={(event) => event.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label="Selectează rândul"
                        checked={rand.getIsSelected()}
                        onChange={rand.getToggleSelectedHandler()}
                        className={cn('size-4 accent-primary', dFocus)}
                      />
                    </td>
                  ) : null}
                  {rand.getVisibleCells().map((celula) => {
                    const coloana = coloane.find((item) => item.id === celula.column.id)
                    const continut = coloana?.afisare ? coloana.afisare(rand.original) : (celula.getValue<string | number | null>() ?? '—')
                    return (
                      <td key={celula.id} className={cn('px-3 py-[7px] align-top', coloana?.aliniere === 'dreapta' ? 'text-right tabular-nums' : 'text-left')}>
                        {continut}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
            {areTotaluri ? (
              <tfoot className="sticky bottom-0 z-10 bg-surface-muted font-bold">
                <tr className="border-t border-border">
                  {selectie ? <td className="px-3 py-[7px]" /> : null}
                  {coloane.map((coloana, index) => (
                    <td key={coloana.id} className={cn('px-3 py-[7px]', coloana.aliniere === 'dreapta' ? 'text-right tabular-nums' : 'text-left')}>
                      {coloana.total ? coloana.total(afisate) : index === 0 ? 'Total' : null}
                    </td>
                  ))}
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      )}

      {cuPagini ? (
        <div className={cn('flex shrink-0 items-center justify-end gap-2', plin && 'h-d-unelte border-t border-border px-5')}>
          <span className={cn('text-fg-muted', dText.secundar)}>
            Pagina {paginaEfectiva + 1} din {nrPagini} · {toate.length} rânduri
          </span>
          <Button type="button" variant="neutral" size="d" disabled={paginaEfectiva === 0} onClick={() => setPagina(paginaEfectiva - 1)}>
            Înapoi
          </Button>
          <Button type="button" variant="neutral" size="d" disabled={paginaEfectiva >= nrPagini - 1} onClick={() => setPagina(paginaEfectiva + 1)}>
            Înainte
          </Button>
        </div>
      ) : null}
    </div>
  )
}
