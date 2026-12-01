'use client'

import type { ReactNode } from 'react'
import { Ban, Check, Copy, MessageCircle, Pencil, Sprout, Trash2 } from 'lucide-react'

import {
  ActiuniFisa,
  AntetFisa,
  CasetaFisa,
  CorpDesktop,
  EmptyState,
  GrilaDetalii,
  IstoricMic,
  PastilaStare,
  RandLista,
  TabelDate,
  TabelMic,
  TitluCaseta,
  TitluLista,
  VedereListaDetaliu,
  dText,
  type ActiuneFisa,
  type ColoanaTabel,
  type PasIstoric,
} from '@/components/kit'
import { formatLei, phoneDigits, shortDateRo } from '@/lib/format-ro'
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

/** Linkul WhatsApp pentru un telefon românesc (07xx → 407xx). `null` fără telefon. */
export function linkWhatsApp(telefon: string | null | undefined): string | null {
  const cifre = phoneDigits(telefon ?? '')
  if (cifre.length < 9) return null
  const international = cifre.startsWith('40') ? cifre : cifre.startsWith('0') ? `4${cifre}` : `40${cifre}`
  return `https://wa.me/${international}`
}

export interface ButasiDesktopProps {
  comenzi: readonly VanzareButasi[]
  numeClient: (comanda: VanzareButasi) => string
  telefonClient?: (comanda: VanzareButasi) => string | null
  desktop: VedereDesktopFila
  onEditeaza: (comanda: VanzareButasi) => void
  onLivreaza: (comanda: VanzareButasi) => void
  onSterge: (comanda: VanzareButasi) => void
  onAnuleaza?: (comanda: VanzareButasi) => void
  onCopiazaAdresa?: (comanda: VanzareButasi) => void
  /** „Încasează” în capul fișei (promptul 37, §5), cât restul > 0. Lipsă = fără buton (operator). */
  onIncaseaza?: (comanda: VanzareButasi) => void
  /** Istoricul încasărilor unei comenzi (cu migrarea §5). */
  incasari?: (comanda: VanzareButasi) => ReadonlyArray<{ data: string; suma: number }>
  /** Bara de unelte (filele, căutarea, sortarea, sursele, vederea). */
  unelte?: ReactNode
  /** Titlul mic de deasupra listei („4 comenzi · sezonul 2026–2027”). */
  titluLista?: string
  /** Nicio comandă deloc (nu doar după filtre). */
  faraComenzi?: boolean
}

/**
 * Material săditor pe desktop (promptul 36, §A5; compact din 37, §2, ca în prototip): lista comenzilor cu fișa în
 * dreapta, pe toată înălțimea ferestrei, sau Tabel cu CSV. Fișa: capul cu acțiunile pe o linie, grila detaliilor,
 * soiurile și istoricul. Pagina de telefon nu e refăcută (foile ei vechi rămân acolo).
 */
