'use client'

import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { ClipboardList, Flag, Truck } from 'lucide-react'

import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import {
  BaraUnelte,
  Button,
  CautareLista,
  CorpDesktop,
  EmptyState,
  FileDesktop,
  PastilaStare,
  RandLista,
  TabelDate,
  TitluLista,
  VedereListaDetaliu,
  type ColoanaTabel,
} from '@/components/kit'
import { comandaDayLabel, comandaPlata, comandaStatus } from '@/lib/comenzi/display'
import { mesajEroareComanda, parseStocInsuficient } from '@/lib/comenzi/day-view'
import { eligibilePentruLivrare, filtreazaComenzi, FILTRE_COMENZI_DESKTOP, inFiltru, numarPeFiltre, type FiltruComenziDesktop } from '@/lib/comenzi/tabel'
import { formatKg, formatLei, formatLeiKg, phoneDigits, round2, searchKey } from '@/lib/format-ro'
import type { Comanda } from '@/lib/supabase/queries/comenzi'
import { toast } from '@/lib/ui/toast'
import type { VedereModul } from '@/lib/ui/useIdDinUrl'

import { ComandaFisa } from './ComandaFisa'
import { useComandaActions } from './useComandaActions'

export interface ComenziDesktopProps {
  comenzi: readonly Comanda[]
  numeClient: (comanda: Comanda) => string
  telefonClient: (comanda: Comanda) => string | null
  todayIso: string
  canWrite: boolean
  canDelete: boolean
  hasPrioritara: boolean
  onEdit: (comanda: Comanda) => void
  vedere: VedereModul
  idAles: string | null
  onAlege: (id: string, optiuni: { push: boolean }) => void
  /** Clic pe un rând din tabel: trece în Listă, cu comanda aleasă. */
  onDeschideDinTabel: (id: string) => void
  filtruInitial?: FiltruComenziDesktop
  /** Comutatorul Listă / Tabel, la capătul barei de unelte (promptul 37, §2). */
  comutatorVedere?: ReactNode
}

function cauta(comenzi: readonly Comanda[], text: string, numeClient: (comanda: Comanda) => string): Comanda[] {
  const cheie = searchKey(text)
  if (!cheie) return [...comenzi]
  const cifre = phoneDigits(text).replace(/^0+/, '')
  return comenzi.filter(
    (comanda) =>
      searchKey(numeClient(comanda)).includes(cheie) ||
      searchKey(comanda.locatie_livrare ?? '').includes(cheie) ||
      (cifre.length >= 3 && phoneDigits(comanda.telefon).includes(cifre)),
  )
}

/**
 * Comenzile pe desktop (promptul 35, §5): listă + fișă (filtrele Toate · Azi · Mâine · Săptămâna · De pregătit ·
 * În livrare · Neîncasate) sau tabelul cu totaluri, selecție și „Pune în livrare” în bloc. Se vede de la 1024 px.
 */
