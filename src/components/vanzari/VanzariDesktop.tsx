'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { ReceiptText } from 'lucide-react'

import {
  ActiuniFisa,
  AntetFisa,
  BaraUnelte,
  CasetaFisa,
  CautareLista,
  CorpDesktop,
  EmptyState,
  GrilaDetalii,
  Notice,
  PastilaStare,
  RandLista,
  TabelDate,
  TitluCaseta,
  TitluLista,
  VedereListaDetaliu,
  dText,
  type ColoanaTabel,
} from '@/components/kit'
import { formatKg, formatLei, formatLeiKg, shortDateRo } from '@/lib/format-ro'
import type { VedereModul } from '@/lib/ui/useIdDinUrl'
import { VANZARE_RAPIDA_NOTA, searchVanzari, type VanzareRow } from '@/lib/vanzari/view'
import { cn } from '@/lib/utils'

import { useVanzareFisa } from './useVanzareFisa'
import { ETICHETA_FEL_FARA_BANI, esteFelFaraBani } from '@/lib/vanzari/fara-pret'

/** Nota vânzării (`observatii_ladite`), fără marcajul „Vânzare rapidă”. */
function notaVanzare(row: VanzareRow): string {
  return String(row.observatii_ladite ?? '').replace(VANZARE_RAPIDA_NOTA, '').trim()
}

/** „Fără preț” / motivul gratuității, sau `null` pentru o vânzare cu preț (promptul 38-financiar, §1). */
function PastilaFaraBani({ row }: { row: VanzareRow }) {
  if (row.starePret === 'fara_pret') return <PastilaStare tone="warning">Fără preț</PastilaStare>
  if (row.starePret === 'gratuit') {
    return <PastilaStare tone="neutral">{esteFelFaraBani(row.orderKind) ? ETICHETA_FEL_FARA_BANI[row.orderKind] : 'Gratuit'}</PastilaStare>
  }
  return null
}

function VanzareFisa(props: { vanzare: VanzareRow; todayIso: string; canWrite: boolean; vanzariPlataPartiala: boolean }) {
  const fisa = useVanzareFisa({ ...props, activ: true, inPanou: true, onClose: () => undefined })
  if (!fisa) return null
  const row = props.vanzare
  const stare =
    row.starePret !== 'cu_pret' ? (
      <PastilaFaraBani row={row} />
    ) : (
      <PastilaStare tone={row.incasata ? 'success' : 'warning'}>
        {row.incasata ? (row.data_incasare ? `Încasat · ${shortDateRo(row.data_incasare)}` : 'Încasat') : 'Neîncasat'}
      </PastilaStare>
    )

  if (fisa.view !== 'detalii') {
    return (
      <div className="space-y-3.5">
        <AntetFisa titlu={row.clientNume} stare={stare} context={`total ${formatLei(row.total)} · rest ${formatLei(row.rest)}`} />
        <CasetaFisa titlu={fisa.view === 'incaseaza' ? 'Încasează' : fisa.title} className="max-w-xl">
          {fisa.content}
        </CasetaFisa>
      </div>
    )
  }

  return (
    <div className="space-y-3.5">
      <AntetFisa
        titlu={row.clientNume}
        stare={stare}
        context={fisa.description}
        actiuni={<ActiuniFisa {...fisa.actiuniDesktop} etichetaMeniu="Mai multe acțiuni pentru vânzare" />}
      />
      {fisa.eroare ? (
        <Notice tone="danger" title="Nu s-a salvat">
          {fisa.eroare}
        </Notice>
      ) : null}
      <GrilaDetalii
        elemente={[
          { cheie: 'kg', eticheta: 'Cantitate', valoare: formatKg(Number(row.cantitate_kg) || 0) },
          { cheie: 'pret', eticheta: 'Preț', valoare: formatLeiKg(Number(row.pret_lei_kg) || 0) },
          { cheie: 'total', eticheta: 'Total', valoare: formatLei(row.total) },
          { cheie: 'data', eticheta: 'Ziua vânzării', valoare: shortDateRo(row.data) },
          { cheie: 'telefon', eticheta: 'Telefon', valoare: row.telefon ?? '—' },
          {
            cheie: 'rest',
            eticheta: 'De încasat',
            valoare: row.incasata ? 'Încasat ✓' : formatLei(row.rest),
            ton: row.incasata ? 'succes' : 'avertizare',
          },
          {
            cheie: 'primit',
            eticheta: 'A dat până acum',
            valoare: row.incasata ? formatLei(row.total) : row.primit > 0 ? `${formatLei(row.primit)}${row.data_incasare_partiala ? ` · ${shortDateRo(row.data_incasare_partiala)}` : ''}` : '—',
          },
          { cheie: 'fel', eticheta: 'De unde', valoare: row.rapida ? 'Vânzare rapidă' : row.comanda_id ? 'Din comanda livrată' : 'Vânzare directă', lat: 2 },
        ]}
      />
      {notaVanzare(row) ? (
        <CasetaFisa padding={false} className="max-w-2xl">
          <TitluCaseta>Notă</TitluCaseta>
          <p className={cn('whitespace-pre-line break-words px-3 py-2 text-fg-muted', dText.secundar)}>{notaVanzare(row)}</p>
        </CasetaFisa>
      ) : null}
    </div>
  )
}