export function ButasiDesktop({
  comenzi,
  numeClient,
  telefonClient,
  desktop,
  onEditeaza,
  onLivreaza,
  onSterge,
  onAnuleaza,
  onCopiazaAdresa,
  onIncaseaza,
  incasari,
  unelte,
  titluLista,
  faraComenzi = false,
}: ButasiDesktopProps) {
  const coloane: ColoanaTabel<RandTabelButasi>[] = [
    { id: 'client', titlu: 'Client', valoare: (rand) => rand.client },
    { id: 'data', titlu: 'Comandată', valoare: (rand) => rand.dataComanda, afisare: (rand) => zi(rand.dataComanda) },
    { id: 'livrare', titlu: 'Livrare', valoare: (rand) => rand.livrare, afisare: (rand) => zi(rand.livrare) },
    { id: 'soiuri', titlu: 'Soiuri', valoare: (rand) => rand.soiuri },
    { id: 'bucati', titlu: 'Bucăți', valoare: (rand) => rand.bucati, aliniere: 'dreapta', total: (randuri) => randuri.reduce((s, r) => s + r.bucati, 0).toLocaleString('ro-RO') },
    { id: 'total', titlu: 'Total', valoare: (rand) => rand.total, afisare: (rand) => formatLei(rand.total), aliniere: 'dreapta', total: (randuri) => formatLei(randuri.reduce((s, r) => s + r.total, 0)) },
    { id: 'rest', titlu: 'De încasat', valoare: (rand) => rand.rest, afisare: (rand) => formatLei(rand.rest), aliniere: 'dreapta', total: (randuri) => formatLei(randuri.reduce((s, r) => s + r.rest, 0)) },
    { id: 'stare', titlu: 'Stare', valoare: (rand) => rand.stare, afisare: (rand) => <PastilaStare tone={TON_STARE[rand.stare]}>{rand.stare}</PastilaStare> },
  ]

  const gol = (
    <EmptyState
      icon={<Sprout />}
      title={faraComenzi ? 'Nicio comandă adăugată' : 'Nicio comandă aici'}
      description={faraComenzi ? 'Adaugă prima comandă de material săditor.' : 'Schimbă filtrul sau caută altceva.'}
    />
  )

  if (desktop.vedere === 'tabel') {
    return (
      <CorpDesktop unelte={unelte}>
        <TabelDate<RandTabelButasi>
          eticheta="Comenzile de material săditor"
          coloane={coloane}
          randuri={randuriTabelButasi(comenzi, numeClient)}
          cheie={(rand) => rand.id}
          onDeschide={(rand) => desktop.onDeschideDinTabel(rand.id)}
          numeExport="material-saditor"
          gol={gol}
        />
      </CorpDesktop>
    )
  }

  return (
    <CorpDesktop unelte={unelte}>
      {comenzi.length === 0 ? (
        <div className="p-6">{gol}</div>
      ) : (
        <VedereListaDetaliu<VanzareButasi>
          etichetaLista="Comenzile de material săditor"
          elemente={comenzi}
          cheie={(comanda) => comanda.id}
          idAles={desktop.idAles}
          onAlege={desktop.onAlege}
          capLista={titluLista ? <TitluLista>{titluLista}</TitluLista> : null}
          randeazaRand={(comanda) => {
            const stare = stareComandaButasi(comanda.status)
            const soiuri = soiuriComanda(comanda)
            return (
              <RandLista
                nume={numeClient(comanda)}
                valoare={formatLei(Number(comanda.total_lei || 0))}
                detalii={[soiuri.map((item) => `${item.soi} · ${item.cantitate.toLocaleString('ro-RO')} buc`).join(', ') || '—', zi(comanda.data_livrare_estimata)].join(' · ')}
                stare={<PastilaStare tone={TON_STARE[stare]}>{stare}</PastilaStare>}
              />
            )
          }}
          randeazaFisa={(comanda) => (
            <FisaButasi
              comanda={comanda}
              nume={numeClient(comanda)}
              telefon={telefonClient?.(comanda) ?? null}
              onEditeaza={onEditeaza}
              onLivreaza={onLivreaza}
              onSterge={onSterge}
              onAnuleaza={onAnuleaza}
              onCopiazaAdresa={onCopiazaAdresa}
              onIncaseaza={onIncaseaza}
              incasari={incasari?.(comanda) ?? []}
            />
          )}
        />
      )}
    </CorpDesktop>
  )
}

