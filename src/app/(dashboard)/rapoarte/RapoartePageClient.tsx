'use client'

import { useMemo, useState, useSyncExternalStore } from 'react'
import { BookOpen, Download, FileText } from 'lucide-react'
import { useRouter } from 'next/navigation'

import { AppShell } from '@/components/app/AppShell'
import { Button, EmptyState, FileDesktop, ListRow, Segments, StatHero, StatTile, kitTextAdaptiv as kitText } from '@/components/kit'
import { BaniDesktop } from '@/components/rapoarte/BaniDesktop'
import { PerioadaGoala } from '@/components/rapoarte/PerioadaGoala'
import { ExportRaportSheet } from '@/components/rapoarte/ExportRaportSheet'
import { RaportGol } from '@/components/rapoarte/RaportGol'
import { useProgresParcele } from '@/components/parcele/useTotalEstimari'
import { textProgres } from '@/lib/parcele/estimare'
import type { IesireMagazieParcela } from '@/lib/rapoarte/profit-parcela'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'
import { ScreenBody, ScreenHeader } from '@/components/setari/SetariUi'
import { useTrackModuleView } from '@/lib/analytics/useTrackModuleView'
import { starePerioada, type DatePerioada } from '@/lib/rapoarte/perioada-goala'
import { formatKg, formatLei, formatNumber } from '@/lib/format-ro'
import {
  luniRaport,
  peClienti,
  peCulegatori,
  peParcele,
  perioadaRaport,
  sumarRaport,
  type DateRaport,
  type LunaRaport,
  type TipPerioada,
} from '@/lib/rapoarte/raport'
import { costTratamentePerioada, TEXT_INCLUS_IN_CHELTUIELI } from '@/lib/magazie/bani'
import type { MiscareStoc } from '@/lib/magazie/stoc'
import { aziRo } from '@/lib/tratamente/zile'
import { cn } from '@/lib/utils'

function subscribeToDayChange(onChange: () => void) {
  const onVisible = () => {
    if (document.visibilityState === 'visible') onChange()
  }
  document.addEventListener('visibilitychange', onVisible)
  const timer = window.setInterval(onChange, 60_000)
  return () => {
    document.removeEventListener('visibilitychange', onVisible)
    window.clearInterval(timer)
  }
}
const readToday = () => aziRo()
const noServerDay = () => null

type Lista = 'parcele' | 'culegatori' | 'clienti'

/** „24.180 lei” / „− 1.200 lei”. */
function lei(valoare: number): string {
  return valoare < 0 ? `− ${formatLei(Math.abs(valoare))}` : formatLei(valoare)
}