export interface VanzariDesktopProps {
  /** Rândurile filei alese (luna sau neîncasatele), cele mai noi primele. */
  randuri: readonly VanzareRow[]
  todayIso: string
  canWrite: boolean
  vanzariPlataPartiala: boolean
  vedere: VedereModul
  idAles: string | null
  onAlege: (id: string, optiuni: { push: boolean }) => void
  onDeschideDinTabel: (id: string) => void
  /** Filele (Luna / Neîncasate), în bara de unelte. */
  file: ReactNode
  /** Luna (‹ noiembrie 2026 ›), în bara de unelte. */
  luna?: ReactNode
  /** Comutatorul Listă / Tabel. */
  comutatorVedere?: ReactNode
}

/**
 * Vânzările pe desktop (promptul 35, §8; compacte din 37, §3): bara de unelte (filele, luna, căutarea), apoi
 * listă + fișă (grila detaliilor, „Încasează” în cap) sau tabelul cu totaluri și CSV, pe toată înălțimea.
 */
export function VanzariDesktop({ randuri, todayIso, canWrite, vanzariPlataPartiala, vedere, idAles, onAlege, onDeschideDinTabel, file, luna, comutatorVedere }: VanzariDesktopProps) {
  const [text, setText] = useState('')
  const lista = useMemo(() => searchVanzari(randuri, text), [randuri, text])
  const gol = <EmptyState icon={<ReceiptText />} title="Nicio vânzare aici" description="Vânzările apar singure când livrezi o comandă; la poartă, cu „Vânzare rapidă”." />
  const unelte = (
    <BaraUnelte
      file={file}
      cautare={<CautareLista aria-label="Caută după client" placeholder="Client" value={text} onChange={setText} />}
      filtre={luna}
      vedere={comutatorVedere}
    />
  )

  const coloane: ColoanaTabel<VanzareRow>[] = [
    { id: 'data', titlu: 'Data', valoare: (row) => row.data.slice(0, 10), afisare: (row) => shortDateRo(row.data) },
    { id: 'client', titlu: 'Client', valoare: (row) => row.clientNume },
    { id: 'kg', titlu: 'kg', valoare: (row) => Number(row.cantitate_kg) || 0, aliniere: 'dreapta', total: (rs) => formatKg(rs.reduce((sum, row) => sum + (Number(row.cantitate_kg) || 0), 0)) },
    { id: 'pret', titlu: 'lei/kg', valoare: (row) => Number(row.pret_lei_kg) || 0, afisare: (row) => formatLeiKg(Number(row.pret_lei_kg) || 0), aliniere: 'dreapta' },
    { id: 'total', titlu: 'Total', valoare: (row) => row.total, afisare: (row) => formatLei(row.total), aliniere: 'dreapta', total: (rs) => formatLei(rs.reduce((sum, row) => sum + row.total, 0)) },
    {
      id: 'plata',
      titlu: 'Plată',
      valoare: (row) => (row.incasata ? 'Încasat' : 'Neîncasat'),
      afisare: (row) => <PastilaStare tone={row.incasata ? 'success' : 'warning'}>{row.incasata ? 'Încasat' : 'Neîncasat'}</PastilaStare>,
    },
    { id: 'rest', titlu: 'Rest', valoare: (row) => row.rest, afisare: (row) => (row.rest > 0 ? formatLei(row.rest) : '—'), aliniere: 'dreapta', total: (rs) => formatLei(rs.reduce((sum, row) => sum + row.rest, 0)) },
  ]

  if (vedere === 'tabel') {
    return (
      <CorpDesktop unelte={unelte}>
        <TabelDate<VanzareRow>
          eticheta="Vânzările"
          coloane={coloane}
          randuri={lista}
          cheie={(row) => row.id}
          onDeschide={(row) => onDeschideDinTabel(row.id)}
          selectie
          numeExport="vanzari"
          aziIso={todayIso}
          gol={gol}
        />
      </CorpDesktop>
    )
  }

  return (
    <CorpDesktop unelte={unelte}>
      <VedereListaDetaliu<VanzareRow>
        etichetaLista="Vânzările"
        elemente={lista}
        cheie={(row) => row.id}
        idAles={idAles}
        onAlege={onAlege}
        capLista={<TitluLista>{lista.length} {lista.length === 1 ? 'vânzare' : 'vânzări'}</TitluLista>}
        gol={gol}
        randeazaRand={(row) => (
          <RandLista
            nume={row.clientNume}
            valoare={formatLei(row.total)}
            detalii={`${shortDateRo(row.data)} · ${formatKg(Number(row.cantitate_kg) || 0)}${row.rapida ? ' · rapidă' : ''}`}
            stare={
              row.starePret !== 'cu_pret' ? (
                <PastilaFaraBani row={row} />
              ) : (
                <PastilaStare tone={row.incasata ? 'success' : 'warning'}>{row.incasata ? 'Încasat' : row.primit > 0 ? `Rest ${formatLei(row.rest)}` : 'Neîncasat'}</PastilaStare>
              )
            }
          />
        )}
        randeazaFisa={(row) => <VanzareFisa key={row.id} vanzare={row} todayIso={todayIso} canWrite={canWrite} vanzariPlataPartiala={vanzariPlataPartiala} />}
      />
    </CorpDesktop>
  )
}
