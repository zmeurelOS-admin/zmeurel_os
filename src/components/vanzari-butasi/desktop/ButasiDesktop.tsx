'use client'

import type { ReactNode } from 'react'
import { Check, Pencil, Sprout, Trash2 } from 'lucide-react'

import {
  ActiuniFisa,
  AntetFisa,
  EmptyState,
  SectiuneFisa,
  StatusPill,
  SummaryList,
  SummaryRow,
  TabelDate,
  VedereListaDetaliu,
  kitText,
  type ColoanaTabel,
} from '@/components/kit'
import { formatLei, shortDateRo } from '@/lib/format-ro'
import { SURSA_COMANDA_BUTASI_LABELS, type VanzareButasi } from '@/lib/supabase/queries/vanzari-butasi'
import type { VedereDesktopFila } from '@/lib/ui/vedere-desktop'
import { esteDeLivrat, randuriTabelButasi, restComanda, soiuriComanda, stareComandaButasi, type RandTabelButasi, type StareButasi } from '@/lib/vanzari-butasi/tabel'
import { cn } from '@/lib/utils'

const TON_STARE: Record<StareButasi, 'info' | 'warning' | 'success' | 'danger'> = {
  Nouă: 'info',
  'În curs': 'warning',
  Livrată: 'success',
  Anulată: 'danger',
}

const zi = (value: string | null | undefined) => (value ? shortDateRo(value.slice(0, 10)) : '—')

export interface ButasiDesktopProps {
  comenzi: readonly VanzareButasi[]
  numeClient: (comanda: VanzareButasi) => string
  desktop: VedereDesktopFila
  onEditeaza: (comanda: VanzareButasi) => void
  onLivreaza: (comanda: VanzareButasi) => void
  onSterge: (comanda: VanzareButasi) => void
  /** Filele, căutarea și sursele, deasupra listei / tabelului. */
  sus?: ReactNode
}

/**
 * Material săditor pe desktop (promptul 36, §A5): lista comenzilor cu fișa comenzii în dreapta, sau Tabel cu CSV.
 * Modulul nu e refăcut pe telefon (foile lui vechi rămân acolo); fișa de desktop e nouă, cu kitul, peste aceleași date
 * și aceleași acțiuni: „Marchează livrată” deschide confirmarea existentă, „Editează” formularul existent.
 */
