'use client'

import type { ReactNode } from 'react'
import { Wallet } from 'lucide-react'

import {
  ActiuniFisa,
  AntetFisa,
  BaraUnelte,
  CasetaFisa,
  CautareLista,
  CorpDesktop,
  EmptyState,
  GrilaDetalii,
  PastilaStare,
  RandLista,
  TabelDate,
  TitluLista,
  VedereListaDetaliu,
  type ActiuniFisaProps,
  type ColoanaTabel,
} from '@/components/kit'
import { resolveCheltuialaCategorie, resolveInvestitieCategorie } from '@/lib/financial/categories'
import { capitalizeRo, formatLei, shortDateRo, weekdayDateRo } from '@/lib/format-ro'
import type { Cheltuiala } from '@/lib/supabase/queries/cheltuieli'
import type { Investitie } from '@/lib/supabase/queries/investitii'
import { isAutoManoperaCheltuiala } from '@/lib/supabase/queries/manopera-auto'
import type { VedereModul } from '@/lib/ui/useIdDinUrl'

import { CategorieIcon } from './CategorieIcon'

export type RandBani = { kind: 'cheltuiala'; row: Cheltuiala } | { kind: 'investitie'; row: Investitie }

const categorieRand = (item: RandBani) => (item.kind === 'cheltuiala' ? resolveCheltuialaCategorie(item.row.categorie) : resolveInvestitieCategorie(item.row.categorie))
const titluRand = (item: RandBani) => {
  if (item.kind === 'cheltuiala' && isAutoManoperaCheltuiala(item.row)) return 'Manoperă cules'
  return item.row.descriere?.replace('[AUTO_MANOPERA]', '').trim() || categorieRand(item)
}

export interface CheltuieliDesktopProps {
  randuri: readonly RandBani[]
  parcelaNames: ReadonlyMap<string, string>
  todayIso: string
  vedere: VedereModul
  idAles: string | null
  onAlege: (id: string, optiuni: { push: boolean }) => void
  onDeschideDinTabel: (id: string) => void
  /** Confirmarea ștergerii, în locul detaliilor (aceeași ca în foaia de pe telefon). */
  confirmareStergere?: ReactNode
  /** Acțiunile fișei, în cap (promptul 36, §A1). */
  actiuniFisa?: Pick<ActiuniFisaProps, 'principala' | 'rand' | 'meniu'>
  /** Perioada (‹ luna / anul ›), în bara de unelte. */
  perioada: ReactNode
  cautare: string
  onCautare: (text: string) => void
  comutatorVedere?: ReactNode
  /** id cheltuială → regula recurentă care a generat-o (promptul 38-financiar, §3). */
  regulaRandului?: ReadonlyMap<string, string>
}

/**
 * Cheltuielile și investițiile pe desktop (promptul 35, §8; compacte din 37, §3): bara de unelte (perioada, căutarea,
 * vederea), apoi listă + fișă (grila detaliilor) sau tabelul cu totaluri și CSV, pe toată înălțimea.
 */
