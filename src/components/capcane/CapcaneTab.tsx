'use client'

import { Bug } from 'lucide-react'
import { useRouter } from 'next/navigation'

import { EmptyState, ListRow, Notice, PastilaStare, RandLista, StatusPill, TabelDate, TitluLista, VedereListaDetaliu, kitTextAdaptiv as kitText, type ColoanaTabel } from '@/components/kit'
import { GrupCapcaneClient } from '@/app/(dashboard)/tratamente/capcane/[grupId]/GrupCapcaneClient'
import {
  capcaneDeVerificat,capcaneUitate,
  capturiText,
  dataVerificareUrmatoare,
  inceputSaptamana,
  textAtractant,
  titluGrup,
  titluVerificare,
  verificareScadenta,
  type GrupCapcane,
  type StareGrup,
} from '@/lib/capcane'
import { cuAn } from '@/lib/format-ro'
import { randuriTabelCapcane, type RandTabelCapcane } from '@/lib/capcane/tabel'
import { adaugaZile, zileIntre } from '@/lib/notifications/zilnice/common'
import { ZiCuDataRo, ziCuDataRo } from '@/lib/tratamente/zile'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'
import type { VedereDesktopFila } from '@/lib/ui/vedere-desktop'
import { cn } from '@/lib/utils'

import { CapcaneUitate } from './CapcaneUitate'
import { IconitaTip } from './IconitaTip'

/** „săptămâna aceasta”, „săptămâna trecută”, „săpt. din 1.06”. */
function eticheta(ziua: string, azi: string): string {
  const start = inceputSaptamana(ziua)
  const curenta = inceputSaptamana(azi)
  if (start === curenta) return 'săptămâna aceasta'
  if (start === adaugaZile(curenta, -7)) return 'săptămâna trecută'
  return cuAn(`săpt. din ${Number(start.slice(8, 10))}.${start.slice(5, 7)}`, start, azi, '.')
}

export function detaliuGrup(grup: GrupCapcane, stare: StareGrup | undefined, azi: string): string {
  // Rămasă neverificată: „din <ziua>”, nu „azi” (promptul 56).
  const scadenta = dataVerificareUrmatoare(grup)
  // La cele uitate (30+ zile) rândul „Mai sunt montate?” spune deja de când; aici ar ieși din casetă.
  const deVerificat = verificareScadenta(grup, azi) && capcaneUitate([grup], azi).length === 0
    ? ` · de verificat ${scadenta < azi ? `din ${cuAn(`${Number(scadenta.slice(8, 10))}.${scadenta.slice(5, 7)}`, scadenta, azi, '.')}` : 'azi'}`
    : ''
  if (!stare?.ultimaVerificare) return `Montate ${cuAn(ziCuDataRo(grup.data_montare), grup.data_montare, azi, '.')} · nicio verificare încă${deVerificat}`
  const capturi = capturiText(stare.capturiSaptamana ?? 0)
  return `${eticheta(stare.ultimaVerificare, azi)}: ${capturi}${deVerificat}`
}

/** „Ultima: acum 7 zile.” */
function textUltima(grupuri: GrupCapcane[], starePeGrup: ReadonlyMap<string, StareGrup>, azi: string): string | null {
  const zile = grupuri
    .map((grup) => starePeGrup.get(grup.id)?.ultimaVerificare)
    .filter((zi): zi is string => Boolean(zi))
    .sort()
  const ultima = zile.at(-1)
  if (!ultima) return null
  const n = zileIntre(ultima, azi) ?? 0
  if (n <= 0) return 'Ultima: azi.'
  if (n === 1) return 'Ultima: ieri.'
  return `Ultima: acum ${n} zile.`
}

export interface CapcaneTabProps {
  azi: string
  grupuri: readonly GrupCapcane[]
  starePeGrup: ReadonlyMap<string, StareGrup>
  numeParcele: ReadonlyMap<string, string>
  loading: boolean
  error: boolean
  indisponibil: boolean
  poateScrie: boolean
  /** Desktop (promptul 36, §A2): listă + fișa grupului, sau Tabel. Pe telefon lipsește. */
  desktop?: VedereDesktopFila
}

/**
 * Tratamente → Capcane: cardul „Verificare azi · N capcane” când e scadentă, lista grupurilor pe parcelă (tip,
 * bucăți, capturile din săptămâna ultimei verificări, „peste prag”) și grupurile scoase. Butoanele „Verifică acum”
 * și „+ Montează” stau în bara de jos a paginii.
 */