export function ButasiDesktop({ comenzi, numeClient, desktop, onEditeaza, onLivreaza, onSterge, sus }: ButasiDesktopProps) {
  const coloane: ColoanaTabel<RandTabelButasi>[] = [
    { id: 'client', titlu: 'Client', valoare: (rand) => rand.client },
    { id: 'data', titlu: 'Comandată', valoare: (rand) => rand.dataComanda, afisare: (rand) => zi(rand.dataComanda) },
    { id: 'livrare', titlu: 'Livrare', valoare: (rand) => rand.livrare, afisare: (rand) => zi(rand.livrare) },
    { id: 'soiuri', titlu: 'Soiuri', valoare: (rand) => rand.soiuri },
    { id: 'bucati', titlu: 'Bucăți', valoare: (rand) => rand.bucati, aliniere: 'dreapta', total: (randuri) => randuri.reduce((s, r) => s + r.bucati, 0).toLocaleString('ro-RO') },
    { id: 'total', titlu: 'Total', valoare: (rand) => rand.total, afisare: (rand) => formatLei(rand.total), aliniere: 'dreapta', total: (randuri) => formatLei(randuri.reduce((s, r) => s + r.total, 0)) },
    { id: 'rest', titlu: 'De încasat', valoare: (rand) => rand.rest, afisare: (rand) => formatLei(rand.rest), aliniere: 'dreapta', total: (randuri) => formatLei(randuri.reduce((s, r) => s + r.rest, 0)) },
    { id: 'stare', titlu: 'Stare', valoare: (rand) => rand.stare, afisare: (rand) => <StatusPill tone={TON_STARE[rand.stare]}>{rand.stare}</StatusPill> },
  ]

  const gol = <EmptyState icon={<Sprout />} title="Nicio comandă aici" description="Schimbă filtrul sau adaugă o comandă de material săditor." />

  if (desktop.vedere === 'tabel') {
    return (
      <TabelDate<RandTabelButasi>
        eticheta="Comenzile de material săditor"
        coloane={coloane}
        randuri={randuriTabelButasi(comenzi, numeClient)}
        cheie={(rand) => rand.id}
        onDeschide={(rand) => desktop.onDeschideDinTabel(rand.id)}
        numeExport="material-saditor"
        sus={sus}
        gol={gol}
      />
    )
  }

  return (
    <div className="space-y-3">
      {sus}
      {comenzi.length === 0 ? (
        gol
      ) : (
        <VedereListaDetaliu<VanzareButasi>
          etichetaLista="Comenzile de material săditor"
          elemente={comenzi}
          cheie={(comanda) => comanda.id}
          idAles={desktop.idAles}
          onAlege={desktop.onAlege}
          randeazaRand={(comanda) => {
            const stare = stareComandaButasi(comanda.status)
            return (
              <div className="space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <span className="min-w-0 flex-1 break-words font-bold text-fg">{numeClient(comanda)}</span>
                  <span className="shrink-0 font-bold text-fg">{formatLei(Number(comanda.total_lei || 0))}</span>
                </div>
                <span className={cn('block break-words text-fg-muted', kitText.helper)}>
                  {soiuriComanda(comanda).map((item) => `${item.soi} · ${item.cantitate} buc`).join(', ') || '—'}
                </span>
                <StatusPill tone={TON_STARE[stare]}>{stare}</StatusPill>
              </div>
            )
          }}
          randeazaFisa={(comanda) => {
            const stare = stareComandaButasi(comanda.status)
            const soiuri = soiuriComanda(comanda)
            const rest = restComanda(comanda)
            return (
              <div className="space-y-4">
                <AntetFisa
                  titlu={numeClient(comanda)}
                  stare={<StatusPill tone={TON_STARE[stare]}>{stare}</StatusPill>}
                  context={[`Comandată ${zi(comanda.data_comanda)}`, comanda.sursa_comanda ? SURSA_COMANDA_BUTASI_LABELS[comanda.sursa_comanda] : null].filter(Boolean).join(' · ')}
                  actiuni={
                    <ActiuniFisa
                      principala={esteDeLivrat(comanda) ? { cheie: 'livreaza', eticheta: 'Marchează livrată', icon: <Check aria-hidden />, onClick: () => onLivreaza(comanda) } : null}
                      rand={[{ cheie: 'editeaza', eticheta: 'Editează', icon: <Pencil aria-hidden />, onClick: () => onEditeaza(comanda) }]}
                      meniu={[{ cheie: 'sterge', eticheta: 'Șterge comanda', icon: <Trash2 aria-hidden />, pericol: true, onClick: () => onSterge(comanda) }]}
                      etichetaMeniu="Mai multe acțiuni pentru comandă"
                    />
                  }
                />
                <div className="grid gap-4 xl:grid-cols-2">
                  <SectiuneFisa titlu="Soiurile">
                    {soiuri.length > 0 ? (
                      <SummaryList>
                        {soiuri.map((item, index) => (
                          <SummaryRow
                            key={`${item.soi}-${index}`}
                            label={item.soi}
                            value={`${item.cantitate.toLocaleString('ro-RO')} buc`}
                            amount={item.pretUnitar !== null ? formatLei(item.pretUnitar * item.cantitate) : undefined}
                          />
                        ))}
                      </SummaryList>
                    ) : (
                      <p className={cn('text-fg-muted', kitText.secondary)}>Fără soiuri notate.</p>
                    )}
                  </SectiuneFisa>
                  <SectiuneFisa titlu="Livrarea și banii">
                    <SummaryList>
                      <SummaryRow label="Livrare" value={zi(comanda.data_livrare_estimata)} />
                      <SummaryRow label="Adresă" value={<span className="block whitespace-normal">{comanda.adresa_livrare?.trim() || '—'}</span>} />
                      <SummaryRow label="Total" value={formatLei(Number(comanda.total_lei || 0))} />
                      <SummaryRow label="Avans" value={Number(comanda.avans_suma || 0) > 0 ? `${formatLei(Number(comanda.avans_suma))}${comanda.avans_data ? ` · ${zi(comanda.avans_data)}` : ''}` : '—'} />
                      {comanda.status !== 'anulata' ? <SummaryRow label="De încasat" value={formatLei(rest)} /> : null}
                    </SummaryList>
                    {comanda.observatii?.trim() ? <p className={cn('whitespace-pre-line break-words text-fg', kitText.base)}>{comanda.observatii.trim()}</p> : null}
                  </SectiuneFisa>
                </div>
              </div>
            )
          }}
        />
      )}
    </div>
  )
}