export function CheltuieliDesktop({
  randuri,
  parcelaNames,
  todayIso,
  vedere,
  idAles,
  onAlege,
  onDeschideDinTabel,
  confirmareStergere,
  actiuniFisa,
  perioada,
  cautare,
  onCautare,
  comutatorVedere,
  regulaRandului,
}: CheltuieliDesktopProps) {
  const gol = <EmptyState icon={<Wallet />} title="Nimic în perioada aleasă" description="Schimbă luna (anul, la investiții) sau căutarea." />
  const investitii = randuri.some((item) => item.kind === 'investitie')
  const unelte = (
    <BaraUnelte
      file={perioada}
      cautare={<CautareLista aria-label="Caută după categorie, furnizor sau descriere" placeholder="Categorie, furnizor…" value={cautare} onChange={onCautare} />}
      vedere={comutatorVedere}
    />
  )

  const coloane: ColoanaTabel<RandBani>[] = [
    { id: 'data', titlu: 'Data', valoare: (item) => item.row.data.slice(0, 10), afisare: (item) => shortDateRo(item.row.data) },
    { id: 'categorie', titlu: 'Categorie', valoare: categorieRand },
    { id: 'descriere', titlu: 'Ce', valoare: titluRand },
    { id: 'furnizor', titlu: 'Furnizor', valoare: (item) => item.row.furnizor?.trim() || null },
    ...(investitii || randuri.some((item) => item.row.parcela_id)
      ? [{ id: 'parcela', titlu: 'Parcelă', valoare: (item: RandBani) => (item.row.parcela_id ? (parcelaNames.get(item.row.parcela_id) ?? null) : null) }]
      : []),
    { id: 'bon', titlu: 'Bon', valoare: (item) => (item.row.document_url ? 'da' : null), faraSortare: true },
    {
      id: 'suma',
      titlu: 'Sumă',
      valoare: (item) => Number(item.row.suma_lei) || 0,
      afisare: (item) => formatLei(Number(item.row.suma_lei) || 0),
      aliniere: 'dreapta',
      total: (rs) => formatLei(rs.reduce((sum, item) => sum + (Number(item.row.suma_lei) || 0), 0)),
    },
  ]

  if (vedere === 'tabel') {
    return (
      <CorpDesktop unelte={unelte}>
        <TabelDate<RandBani>
          eticheta={investitii ? 'Investițiile' : 'Cheltuielile'}
          coloane={coloane}
          randuri={randuri}
          cheie={(item) => item.row.id}
          onDeschide={(item) => onDeschideDinTabel(item.row.id)}
          selectie
          numeExport={investitii ? 'investitii' : 'cheltuieli'}
          aziIso={todayIso}
          gol={gol}
        />
      </CorpDesktop>
    )
  }

  return (
    <CorpDesktop unelte={unelte}>
      <VedereListaDetaliu<RandBani>
        etichetaLista={investitii ? 'Investițiile' : 'Cheltuielile'}
        elemente={randuri}
        cheie={(item) => item.row.id}
        idAles={idAles}
        onAlege={onAlege}
        capLista={<TitluLista>{randuri.length} {investitii ? (randuri.length === 1 ? 'investiție' : 'investiții') : randuri.length === 1 ? 'cheltuială' : 'cheltuieli'}</TitluLista>}
        gol={gol}
        randeazaRand={(item) => (
          <RandLista
            semn={
              <span className="flex size-5 shrink-0 items-center justify-center text-fg-muted [&_svg]:size-3.5" aria-hidden>
                <CategorieIcon kind={item.kind} categorie={item.row.categorie} />
              </span>
            }
            nume={titluRand(item)}
            valoare={formatLei(Number(item.row.suma_lei) || 0)}
            detalii={[shortDateRo(item.row.data), categorieRand(item) === titluRand(item) ? null : categorieRand(item), item.row.furnizor?.trim()].filter(Boolean).join(' · ')}
            stare={
              regulaRandului?.has(item.row.id) ? (
                <PastilaStare tone="info">recurentă</PastilaStare>
              ) : item.row.document_url ? (
                <PastilaStare>bon</PastilaStare>
              ) : null
            }
          />
        )}
        randeazaFisa={(item) => {
          const auto = item.kind === 'cheltuiala' && isAutoManoperaCheltuiala(item.row)
          const descriere = item.row.descriere?.replace('[AUTO_MANOPERA]', '').trim()
          if (confirmareStergere) {
            return (
              <div className="space-y-3.5">
                <AntetFisa titlu={item.kind === 'investitie' ? 'Ștergi investiția?' : 'Ștergi cheltuiala?'} context={`${formatLei(Number(item.row.suma_lei) || 0)} · ${shortDateRo(item.row.data)}`} />
                <CasetaFisa className="max-w-xl">{confirmareStergere}</CasetaFisa>
              </div>
            )
          }
          return (
            <div className="space-y-3.5">
              <AntetFisa
                titlu={titluRand(item)}
                stare={
                  auto ? (
                    <PastilaStare tone="info">Automat din Recoltări</PastilaStare>
                  ) : regulaRandului?.has(item.row.id) ? (
                    <PastilaStare tone="info">Recurentă</PastilaStare>
                  ) : null
                }
                context={capitalizeRo(weekdayDateRo(item.row.data))}
                actiuni={actiuniFisa ? <ActiuniFisa {...actiuniFisa} etichetaMeniu="Mai multe acțiuni pentru cheltuială" /> : null}
              />
              <GrilaDetalii
                elemente={[
                  { cheie: 'suma', eticheta: 'Sumă', valoare: formatLei(Number(item.row.suma_lei) || 0) },
                  { cheie: 'categorie', eticheta: 'Categorie', valoare: categorieRand(item) },
                  { cheie: 'data', eticheta: 'Data', valoare: shortDateRo(item.row.data) },
                  { cheie: 'furnizor', eticheta: 'Furnizor', valoare: item.row.furnizor?.trim() || '—' },
                  {
                    cheie: 'parcela',
                    eticheta: 'Parcelă',
                    valoare: item.row.parcela_id ? (parcelaNames.get(item.row.parcela_id) ?? 'Parcelă necunoscută') : '—',
                    ascuns: item.kind !== 'investitie' && !item.row.parcela_id,
                  },
                  { cheie: 'bon', eticheta: 'Bon', valoare: item.row.document_url ? 'Da' : '—' },
                  { cheie: 'descriere', eticheta: 'Detalii', valoare: descriere || '—', lat: 3 },
                ]}
              />
              {auto ? (
                <CasetaFisa titlu="Se schimbă doar din Recoltări" className="max-w-xl">
                  Suma urmează kilogramele notate și tarifele culegătorilor din ziua aceea.
                </CasetaFisa>
              ) : regulaRandului?.has(item.row.id) ? (
                <CasetaFisa titlu={`Din „${regulaRandului.get(item.row.id)}”`} className="max-w-xl">
                  O lună dintr-o cheltuială recurentă. „Editează” schimbă doar luna aceasta; o lună schimbată nu mai urmează regula.
                </CasetaFisa>
              ) : null}
            </div>
          )
        }}
      />
    </CorpDesktop>
  )
}