export function CapcaneTab({ azi, grupuri, starePeGrup, numeParcele, loading, error, indisponibil, poateScrie, desktop }: CapcaneTabProps) {
  const router = useRouter()
  const esteDesktop = useEsteDesktop()

  if (indisponibil) {
    return (
      <Notice tone="info" title="Capcanele vor merge după actualizarea bazei de date">
        Restul aplicației merge ca până acum.
      </Notice>
    )
  }
  if (loading) {
    return (
      <div className="space-y-2" aria-busy="true" aria-label="Se încarcă capcanele">
        <div className="h-[88px] animate-pulse rounded-box bg-surface-muted" />
        <div className="h-[88px] animate-pulse rounded-box bg-surface-muted" />
      </div>
    )
  }
  if (error) {
    return (
      <Notice tone="danger" title="Capcanele nu s-au încărcat">
        Verifică internetul și deschide din nou pagina.
      </Notice>
    )
  }

  const active = grupuri.filter((grup) => grup.status === 'activa')
  const scoase = grupuri.filter((grup) => grup.status === 'scoasa')
  const deVerificat = capcaneDeVerificat(active, azi)
  const uitate = capcaneUitate(active, azi)
  const nume = (grup: GrupCapcane) => numeParcele.get(grup.parcela_id) ?? 'Parcelă'

  const rand = (grup: GrupCapcane) => {
    const stare = starePeGrup.get(grup.id)
    return (
      <li key={grup.id}>
        <ListRow
          avatar={false}
          leading={<IconitaTip tip={grup.tip} ton={stare?.pestePrag ? 'warning' : grup.status === 'scoasa' ? 'neutral' : 'primary'} />}
          title={titluGrup(nume(grup), grup.tip, grup.nr_bucati)}
          detail={
            grup.status === 'scoasa' ? (
              `Scoase · montate ${cuAn(ziCuDataRo(grup.data_montare), grup.data_montare, azi, '.')}`
            ) : (
              <span className="flex flex-col items-start gap-1.5">
                <span>{detaliuGrup(grup, stare, azi)}</span>
                {/* Insigna stă sub text, nu în dreapta: titlul („Maravilla 1 · 3 Drosophila”) rămâne întreg pe telefon. */}
                {stare?.pestePrag ? <StatusPill tone="warning">peste prag</StatusPill> : null}
              </span>
            )
          }
          onClick={() => router.push(`/tratamente/capcane/${grup.id}`)}
        />
      </li>
    )
  }

  const notitaDeVerificat =
    deVerificat.capcane > 0 ? (
      <Notice tone="warning" title={titluVerificare(deVerificat.capcane)}>
        {[textUltima(deVerificat.grupuri, starePeGrup, azi), textAtractant(deVerificat.atractant)].filter(Boolean).join(' ') ||
          'Pune câte insecte ai prins în fiecare capcană.'}
      </Notice>
    ) : null

  // Desktop (promptul 36, §A2): lista grupurilor (active, apoi scoase) cu fișa grupului în dreapta, sau Tabel.
  if (esteDesktop && desktop) {
    const toate = [...active, ...scoase]
    const coloane: ColoanaTabel<RandTabelCapcane>[] = [
      { id: 'parcela', titlu: 'Parcelă', valoare: (rand) => rand.parcela },
      { id: 'tip', titlu: 'Tip', valoare: (rand) => rand.tip },
      { id: 'bucati', titlu: 'Bucăți', valoare: (rand) => rand.bucati, aliniere: 'dreapta' },
      {
        id: 'ultima',
        titlu: 'Ultima verificare',
        valoare: (rand) => rand.ultimaVerificare,
        afisare: (rand) => (rand.ultimaVerificare ? ZiCuDataRo(rand.ultimaVerificare) : rand.activa ? 'Niciuna încă' : '—'),
      },
      { id: 'capturi', titlu: 'Capturi în săptămână', valoare: (rand) => rand.capturiSaptamana, aliniere: 'dreapta' },
      {
        id: 'stare',
        titlu: 'Stare',
        valoare: (rand) => (rand.pestePrag ? 'Peste prag' : rand.activa ? 'Montate' : 'Scoase'),
        afisare: (rand) => (rand.pestePrag ? <PastilaStare tone="warning">peste prag</PastilaStare> : rand.activa ? 'Montate' : 'Scoase'),
      },
    ]
    // Promptul 37, §3: pe toată înălțimea corpului de desktop; nota „de verificat” deasupra, pe un rând.
    return (
      <div className="flex h-full min-h-0 flex-col">
        {notitaDeVerificat || uitate.length > 0 ? (
          <div className="shrink-0 space-y-2 border-b border-border px-5 py-2">
            {notitaDeVerificat}
            <CapcaneUitate azi={azi} grupuri={uitate} numeParcele={numeParcele} />
          </div>
        ) : null}
        <div className="min-h-0 flex-1">
        {desktop.vedere === 'tabel' ? (
          <TabelDate<RandTabelCapcane>
            eticheta="Capcanele"
            coloane={coloane}
            randuri={randuriTabelCapcane(grupuri, starePeGrup, numeParcele)}
            cheie={(rand) => rand.id}
            onDeschide={(rand) => desktop.onDeschideDinTabel(rand.id)}
            numeExport="capcane"
            aziIso={azi}
            gol={<EmptyState icon={<Bug />} title="Nicio capcană" description="Montează capcane pe parcele." />}
          />
        ) : toate.length === 0 ? (
          <div className="p-6">
          <EmptyState
            icon={<Bug />}
            title="Nicio capcană montată"
            description={poateScrie ? 'Montează capcane pe parcele: aplicația îți amintește când le verifici și te anunță când trec de prag.' : 'Când se montează capcane, apar aici cu capturile pe săptămână.'}
          />
          </div>
        ) : (
          <VedereListaDetaliu<GrupCapcane>
            etichetaLista="Capcanele"
            elemente={toate}
            cheie={(grup) => grup.id}
            idAles={desktop.idAles}
            onAlege={desktop.onAlege}
            capLista={<TitluLista>{active.length} {active.length === 1 ? 'grup montat' : 'grupuri montate'}{scoase.length > 0 ? ` · ${scoase.length} scoase` : ''}</TitluLista>}
            randeazaRand={(grup) => {
              const stare = starePeGrup.get(grup.id)
              return (
                <RandLista
                  nume={titluGrup(nume(grup), grup.tip, grup.nr_bucati)}
                  detalii={grup.status === 'scoasa' ? `Scoase · montate ${cuAn(ziCuDataRo(grup.data_montare), grup.data_montare, azi, '.')}` : detaliuGrup(grup, stare, azi)}
                  stare={
                    stare?.pestePrag && grup.status === 'activa' ? (
                      <PastilaStare tone="warning">peste prag</PastilaStare>
                    ) : grup.status === 'scoasa' ? (
                      <PastilaStare>scoase</PastilaStare>
                    ) : null
                  }
                />
              )
            }}
            randeazaFisa={(grup) => <GrupCapcaneClient key={grup.id} grupId={grup.id} inPanou />}
          />
        )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3.5">
      {deVerificat.capcane > 0 ? (
        <Notice tone="warning" title={titluVerificare(deVerificat.capcane)}>
          {[textUltima(deVerificat.grupuri, starePeGrup, azi), textAtractant(deVerificat.atractant)].filter(Boolean).join(' ') ||
            'Pune câte insecte ai prins în fiecare capcană.'}
        </Notice>
      ) : null}
      <CapcaneUitate azi={azi} grupuri={uitate} numeParcele={numeParcele} />

      {active.length > 0 ? (
        <ul className="space-y-2" aria-label="Capcanele montate">
          {active.map(rand)}
        </ul>
      ) : (
        <EmptyState
          icon={<Bug />}
          title="Nicio capcană montată"
          description={
            poateScrie
              ? 'Montează capcane pe parcele: aplicația îți amintește când le verifici și te anunță când trec de prag.'
              : 'Când se montează capcane, apar aici cu capturile pe săptămână.'
          }
        />
      )}

      {scoase.length > 0 ? (
        <section className="space-y-2" aria-labelledby="capcane-scoase">
          <h3 id="capcane-scoase" className={cn('px-1 pt-1 font-bold uppercase tracking-wide text-fg-subtle', kitText.helper)}>
            Scoase
          </h3>
          <ul className="space-y-2">{scoase.map(rand)}</ul>
        </section>
      ) : null}
    </div>
  )
}
