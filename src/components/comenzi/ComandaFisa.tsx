'use client'

import Link from '@/components/app/LinkLaCerere'
import { Flag } from 'lucide-react'

import {
  ActiuniFisa,
  AntetFisa,
  CasetaFisa,
  GrilaDetalii,
  IstoricMic,
  Notice,
  PastilaStare,
  TabelMic,
  TitluCaseta,
  dText,
} from '@/components/kit'
import { comandaDayLabel, comandaDinMagazin, comandaKindLabel, comandaNota, comandaPlata, comandaRestDeIncasat, comandaStatus } from '@/lib/comenzi/display'
import { clientPeScurt, istoricComanda, livrariAzi } from '@/lib/comenzi/tabel'
import { cuAn, formatKg, formatLei, formatLeiKg, shortDateRo } from '@/lib/format-ro'
import type { Comanda } from '@/lib/supabase/queries/comenzi'
import { cn } from '@/lib/utils'

import { useComandaFisa, VIEW_TITLE } from './useComandaFisa'

export interface ComandaFisaProps {
  comanda: Comanda
  /** Toate comenzile (clientul pe scurt, livrările de azi). */
  comenzi: readonly Comanda[]
  clientName: string
  numeClient: (comanda: Comanda) => string
  clientTelefon?: string | null
  todayIso: string
  canWrite: boolean
  canDelete: boolean
  hasPrioritara: boolean
  onEdit: (comanda: Comanda) => void
  /** Clic pe o livrare de azi: o deschide în fișă. */
  onAlege?: (id: string) => void
}

const legatura = cn('font-medium text-primary hover:underline', dText.secundar)

/**
 * Fișa comenzii în dreapta, pe desktop (promptul 35, §5; 36, §A1; compactă din 37, §2, ca în prototip): capul cu
 * acțiunile pe o linie (aceleași acțiuni ca foaia de pe telefon, din `useComandaFisa`), grila detaliilor pe 3
 * coloane, apoi „Livrările de azi, în ordine” și clientul pe scurt, cu istoricul și nota.
 */