function GraficLuni({ luni }: { luni: LunaRaport[] }) {
  const max = Math.max(1, ...luni.flatMap((luna) => [luna.incasat, luna.cheltuieli]))
  const gol = luni.every((luna) => luna.incasat === 0 && luna.cheltuieli === 0)
  return (
    <section aria-labelledby="rapoarte-grafic" className="space-y-3 rounded-box border border-border bg-surface p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="rapoarte-grafic" className={cn('font-bold text-fg', kitText.secondary)}>
          Încasat și cheltuieli, pe luni
        </h2>
        <span className={cn('flex items-center gap-3 text-fg-muted', kitText.helper)} aria-hidden>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-primary" />
            Încasat
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-fg-subtle" />
            Cheltuieli
          </span>
        </span>
      </div>
      {gol ? (
        <p className={cn('text-fg-muted', kitText.secondary)}>Nimic încasat sau cheltuit în perioada aleasă.</p>
      ) : (
        <ul className="flex h-32 items-end gap-2 overflow-x-auto pb-0.5">
          {luni.map((luna) => (
            <li key={luna.luna} className="flex h-full min-w-9 flex-1 flex-col items-center justify-end gap-1">
              <span className="sr-only">
                {luna.eticheta}: încasat {formatLei(luna.incasat)}, cheltuieli {formatLei(luna.cheltuieli)}
              </span>
              <span className="flex h-full w-full items-end justify-center gap-0.5" aria-hidden>
                <span className="w-1/2 max-w-5 rounded-t-md bg-primary" style={{ height: `${Math.max(luna.incasat > 0 ? 3 : 0, (luna.incasat / max) * 100)}%` }} />
                <span className="w-1/2 max-w-5 rounded-t-md bg-fg-subtle" style={{ height: `${Math.max(luna.cheltuieli > 0 ? 3 : 0, (luna.cheltuieli / max) * 100)}%` }} />
              </span>
              <span className={cn('text-fg-muted', kitText.helper)} aria-hidden>
                {luna.eticheta}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

const cifra = (text: string) => <span className={cn('whitespace-nowrap font-extrabold tabular-nums text-fg', kitText.base)}>{text}</span>

export function RapoartePageClient({
  date,
  magazieMiscari = [],
  iesiriParcele = [],
  cheltuieliMagazie = [],
  comenziLivrate = [],
}: {
  date: DateRaport
  comenziLivrate?: DatePerioada['comenzi']
  magazieMiscari?: readonly MiscareStoc[]
  /** Ieșirile din Magazie cu parcela aplicării (profitul estimat pe parcelă, desktop). */
  iesiriParcele?: readonly IesireMagazieParcela[]
  /** Cheltuielile scrise din Magazie: nu intră la „Alte directe”. */
  cheltuieliMagazie?: readonly string[]
}) {
  useTrackModuleView('rapoarte')
  const router = useRouter()
  const azi = useSyncExternalStore(subscribeToDayChange, readToday, noServerDay)
  const [tip, setTip] = useState<TipPerioada>('sezon')
  // Desktop (promptul 35, §8): implicit anul, cu comutatorul în antet.
  const [tipDesktop, setTipDesktop] = useState<TipPerioada>('an')
  const [lista, setLista] = useState<Lista>('parcele')
  const progres = useProgresParcele(azi, date.recoltari)
  const [exportOpen, setExportOpen] = useState(false)

  // Pe desktop, exporturile urmează perioada aleasă în antet; pe telefon, segmentele din pagină.
  const esteDesktop = useEsteDesktop()
  const tipEfectiv = esteDesktop ? tipDesktop : tip
  const perioada = useMemo(() => (azi ? perioadaRaport(tipEfectiv, azi, date.recoltari) : null), [azi, tipEfectiv, date.recoltari])
  const sumar = useMemo(() => (perioada ? sumarRaport(date, perioada) : null), [date, perioada])
  const luni = useMemo(() => (perioada ? luniRaport(date, perioada) : []), [date, perioada])
  const parcele = useMemo(() => (perioada ? peParcele(date, perioada, new Set(progres.keys())) : []), [date, perioada, progres])
  const culegatori = useMemo(() => (perioada ? peCulegatori(date, perioada) : []), [date, perioada])
  const clienti = useMemo(() => (perioada ? peClienti(date, perioada) : []), [date, perioada])
  // Informativ: cât au costat produsele scăzute de tratamente (preț mediu × cantitate). Cumpărăturile sunt deja la
  // cheltuieli, deci NU scade din profit încă o dată.
  const costTratamente = useMemo(
    () => (perioada && magazieMiscari.length > 0 ? costTratamentePerioada({ miscari: magazieMiscari, start: perioada.start, end: perioada.end }) : null),
    [magazieMiscari, perioada],
  )

  const stare = useMemo(
    () => (perioada && azi ? starePerioada({ ...date, comenzi: comenziLivrate }, perioada, azi) : null),
    [azi, comenziLivrate, date, perioada],
  )
  const faraDate = stare !== null && stare.ultimulAn === null
  const anCuDate = stare?.goala ? stare.ultimulAn : null
  const perioadaGoala = anCuDate !== null && perioada ? <PerioadaGoala cand={perioada.eticheta} ultimulAn={anCuDate} /> : null

  let randuri: React.ReactNode
  if (lista === 'parcele') {
    randuri = parcele.map((parcela) => (
      <li key={parcela.id}>
        <ListRow
          avatar={false}
          title={parcela.nume}
          detail={[
            parcela.personal
              ? 'Personal · nu intră la kg recoltate'
              : parcela.nrPlante
                ? `${formatNumber(parcela.nrPlante)} plante · ${formatNumber(parcela.kgPePlanta ?? 0, 1)} kg/plantă`
                : 'Fără număr de plante',
            !parcela.personal && progres.has(parcela.id) ? textProgres(progres.get(parcela.id)!) : null,
          ]
            .filter(Boolean)
            .join(' · ')}
          trailing={cifra(formatKg(parcela.kg))}
        />
      </li>
    ))
  } else if (lista === 'culegatori') {
    randuri = culegatori.map((culegator) => (
      <li key={culegator.id}>
        <ListRow title={culegator.nume} detail={`Plată ${formatLei(culegator.plata)}`} trailing={cifra(formatKg(culegator.kg))} />
      </li>
    ))
  } else {
    randuri = clienti.map((client) => (
      <li key={client.id}>
        <ListRow title={client.nume} detail="încasat" trailing={cifra(formatLei(client.incasat))} />
      </li>
    ))
  }
  const listaGoala = (lista === 'parcele' ? parcele : lista === 'culegatori' ? culegatori : clienti).length === 0

  return (
    <AppShell
      desktop={esteDesktop ? 'panou' : undefined}
      header={
        <ScreenHeader
          title="Rapoarte"
          titleDesktop="Bani și rapoarte"
          backHref="/mai-mult"
          right={
            <Button type="button" variant="quiet" size="icon-touch" aria-label="Exportă" disabled={!perioada} onClick={() => setExportOpen(true)} className="lg:hidden">
              <Download aria-hidden />
            </Button>
          }
          desktop={{
            comutatoare: (
              <FileDesktop
                aria-label="Perioada"
                options={[
                  { value: 'luna', label: 'Luna' },
                  { value: 'sezon', label: 'Sezonul' },
                  { value: 'an', label: 'Anul' },
                ]}
                value={tipDesktop}
                onValueChange={setTipDesktop}
              />
            ),
            alte: (
              <>
                <Button type="button" variant="neutral" size="d" onClick={() => router.push('/rapoarte/anual')}>
                  <FileText aria-hidden />
                  Raport anual
                </Button>
                <Button type="button" variant="neutral" size="d" onClick={() => router.push('/rapoarte/registru')}>
                  <BookOpen aria-hidden />
                  Registru
                </Button>
                <Button type="button" variant="neutral" size="d" disabled={!perioada} onClick={() => setExportOpen(true)}>
                  <Download aria-hidden />
                  Exportă
                </Button>
              </>
            ),
          }}
        />
      }
    >
      {azi && !faraDate ? (
        <BaniDesktop
          azi={azi}
          tip={tipDesktop}
          date={date}
          magazieMiscari={magazieMiscari}
          iesiriParcele={iesiriParcele}
          cheltuieliMagazie={cheltuieliMagazie}
          progres={progres}
          onExporturi={() => setExportOpen(true)}
          perioadaGoala={perioadaGoala}
        />
      ) : null}
      {faraDate ? (
        <ScreenBody>
          <RaportGol />
        </ScreenBody>
      ) : (
      <ScreenBody className="space-y-3.5 pb-8 lg:hidden">
        <Segments
          aria-label="Perioada"
          options={[
            { value: 'luna', label: 'Luna' },
            { value: 'sezon', label: 'Sezonul' },
            { value: 'an', label: 'Anul' },
          ]}
          value={tip}
          onValueChange={setTip}
        />

        {perioadaGoala}
        {sumar && perioada ? (
          <>
            {perioadaGoala ? null : (
            <>
            <StatHero
              label={`Profit ${perioada.eticheta}`}
              value={(sumar.profit < 0 ? '− ' : '') + formatNumber(Math.abs(sumar.profit))}
              unit="lei"
              footer={<p className={cn('font-semibold opacity-95', kitText.secondary)}>încasat − cheltuieli, fără investiții</p>}
            />

            <div className="grid grid-cols-2 gap-2.5">
              <StatTile label="Încasat" value={formatNumber(sumar.incasat)} unit="lei" />
              <StatTile label="Cheltuieli" value={formatNumber(sumar.cheltuieli)} unit="lei" />
              <StatTile label="Recoltat" value={formatNumber(sumar.recoltatKg)} unit="kg" />
              <StatTile label="Investiții · separat" value={formatNumber(sumar.investitii.totalLei)} unit="lei" />
            </div>
            {sumar.investitii.count > 0 ? (
              <p className={cn('-mt-1 px-1 text-fg-muted', kitText.helper)}>
                {sumar.investitii.count === 1 ? 'O investiție' : `${sumar.investitii.count} investiții`} {perioada.eticheta}:{' '}
                {sumar.investitii.peCategorii.map((item) => `${item.categorie} ${lei(item.lei)}`).join(', ')}. Nu scad din profit.
              </p>
            ) : null}

            {costTratamente && costTratamente.lei > 0 ? (
              <p className={cn('-mt-1 px-1 text-fg-muted', kitText.helper)}>
                <span className="font-bold text-fg">
                  Tratamente: {lei(costTratamente.lei)} {perioada.eticheta}
                </span>
                {' '}({TEXT_INCLUS_IN_CHELTUIELI}). Din prețul mediu al produselor din Magazie × cât au scăzut tratamentele.
              </p>
            ) : null}

            <GraficLuni luni={luni} />
            </>
            )}

            <ListRow
              avatar={false}
              title="Raport anual"
              detail="Venituri, cheltuieli, din 100 lei, recomandări, PDF"
              chevron
              onClick={() => router.push('/rapoarte/anual')}
            />
            <ListRow
              avatar={false}
              title="Profit pe parcele, pe ani"
              detail="Venit estimat minus cheltuielile parcelei, an de an"
              chevron
              onClick={() => router.push('/rapoarte/parcele')}
            />
            <ListRow
              avatar={false}
              title="Registrul de încasări și plăți"
              detail="Pe luni și pe an, cu PDF și Excel pentru contabil"
              chevron
              onClick={() => router.push('/rapoarte/registru')}
            />

            <Segments
              aria-label="Lista"
              panelId="rapoarte-lista"
              options={[
                { value: 'parcele', label: 'Parcele' },
                { value: 'culegatori', label: 'Culegători' },
                { value: 'clienti', label: 'Clienți' },
              ]}
              value={lista}
              onValueChange={setLista}
            />
            <div id="rapoarte-lista">
              {listaGoala ? (
                <EmptyState
                  title={lista === 'clienti' ? 'Nimic încasat' : 'Nicio recoltare'}
                  description={lista === 'clienti' ? 'Nicio vânzare încasată în perioada aleasă.' : 'Nicio recoltare în perioada aleasă.'}
                />
              ) : (
                <ul className="space-y-2">{randuri}</ul>
              )}
            </div>
          </>
        ) : (
          <div className="space-y-3" aria-busy="true" aria-label="Se calculează raportul">
            <div className="h-36 animate-pulse rounded-card bg-surface-muted" />
            <div className="h-40 animate-pulse rounded-box bg-surface-muted" />
          </div>
        )}
      </ScreenBody>
      )}

      {perioada && sumar && azi ? (
        <ExportRaportSheet
          open={exportOpen}
          onOpenChange={setExportOpen}
          azi={azi}
          perioada={perioada}
          date={date}
          sumar={sumar}
          luni={luni}
          parcele={parcele}
          culegatori={culegatori}
          clienti={clienti}
        />
      ) : null}
    </AppShell>
  )
}