export function ComenziDesktop({
  comenzi,
  numeClient,
  telefonClient,
  todayIso,
  canWrite,
  canDelete,
  hasPrioritara,
  onEdit,
  vedere,
  idAles,
  onAlege,
  onDeschideDinTabel,
  filtruInitial = 'azi',
  comutatorVedere,
}: ComenziDesktopProps) {
  const { areAI } = useDashboardAuth()
  const actions = useComandaActions()
  const [filtru, setFiltru] = useState<FiltruComenziDesktop>(filtruInitial)
  const [text, setText] = useState('')
  const [inBloc, setInBloc] = useState(false)

  // O comandă deschisă din altă parte (căutarea globală, un link) care nu e în filtrul curent: trecem pe „Toate”.
  const [ajustatPentru, setAjustatPentru] = useState<string | null>(null)
  if (idAles && idAles !== ajustatPentru) {
    const dinAdresa = comenzi.find((comanda) => comanda.id === idAles)
    if (dinAdresa) {
      setAjustatPentru(idAles)
      if (!inFiltru(dinAdresa, filtru, todayIso)) {
        setFiltru('toate')
        setText('')
      }
    }
  }

  const numere = useMemo(() => numarPeFiltre(comenzi, todayIso), [comenzi, todayIso])
  const lista = useMemo(() => cauta(filtreazaComenzi(comenzi, filtru, todayIso), text, numeClient), [comenzi, filtru, numeClient, text, todayIso])
  const eligibile = useMemo(() => new Set(eligibilePentruLivrare(comenzi, todayIso).map((comanda) => comanda.id)), [comenzi, todayIso])

  const unelte = (
    <BaraUnelte
      file={
        <FileDesktop<FiltruComenziDesktop>
          aria-label="Ce comenzi arăt"
          value={filtru}
          onValueChange={setFiltru}
          options={FILTRE_COMENZI_DESKTOP.map((item) => ({
            value: item.value,
            label: item.label,
            count: numere[item.value],
          }))}
        />
      }
      cautare={
        <CautareLista aria-label="Caută în comenzi după client, telefon sau adresă" placeholder="Client, telefon, adresă" value={text} onChange={setText} />
      }
      vedere={comutatorVedere}
    />
  )

  /** „Pune în livrare” în bloc: aceeași acțiune ca în fișă, comandă cu comandă; la prima fără stoc se oprește. */
  const puneInLivrare = async (selectate: Comanda[], goleste: () => void) => {
    const deMutat = selectate.filter((comanda) => eligibile.has(comanda.id))
    if (deMutat.length === 0 || inBloc) return
    setInBloc(true)
    let puse = 0
    try {
      for (const comanda of deMutat) {
        try {
          await actions.update(comanda.id, { status: 'in_livrare' })
          puse += 1
        } catch (cauza) {
          const stoc = parseStocInsuficient(cauza)
          const motiv = stoc ? `lipsesc ${formatKg(Math.max(0, round2(stoc.necesarKg - stoc.disponibilKg)))}` : (mesajEroareComanda(cauza) ?? 'nu s-a putut')
          toast.error(`${puse} ${puse === 1 ? 'pusă' : 'puse'} în livrare · ${numeClient(comanda)} n-a intrat: ${motiv}`)
          return
        }
      }
      toast.success(`${puse} ${puse === 1 ? 'comandă pusă' : 'comenzi puse'} în livrare`)
      goleste()
    } finally {
      setInBloc(false)
    }
  }

  const coloane: ColoanaTabel<Comanda>[] = [
    {
      id: 'client',
      titlu: 'Client',
      valoare: (comanda) => numeClient(comanda),
    },
    {
      id: 'telefon',
      titlu: 'Telefon',
      valoare: (comanda) => comanda.telefon?.trim() || telefonClient(comanda) || null,
      faraSortare: true,
    },
    {
      id: 'livrare',
      titlu: 'Livrare',
      valoare: (comanda) => comanda.data_livrare?.slice(0, 10) ?? null,
      afisare: (comanda) => (comanda.data_livrare ? comandaDayLabel(comanda, todayIso) : 'Fără dată'),
    },
    {
      id: 'adresa',
      titlu: 'Adresă',
      valoare: (comanda) => comanda.locatie_livrare?.trim() || null,
    },
    {
      id: 'kg',
      titlu: 'kg',
      valoare: (comanda) => Number(comanda.cantitate_kg) || 0,
      aliniere: 'dreapta',
      total: (randuri) => formatKg(randuri.reduce((sum, comanda) => sum + (Number(comanda.cantitate_kg) || 0), 0)),
    },
    {
      id: 'pret',
      titlu: 'lei/kg',
      valoare: (comanda) => Number(comanda.pret_per_kg) || 0,
      afisare: (comanda) => formatLeiKg(comanda.pret_per_kg),
      aliniere: 'dreapta',
    },
    {
      id: 'total',
      titlu: 'Total',
      valoare: (comanda) => Number(comanda.total) || 0,
      afisare: (comanda) => formatLei(comanda.total),
      aliniere: 'dreapta',
      total: (randuri) => formatLei(randuri.reduce((sum, comanda) => sum + (Number(comanda.total) || 0), 0)),
    },
    {
      id: 'plata',
      titlu: 'Plată',
      valoare: (comanda) => comandaPlata(comanda)?.label ?? null,
    },
    {
      id: 'stare',
      titlu: 'Stare',
      valoare: (comanda) => comandaStatus(comanda, todayIso).label,
      afisare: (comanda) => {
        const stare = comandaStatus(comanda, todayIso)
        return <PastilaStare tone={stare.tone}>{stare.label}</PastilaStare>
      },
    },
  ]

  const gol = (
    <EmptyState
      icon={<ClipboardList />}
      title={comenzi.length === 0 ? 'Nicio comandă încă' : 'Nicio comandă aici'}
      description={comenzi.length > 0 ? 'Schimbă filtrul sau căutarea.' : areAI ? 'Notează comanda când sună clientul sau lipește mesajul lui la „Din mesaj”.' : 'Notează comanda când sună clientul.'}
    />
  )

  if (vedere === 'tabel') {
    return (
      <CorpDesktop unelte={unelte}>
        <TabelDate<Comanda>
          eticheta="Comenzile"
          coloane={coloane}
          randuri={lista}
          cheie={(comanda) => comanda.id}
          onDeschide={(comanda) => onDeschideDinTabel(comanda.id)}
          selectie={canWrite}
          actiuniBloc={(selectate, goleste) => {
            const pot = selectate.filter((comanda) => eligibile.has(comanda.id)).length
            return (
              <Button type="button" variant="primary" size="d" disabled={pot === 0} loading={inBloc} onClick={() => void puneInLivrare(selectate, goleste)}>
                <Truck aria-hidden />
                {pot === 0 ? 'Niciuna nu poate intra în livrare' : `Pune ${pot} în livrare`}
              </Button>
            )
          }}
          numeExport="comenzi"
          aziIso={todayIso}
          gol={gol}
        />
      </CorpDesktop>
    )
  }

  return (
    <CorpDesktop unelte={unelte}>
      <VedereListaDetaliu<Comanda>
        etichetaLista="Comenzile"
        elemente={lista}
        cheie={(comanda) => comanda.id}
        idAles={idAles}
        onAlege={onAlege}
        capLista={
          <TitluLista>
            {lista.length} {lista.length === 1 ? 'comandă' : 'comenzi'}
          </TitluLista>
        }
        gol={gol}
        fisaGoala={<EmptyState icon={<ClipboardList />} title="Alege o comandă" description="Fișa ei apare aici." />}
        randeazaRand={(comanda) => {
          const stare = comandaStatus(comanda, todayIso)
          return (
            <RandLista
              semn={comanda.prioritara ? <Flag className="size-3.5 shrink-0 text-warning-text" aria-label="Prioritară" /> : null}
              nume={numeClient(comanda)}
              valoare={formatKg(comanda.cantitate_kg)}
              detalii={[comanda.data_livrare ? comandaDayLabel(comanda, todayIso) : 'Fără dată', comanda.locatie_livrare?.trim()].filter(Boolean).join(' · ')}
              stare={<PastilaStare tone={stare.tone}>{stare.label}</PastilaStare>}
            />
          )
        }}
        randeazaFisa={(comanda) => (
          <ComandaFisa
            key={comanda.id}
            comanda={comanda}
            comenzi={comenzi}
            clientName={numeClient(comanda)}
            numeClient={numeClient}
            clientTelefon={telefonClient(comanda)}
            todayIso={todayIso}
            canWrite={canWrite}
            canDelete={canDelete}
            hasPrioritara={hasPrioritara}
            onEdit={onEdit}
            onAlege={(id) => onAlege(id, { push: true })}
          />
        )}
      />
    </CorpDesktop>
  )
}