function FisaButasi({
  comanda,
  nume,
  telefon,
  onEditeaza,
  onLivreaza,
  onSterge,
  onAnuleaza,
  onCopiazaAdresa,
  onIncaseaza,
  incasari,
}: {
  comanda: VanzareButasi
  nume: string
  telefon: string | null
  onEditeaza: (comanda: VanzareButasi) => void
  onLivreaza: (comanda: VanzareButasi) => void
  onSterge: (comanda: VanzareButasi) => void
  onAnuleaza?: (comanda: VanzareButasi) => void
  onCopiazaAdresa?: (comanda: VanzareButasi) => void
  onIncaseaza?: (comanda: VanzareButasi) => void
  incasari: ReadonlyArray<{ data: string; suma: number }>
}) {
  const stare = stareComandaButasi(comanda.status)
  const soiuri = soiuriComanda(comanda)
  const total = Number(comanda.total_lei || 0)
  const avans = Number(comanda.avans_suma || 0)
  const rest = comanda.status === 'anulata' ? 0 : restComanda(comanda)
  const bucati = soiuri.reduce((suma, item) => suma + item.cantitate, 0)
  const sursa = comanda.sursa_comanda ? SURSA_COMANDA_BUTASI_LABELS[comanda.sursa_comanda] : null
  const whatsapp = linkWhatsApp(telefon)
  const adresa = comanda.adresa_livrare?.trim() || null

  const rand: ActiuneFisa[] = []
  if (onIncaseaza && rest > 0) rand.push({ cheie: 'incaseaza', eticheta: 'Încasează', icon: <IconLei />, onClick: () => onIncaseaza(comanda) })
  rand.push({ cheie: 'editeaza', eticheta: 'Editează', icon: <Pencil aria-hidden />, onClick: () => onEditeaza(comanda) })
  if (whatsapp) rand.push({ cheie: 'whatsapp', eticheta: 'WhatsApp', icon: <MessageCircle aria-hidden />, href: whatsapp, extern: true })

  const meniu: ActiuneFisa[] = []
  if (adresa && onCopiazaAdresa) meniu.push({ cheie: 'adresa', eticheta: 'Copiază adresa', icon: <Copy aria-hidden />, onClick: () => onCopiazaAdresa(comanda) })
  if (esteDeLivrat(comanda) && onAnuleaza) meniu.push({ cheie: 'anuleaza', eticheta: 'Anulează comanda', icon: <Ban aria-hidden />, pericol: true, onClick: () => onAnuleaza(comanda) })
  meniu.push({ cheie: 'sterge', eticheta: 'Șterge comanda', icon: <Trash2 aria-hidden />, pericol: true, onClick: () => onSterge(comanda) })

  const pasi: PasIstoric[] = [{ cheie: 'comanda', cand: zi(comanda.data_comanda), ce: `Comandă primită${sursa ? ` (${sursa})` : ''}` }]
  if (incasari.length > 0) {
    incasari.forEach((plata, index) => pasi.push({ cheie: `plata-${index}`, cand: zi(plata.data), ce: `Încasat ${formatLei(plata.suma)}` }))
  } else if (avans > 0) {
    pasi.push({ cheie: 'avans', cand: zi(comanda.avans_data), ce: `Încasat ${formatLei(avans)}` })
  }
  if (comanda.status === 'livrata') pasi.push({ cheie: 'livrata', cand: zi(comanda.data_livrare_estimata), ce: 'Livrată' })
  else if (comanda.status === 'anulata') pasi.push({ cheie: 'anulata', cand: '', ce: 'Anulată' })
  else if (comanda.data_livrare_estimata) pasi.push({ cheie: 'programata', cand: zi(comanda.data_livrare_estimata), ce: 'Livrare programată', viitor: true })

  return (
    <div className="space-y-3.5">
      <AntetFisa
        titlu={nume}
        stare={<PastilaStare tone={TON_STARE[stare]}>{stare}</PastilaStare>}
        context={[`comandată ${zi(comanda.data_comanda)}`, sursa].filter(Boolean).join(' · ')}
        actiuni={
          <ActiuniFisa
            principala={esteDeLivrat(comanda) ? { cheie: 'livreaza', eticheta: 'Marchează livrată', icon: <Check aria-hidden />, onClick: () => onLivreaza(comanda) } : null}
            rand={rand}
            meniu={meniu}
            etichetaMeniu="Mai multe acțiuni pentru comandă"
          />
        }
      />
      <GrilaDetalii
        elemente={[
          { cheie: 'livrare', eticheta: 'Livrare', valoare: zi(comanda.data_livrare_estimata) },
          { cheie: 'telefon', eticheta: 'Telefon', valoare: telefon || '—' },
          { cheie: 'butasi', eticheta: 'Butași', valoare: `${bucati.toLocaleString('ro-RO')} buc` },
          { cheie: 'adresa', eticheta: 'Adresă', valoare: adresa ?? '—', lat: 2 },
          { cheie: 'total', eticheta: 'Total', valoare: formatLei(total) },
          { cheie: 'avans', eticheta: 'Avans / încasat', valoare: avans > 0 ? formatLei(avans) : '—' },
          {
            cheie: 'rest',
            eticheta: 'De încasat',
            valoare: comanda.status === 'anulata' ? '—' : rest > 0 ? formatLei(rest) : 'Încasat ✓',
            ton: rest > 0 ? 'avertizare' : comanda.status === 'anulata' ? undefined : 'succes',
          },
          { cheie: 'sursa', eticheta: 'Sursa', valoare: sursa ?? '—' },
        ]}
      />
      <div className="grid gap-3.5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <CasetaFisa titlu="Soiurile" padding={false}>
          <TabelMic
            eticheta="Soiurile comenzii"
            randuri={soiuri}
            cheie={(item, index) => `${item.soi}-${index}`}
            gol="Fără soiuri notate."
            coloane={[
              { id: 'soi', titlu: 'Soi', afisare: (item) => item.soi },
              { id: 'buc', titlu: 'Bucăți', dreapta: true, afisare: (item) => item.cantitate.toLocaleString('ro-RO'), total: bucati.toLocaleString('ro-RO') },
              { id: 'pret', titlu: 'Preț / buc', dreapta: true, afisare: (item) => (item.pretUnitar !== null ? formatLei(item.pretUnitar) : '—'), total: '' },
              { id: 'total', titlu: 'Total', dreapta: true, afisare: (item) => (item.pretUnitar !== null ? formatLei(item.pretUnitar * item.cantitate) : '—'), total: formatLei(total) },
            ]}
          />
        </CasetaFisa>
        <CasetaFisa titlu="Istoric" padding={false}>
          <IstoricMic pasi={pasi} />
          <TitluCaseta separat>Notă</TitluCaseta>
          <p className={cn('whitespace-pre-line break-words px-3 py-2 text-fg-muted', dText.secundar)}>{comanda.observatii?.trim() || '—'}</p>
        </CasetaFisa>
      </div>
    </div>
  )
}

/** Iconița „lei” (bancnotă cu L), ca în prototip. */
function IconLei() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <path d="M10 9v6h4" />
    </svg>
  )
}