export function ComandaFisa({ comanda, comenzi, clientName, numeClient, clientTelefon, todayIso, canWrite, canDelete, hasPrioritara, onEdit, onAlege }: ComandaFisaProps) {
  const fisa = useComandaFisa({
    activ: true,
    inPanou: true,
    onClose: () => undefined,
    comanda,
    clientName,
    clientTelefon,
    todayIso,
    canWrite,
    canDelete,
    hasPrioritara,
    onEdit,
  })
  if (!fisa) return null

  const stare = comandaStatus(comanda, todayIso)
  const plata = comandaPlata(comanda)
  const rest = comandaRestDeIncasat(comanda)
  const telefon = comanda.telefon?.trim() || clientTelefon?.trim() || null
  const fel = comandaKindLabel(comanda)
  const zeroPret = !(Number(comanda.pret_per_kg) > 0)
  const nota = comandaNota(comanda)
  const livrare = comanda.data_livrare ? comandaDayLabel(comanda, todayIso) : 'Fără dată'
  const context = [comanda.data_comanda ? `notată ${cuAn(shortDateRo(comanda.data_comanda.slice(0, 10)), comanda.data_comanda, todayIso)}` : null, comandaDinMagazin(comanda) ? 'din magazin' : null, fel]
    .filter(Boolean)
    .join(' · ')

  const stari = (
    <>
      <PastilaStare tone={stare.tone}>{stare.label}</PastilaStare>
      {comanda.prioritara ? (
        <PastilaStare tone="warning" icon={<Flag aria-hidden />}>
          Prioritară
        </PastilaStare>
      ) : null}
    </>
  )

  if (fisa.view !== 'detalii') {
    return (
      <div className="space-y-3.5">
        <AntetFisa titlu={clientName} stare={stari} context={`${formatKg(comanda.cantitate_kg)} · ${comanda.locatie_livrare?.trim() || 'Fără adresă'}`} />
        <CasetaFisa titlu={VIEW_TITLE[fisa.view]} className="max-w-xl">
          {fisa.content}
        </CasetaFisa>
      </div>
    )
  }

  const client = clientPeScurt(comenzi, comanda, todayIso)
  const traseu = livrariAzi(comenzi)

  return (
    <div className="space-y-3.5">
      <AntetFisa
        titlu={clientName}
        stare={stari}
        context={context}
        actiuni={canWrite ? <ActiuniFisa {...fisa.actiuniDesktop} etichetaMeniu="Mai multe acțiuni pentru comandă" /> : null}
      />
      {fisa.error ? (
        <Notice tone="danger" title="Nu s-a putut face">
          {fisa.error}
        </Notice>
      ) : null}
      <GrilaDetalii
        elemente={[
          { cheie: 'kg', eticheta: 'Cantitate', valoare: formatKg(comanda.cantitate_kg) },
          { cheie: 'pret', eticheta: 'Preț', valoare: zeroPret ? '—' : formatLeiKg(comanda.pret_per_kg) },
          { cheie: 'total', eticheta: 'Total', valoare: zeroPret ? '—' : formatLei(comanda.total) },
          { cheie: 'livrare', eticheta: 'Livrare', valoare: livrare },
          { cheie: 'telefon', eticheta: 'Telefon', valoare: telefon ?? '—' },
          {
            cheie: 'rest',
            eticheta: 'De încasat',
            valoare: comanda.status === 'livrata' ? (rest > 0 ? formatLei(rest) : 'Încasat ✓') : zeroPret ? '—' : `${formatLei(comanda.total)} la livrare`,
            ton: comanda.status === 'livrata' ? (rest > 0 ? 'avertizare' : 'succes') : undefined,
          },
          { cheie: 'adresa', eticheta: 'Adresă', valoare: comanda.locatie_livrare?.trim() || 'Fără adresă', lat: 2 },
          { cheie: 'plata', eticheta: 'Plată', valoare: plata ? plata.label : comanda.status === 'livrata' ? '—' : 'La livrare' },
        ]}
      />
      <div className="grid gap-3.5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <CasetaFisa titlu="Livrările de azi, în ordine" dreapta={<Link href="/livrari" className={legatura}>Livrări azi</Link>} padding={false}>
          <TabelMic
            eticheta="Livrările de azi"
            faraCap
            randuri={traseu}
            cheie={(item) => item.id}
            gol="Nicio comandă în livrare azi."
            onDeschide={onAlege ? (item) => onAlege(item.id) : undefined}
            coloane={[
              { id: 'nr', titlu: 'Nr.', afisare: (item) => <span className="text-fg-subtle">{traseu.indexOf(item) + 1}</span>, className: 'w-8' },
              {
                id: 'client',
                titlu: 'Client',
                afisare: (item) => (
                  <>
                    <span className={cn('font-medium', item.id === comanda.id && 'text-primary')}>{numeClient(item)}</span>
                    <br />
                    <span className={cn('text-fg-subtle', dText.secundar)}>{item.locatie_livrare?.trim() || 'Fără adresă'}</span>
                  </>
                ),
              },
              { id: 'kg', titlu: 'kg', dreapta: true, afisare: (item) => formatKg(item.cantitate_kg) },
            ]}
          />
        </CasetaFisa>
        <CasetaFisa
          titlu="Clientul"
          dreapta={comanda.client_id ? <Link href={`/clienti?id=${comanda.client_id}`} className={legatura}>Fișa clientului</Link> : null}
          padding={false}
        >
          <IstoricMic
            pasi={[
              ...(client
                ? [
                    { cheie: 'an', cand: todayIso.slice(0, 4), ce: `${client.comenziAn} ${client.comenziAn === 1 ? 'comandă' : 'comenzi'} · ${formatKg(client.kgAn)}` },
                    ...(client.ultima
                      ? [{ cheie: 'ultima', cand: 'Ultima', ce: `${client.ultima.data_livrare ? cuAn(shortDateRo(client.ultima.data_livrare), client.ultima.data_livrare, todayIso) : '—'} · ${formatKg(client.ultima.cantitate_kg)}` }]
                      : []),
                    ...(client.deIncasat > 0 ? [{ cheie: 'datorie', cand: 'De încasat', ce: <span className="font-semibold text-warning-text">{formatLei(client.deIncasat)}</span> }] : []),
                  ]
                : [{ cheie: 'fara', cand: '—', ce: 'Client fără fișă (doar nume și telefon pe comandă)' }]),
              ...istoricComanda(comanda).map((pas) => ({ cheie: pas.eticheta, cand: cuAn(shortDateRo(pas.ziua), pas.ziua, todayIso), ce: pas.eticheta })),
            ]}
          />
          <TitluCaseta separat>Notă</TitluCaseta>
          <p className={cn('whitespace-pre-line break-words px-3 py-2 text-fg-muted', dText.secundar)}>{nota || '—'}</p>
        </CasetaFisa>
      </div>
    </div>
  )
}
