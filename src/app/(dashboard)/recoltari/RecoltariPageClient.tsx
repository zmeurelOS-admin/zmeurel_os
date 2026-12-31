'use client'

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays, Plus, Scale } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

import { AppShell } from '@/components/app/AppShell'
import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import { PageHeader } from '@/components/app/PageHeader'
import {
  ActiuniFisa,
  AntetFisa,
  BaraUnelte,
  CasetaFisa,
  CorpDesktop,
  GrilaDetalii,
  RandLista,
  TabelMic,
  TitluLista,
  Button,
  CalendarSheet,
  EmptyState,
  ListRow,
  Notice,
  StatHero,
  TabelDate,
  VedereListaDetaliu,
  addDaysIso,
  elementAles,
  kitTextAdaptiv as kitText,
  longDayRo,
  todayIso as readTodayIso,
  type ColoanaTabel,
} from '@/components/kit'
import { ComutatorVedere } from '@/components/comenzi/ComutatoareComenzi'
import { CulegatorCantaririSheet } from '@/components/recoltari/CulegatorCantaririSheet'
import { RecoltareStepForm, type RecoltareAiPrefill } from '@/components/recoltari/RecoltareStepForm'
import { useRecoltareDeleteWithUndo } from '@/components/recoltari/useRecoltareDeleteWithUndo'
import { useTrackModuleView } from '@/lib/analytics/useTrackModuleView'
import { queryKeys } from '@/lib/query-keys'
import { aggregateRecoltariByCulegator, type RecoltareWorkerAggregate } from '@/lib/recoltari/aggregate-by-culegator'
import {
  formatKg,
  formatKgValue,
  formatLei,
  recoltariOfDay,
  shortDayLabel,
  summarizeRecoltariDay,
} from '@/lib/recoltari/day-view'
import { randuriTabelRecoltari, totaluriRecoltari, zileRecoltare, type RandTabelRecoltare, type ZiRecoltare } from '@/lib/recoltari/tabel'
import { getCulegatori } from '@/lib/supabase/queries/culegatori'
import { getParcele } from '@/lib/supabase/queries/parcele'
import { EstimariCulturi } from '@/components/recoltari/EstimariCulturi'
import { EstimariCulturiDesktop } from '@/components/recoltari/EstimariCulturiDesktop'
import { getRecoltari, type Recoltare } from '@/lib/supabase/queries/recoltari'
import { useIdDinUrl, useVedereDinUrl } from '@/lib/ui/useIdDinUrl'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'
import { cn } from '@/lib/utils'
import { textEroare } from '@/lib/ui/text-eroare'

// ─── Legătura cu chatul AI (prin URL) ──────────────────────────────────────────

export function hasAiOpenForm(searchParams: Pick<URLSearchParams, 'get'>): boolean {
  return searchParams.get('openForm') === '1'
}

export function parseAiRecoltarePrefill(searchParams: Pick<URLSearchParams, 'get'>): RecoltareAiPrefill {
  return {
    parcela_id: (searchParams.get('parcela_id') ?? '').trim(),
    parcela_label: (searchParams.get('parcela_label') ?? searchParams.get('parcela') ?? '').trim(),
    cantitate_kg: (searchParams.get('cantitate_kg') ?? '').trim(),
    data: (searchParams.get('data') ?? '').trim(),
    observatii: (searchParams.get('observatii') ?? '').trim(),
  }
}

/** Parametrii care deschid formularul; se șterg din adresă imediat ce au fost citiți. */
const FORM_QUERY_PARAMS = [
  'add',
  'openForm',
  'cantitate_kg',
  'parcela',
  'parcela_id',
  'parcela_label',
  'data',
  'calitate',
  'culegator',
  'observatii',
] as const

// ─── Ziua de azi, pe ceasul telefonului ────────────────────────────────────────

/** Pagina rămasă deschisă peste noapte trece singură pe ziua nouă. */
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

const noServerDay = () => null

function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase('ro-RO') + text.slice(1)
}

// ─── Pagina ────────────────────────────────────────────────────────────────────

export function RecoltariPageClient() {
  useTrackModuleView('recoltari')

  const { memberRole, accessLevel } = useDashboardAuth()
  const canWriteRecoltari = memberRole !== 'operator' || accessLevel === 'write'
  const canDeleteRecoltari = memberRole !== 'operator'

  // Ziua se citește doar în browser: serverul are alt fus orar, iar după miezul nopții ar afișa ziua greșită.
  const todayIso = useSyncExternalStore(subscribeToDayChange, readTodayIso, noServerDay)

  // Pagina arată o singură zi: azi, sau una anterioară aleasă din calendar (pentru corecturi).
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const [dayPickerOpen, setDayPickerOpen] = useState(false)
  // Desktop (promptul 36, §A5): ziua aleasă din lista zilelor e în adresă (`?id=YYYY-MM-DD`), plus vederea Tabel.
  const esteDesktop = useEsteDesktop()
  const [ziDinUrl, alegeZi] = useIdDinUrl()
  const [vedere, setVedere] = useVedereDinUrl()
  const ziDesktop = esteDesktop && ziDinUrl && /^\d{4}-\d{2}-\d{2}$/.test(ziDinUrl) ? ziDinUrl : null
  const day = ziDesktop && todayIso && ziDesktop <= todayIso ? ziDesktop : todayIso && selectedDay && selectedDay < todayIso ? selectedDay : todayIso
  const isToday = day === todayIso

  const [formOpen, setFormOpen] = useState(false)
  const [aiPrefill, setAiPrefill] = useState<RecoltareAiPrefill | null>(null)
  const [initialCulegatorId, setInitialCulegatorId] = useState<string | null>(null)
  // Rămâne setată până la următoarea deschidere, ca formularul să nu-și schimbe conținutul cât se închide.
  const [editing, setEditing] = useState<Recoltare | null>(null)
  const [openWorkerKey, setOpenWorkerKey] = useState<string | null>(null)

  // ─── Deschiderea din adresă (`?add=1`, `?openForm=1&…` din chatul AI) ───
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryString = searchParams.toString()
  // `?culegator=<id>` vine din fișa culegătorului („Adaugă kg azi”): formularul pornește direct pe kilograme.
  const culegatorFromUrl = hasAiOpenForm(searchParams) ? '' : (searchParams.get('culegator') ?? '').trim()
  const formRequestedInUrl = searchParams.get('add') === '1' || hasAiOpenForm(searchParams) || culegatorFromUrl !== ''

  // Parametrii se citesc o singură dată și se șterg înainte ca formularul să se deschidă. Altfel fereastra
  // și-ar pune intrarea în istoric peste o adresă cu `openForm=1`, iar un „înapoi” ulterior ar redeschide-o.
  const [seenQuery, setSeenQuery] = useState<string | null>(null)
  const [pendingFromUrl, setPendingFromUrl] = useState<{
    prefill: RecoltareAiPrefill | null
    culegatorId: string | null
  } | null>(null)
  if (seenQuery !== queryString) {
    setSeenQuery(queryString)
    if (formRequestedInUrl) {
      setPendingFromUrl({
        prefill: hasAiOpenForm(searchParams) ? parseAiRecoltarePrefill(searchParams) : null,
        culegatorId: culegatorFromUrl || null,
      })
    } else if (pendingFromUrl) {
      setPendingFromUrl(null)
      if (canWriteRecoltari) {
        setAiPrefill(pendingFromUrl.prefill)
        setInitialCulegatorId(pendingFromUrl.culegatorId)
        setEditing(null)
        setFormOpen(true)
      }
    }
  }

  useEffect(() => {
    if (!formRequestedInUrl) return
    const nextParams = new URLSearchParams(queryString)
    for (const name of FORM_QUERY_PARAMS) nextParams.delete(name)
    const query = nextParams.toString()
    const nextUrl = query ? `${pathname}?${query}` : pathname
    window.history.replaceState(window.history.state, '', nextUrl)
    router.replace(nextUrl, { scroll: false })
  }, [formRequestedInUrl, pathname, queryString, router])

  const openForm = useCallback(() => {
    setAiPrefill(null)
    setInitialCulegatorId(null)
    setEditing(null)
    setFormOpen(true)
  }, [])

  const openEdit = useCallback((recoltare: Recoltare) => {
    // Foaia se închide înainte să se deschidă formularul: două ferestre suprapuse s-ar închide amândouă la „înapoi”.
    setOpenWorkerKey(null)
    setAiPrefill(null)
    setInitialCulegatorId(null)
    setEditing(recoltare)
    setFormOpen(true)
  }, [])

  const handleWorkerSheetOpenChange = useCallback((open: boolean) => {
    if (!open) setOpenWorkerKey(null)
  }, [])

  const scheduleDelete = useRecoltareDeleteWithUndo({ canDelete: canDeleteRecoltari })

  // ─── Date ───
  const {
    data: recoltari = [],
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: queryKeys.recoltari,
    queryFn: getRecoltari,
    staleTime: 30000,
    refetchOnWindowFocus: false,
  })

  const { data: parcele = [] } = useQuery({
    queryKey: queryKeys.parcele,
    queryFn: getParcele,
    staleTime: 30000,
    refetchOnWindowFocus: false,
  })

  const { data: culegatori = [] } = useQuery({
    queryKey: queryKeys.culegatori,
    queryFn: getCulegatori,
    staleTime: 30000,
    refetchOnWindowFocus: false,
  })

  const dayRecoltari = useMemo(() => (day ? recoltariOfDay(recoltari, day) : []), [recoltari, day])
  const summary = useMemo(() => summarizeRecoltariDay(dayRecoltari), [dayRecoltari])
  const workers = useMemo(() => {
    const names = new Map(culegatori.map((culegator) => [culegator.id, culegator.nume_prenume]))
    return aggregateRecoltariByCulegator({
      recoltari: dayRecoltari,
      resolveWorkerName: (workerId) => (workerId ? names.get(workerId)?.trim() || undefined : undefined),
    })
  }, [culegatori, dayRecoltari])

  const parcelaNames = useMemo(
    () => new Map(parcele.map((parcela) => [parcela.id, parcela.nume_parcela?.trim() || 'Parcelă fără nume'])),
    [parcele],
  )
  const parcelaName = useCallback(
    (parcelaId: string | null) => (parcelaId ? parcelaNames.get(parcelaId) : undefined) ?? 'Parcelă necunoscută',
    [parcelaNames],
  )

  const loading = todayIso === null || day === null || isLoading
  const hasRows = workers.length > 0
  const openWorker = workers.find((worker) => worker.workerKey === openWorkerKey) ?? null
  // Culegătorul deschis nu mai are nicio cântărire în ziua afișată (ultima a fost ștearsă sau s-a schimbat ziua):
  // foaia se închide de tot, ca să nu se redeschidă singură când el reapare în listă.
  if (openWorkerKey !== null && openWorker === null && !loading) setOpenWorkerKey(null)
  const dayName = day ? longDayRo(day) : ''

  // Ziua afișată: discret, deasupra totalului. O zi anterioară se deschide pentru corecturi.
  const dayRow =
    todayIso && day ? (
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="neutral"
          size="touch"
          aria-label={`Ziua afișată: ${dayName}. Alege altă zi`}
          onClick={() => setDayPickerOpen(true)}
        >
          <CalendarDays aria-hidden />
          {shortDayLabel(day, todayIso)}
        </Button>
        {isToday ? null : (
          <Button type="button" variant="quiet" size="touch" onClick={() => setSelectedDay(null)}>
            Înapoi la azi
          </Button>
        )}
      </div>
    ) : null

  // ─── Desktop: zilele anului în stânga, ziua aleasă în dreapta; sau tabelul cântăririlor anului ───
  const an = todayIso ? Number(todayIso.slice(0, 4)) : new Date().getFullYear()
  const zile = useMemo(() => {
    const lista = zileRecoltare(recoltari, an)
    // Azi apare mereu sus, ca să poți nota și într-o zi fără recoltări încă.
    return todayIso && !lista.some((zi) => zi.zi === todayIso) ? [{ zi: todayIso, kg: 0, culegatori: 0, lei: 0 }, ...lista] : lista
  }, [an, recoltari, todayIso])
  const numeCulegatori = useMemo(() => new Map(culegatori.map((c) => [c.id, c.nume_prenume?.trim() || 'Culegător'])), [culegatori])
  const randuriTabel = useMemo(() => randuriTabelRecoltari(recoltari, { an, numeParcele: parcelaNames, numeCulegatori }), [an, numeCulegatori, parcelaNames, recoltari])
  const coloaneRecoltari: ColoanaTabel<RandTabelRecoltare>[] = [
    { id: 'zi', titlu: 'Data', valoare: (rand) => rand.zi, afisare: (rand) => (todayIso ? shortDayLabel(rand.zi, todayIso) : rand.zi) },
    { id: 'parcela', titlu: 'Parcelă', valoare: (rand) => rand.parcela },
    { id: 'culegator', titlu: 'Culegător', valoare: (rand) => rand.culegator },
    { id: 'cal1', titlu: 'Cal. I (kg)', valoare: (rand) => rand.cal1, aliniere: 'dreapta', total: (randuri) => formatKg(totaluriRecoltari(randuri).cal1) },
    { id: 'cal2', titlu: 'Cal. II (kg)', valoare: (rand) => rand.cal2, aliniere: 'dreapta', total: (randuri) => formatKg(totaluriRecoltari(randuri).cal2) },
    { id: 'lei', titlu: 'De plată (lei)', valoare: (rand) => rand.lei, aliniere: 'dreapta', total: (randuri) => formatLei(totaluriRecoltari(randuri).lei) },
  ]
  // Fișa zilei pe desktop (promptul 37, §3): grila cifrelor și culegătorii într-un tabel mic (clic → cântăririle).
  const fisaZilei = () => (
    <div className="space-y-3.5">
      <AntetFisa
        titlu={capitalize(dayName)}
        context={hasRows ? `${summary.workerCount} ${summary.workerCount === 1 ? 'culegător' : 'culegători'}` : 'Nimic notat'}
        actiuni={canWriteRecoltari ? <ActiuniFisa principala={{ cheie: 'adauga', eticheta: 'Adaugă kg', icon: <Plus aria-hidden />, onClick: openForm }} /> : null}
      />
      {hasRows ? (
        <>
          <GrilaDetalii
            elemente={[
              { cheie: 'total', eticheta: isToday ? 'Total azi' : `Total ${dayName}`, valoare: formatKg(summary.totalKg) },
              { cheie: 'cal1', eticheta: 'Calitatea 1', valoare: formatKg(summary.cal1Kg) },
              { cheie: 'cal2', eticheta: 'Calitatea 2', valoare: formatKg(summary.cal2Kg) },
              { cheie: 'culegatori', eticheta: 'Culegători', valoare: String(summary.workerCount) },
              { cheie: 'plata', eticheta: 'De plată', valoare: formatLei(summary.paymentLei), lat: 2 },
            ]}
          />
          <CasetaFisa titlu="Culegătorii" padding={false} className="max-w-3xl">
            <TabelMic
              eticheta="Culegătorii zilei"
              randuri={workers}
              cheie={(worker) => worker.workerKey}
              onDeschide={(worker) => setOpenWorkerKey(worker.workerKey)}
              coloane={[
                { id: 'nume', titlu: 'Culegător', afisare: (worker) => <span className="font-medium">{worker.workerName}</span> },
                { id: 'detaliu', titlu: 'Cântăriri', afisare: (worker) => <span className="text-fg-muted">{workerDetail(worker)}</span> },
                { id: 'kg', titlu: 'kg', dreapta: true, afisare: (worker) => formatKg(worker.totalKg), total: formatKg(summary.totalKg) },
                { id: 'lei', titlu: 'De plată', dreapta: true, afisare: (worker) => formatLei(worker.totalPaymentLei), total: formatLei(summary.paymentLei) },
              ]}
            />
          </CasetaFisa>
        </>
      ) : (
        <EmptyState icon={<Scale />} title={isToday ? 'Nimic notat azi' : `Nimic notat ${dayName}`} description="Notează kilogramele culese de fiecare culegător." />
      )}
    </div>
  )
  const desktop =
    esteDesktop && !loading && !isError ? (
      vedere === 'tabel' ? (
        <TabelDate<RandTabelRecoltare>
          eticheta={`Cântăririle din ${an}`}
          coloane={coloaneRecoltari}
          randuri={randuriTabel}
          cheie={(rand) => rand.id}
          onDeschide={(rand) => {
            setVedere('lista')
            alegeZi(rand.zi, { push: true })
          }}
          numeExport="recoltari"
          aziIso={todayIso ?? undefined}
          gol={<EmptyState icon={<Scale />} title={`Nicio recoltare în ${an}`} description="Cântăririle notate apar aici." />}
        />
      ) : (
        <VedereListaDetaliu<ZiRecoltare>
          etichetaLista="Zilele de recoltare"
          elemente={zile}
          cheie={(zi) => zi.zi}
          idAles={elementAles(zile, (zi) => zi.zi, ziDinUrl)?.zi ?? null}
          onAlege={(id, { push }) => alegeZi(id, { push })}
          capLista={
            <>
              <EstimariCulturiDesktop azi={todayIso} recoltari={recoltari} />
              <TitluLista>{`Zilele de recoltare din ${an}`}</TitluLista>
            </>
          }
          randeazaRand={(zi) => (
            <RandLista
              nume={todayIso ? capitalize(shortDayLabel(zi.zi, todayIso)) : zi.zi}
              valoare={formatKg(zi.kg)}
              detalii={zi.culegatori > 0 ? `${zi.culegatori} ${zi.culegatori === 1 ? 'culegător' : 'culegători'} · ${formatLei(zi.lei)}` : 'Nimic notat'}
            />
          )}
          randeazaFisa={fisaZilei}
        />
      )
    ) : null

  const addButton = (
    <Button type="button" variant="primary" size="touch-lg" className="w-full" onClick={openForm}>
      <Plus aria-hidden />
      Adaugă kg
    </Button>
  )

  return (
    <AppShell
      desktop={esteDesktop ? 'plin' : undefined}
      header={
        <PageHeader
          title="Recoltări"
          // Ziua afișată, nu neapărat azi: aceeași cu pastila de dată de sub antet.
          subtitle={day ? capitalize(longDayRo(day)) : undefined}
          contentVariant="workspace"
          actiune={canWriteRecoltari && !loading ? { label: 'Adaugă kg', onClick: openForm } : null}
          cifre={[
            { cheie: 'kg', valoare: formatKg(zile.reduce((suma, zi) => suma + zi.kg, 0)), eticheta: `în ${an}` },
            { cheie: 'zile', valoare: zile.filter((zi) => zi.kg > 0).length, eticheta: 'zile de cules' },
            { cheie: 'lei', valoare: formatLei(zile.reduce((suma, zi) => suma + zi.lei, 0)), eticheta: 'plata culesului' },
          ]}
        />
      }
      bottomBarFixed
      bottomBar={
        // Butonul mare ține locul butonului plutitor (+) pe această pagină.
        canWriteRecoltari && hasRows && !loading && !isError ? (
          <div className="mx-auto w-full max-w-md px-4">
            <div className="rounded-box shadow-2">{addButton}</div>
          </div>
        ) : undefined
      }
    >
      {desktop ? <CorpDesktop unelte={<BaraUnelte vedere={<ComutatorVedere vedere={vedere} onVedere={setVedere} />} />}>{desktop}</CorpDesktop> : null}
      {desktop ? null : (
      <div className="mx-auto w-full max-w-modul space-y-4 pt-3">
        {isError ? (
          <Notice
            tone="danger"
            title="Recoltările nu s-au încărcat"
            action={
              <Button type="button" variant="neutral" size="touch" loading={isRefetching} onClick={() => void refetch()}>
                Reîncearcă
              </Button>
            }
          >
            {textEroare(error, 'Verifică internetul și încearcă din nou.')}
          </Notice>
        ) : loading ? (
          <PageSkeleton />
        ) : hasRows ? (
          <>
            {dayRow}
            <StatHero
              label={isToday ? 'Total azi' : `Total ${dayName}`}
              value={formatKgValue(summary.totalKg)}
              unit="kg"
              items={[
                { label: 'De plată', value: formatLei(summary.paymentLei) },
                { label: 'Culegători', value: summary.workerCount },
                { label: 'Calitatea 1', value: formatKg(summary.cal1Kg) },
                { label: 'Calitatea 2', value: formatKg(summary.cal2Kg) },
              ]}
            />

            <EstimariCulturi azi={todayIso} recoltari={recoltari} />

            {canWriteRecoltari ? <div className="hidden md:block lg:max-w-md">{addButton}</div> : null}

            <section aria-labelledby="recoltari-notati" className="space-y-2">
              <h2 id="recoltari-notati" className={cn('px-1 font-extrabold text-fg', kitText.card)}>
                {isToday ? 'Notați azi' : `Notați ${dayName}`}
              </h2>
              <ul className="space-y-2">
                {workers.map((worker) => (
                  <li key={worker.workerKey}>
                    <ListRow
                      title={worker.workerName}
                      detail={workerDetail(worker)}
                      onClick={() => setOpenWorkerKey(worker.workerKey)}
                      chevron={false}
                      aria-label={`${worker.workerName}, ${formatKg(worker.totalKg)}, ${formatLei(worker.totalPaymentLei)}. Vezi cântăririle`}
                      trailing={
                        <span className="flex flex-col items-end">
                          <span className={cn('font-extrabold text-fg', kitText.base)}>{formatKg(worker.totalKg)}</span>
                          <span className={cn('text-fg-muted', kitText.secondary)}>{formatLei(worker.totalPaymentLei)}</span>
                        </span>
                      }
                    />
                  </li>
                ))}
              </ul>
            </section>
          </>
        ) : (
          <>
            {dayRow}
            <EstimariCulturi azi={todayIso} recoltari={recoltari} />
            <EmptyState
              icon={<Scale />}
              title={isToday ? 'Nimic notat azi' : `Nimic notat ${dayName}`}
              description={
                canWriteRecoltari
                  ? isToday
                    ? 'Seara, notează kilogramele culese de fiecare culegător.'
                    : 'Poți adăuga o cântărire uitată pentru această zi.'
                  : 'Kilogramele culese apar aici după ce sunt notate.'
              }
              action={canWriteRecoltari ? <div className="w-64 max-w-full">{addButton}</div> : undefined}
            />
          </>
        )}
      </div>
      )}

      {todayIso && day ? (
        <>
          <CalendarSheet
            open={dayPickerOpen}
            onOpenChange={setDayPickerOpen}
            title="Ce zi vrei să vezi?"
            value={day}
            onChange={(iso) => setSelectedDay(iso === todayIso ? null : iso)}
            max={todayIso}
            shortcuts={[
              { label: 'Azi', value: todayIso },
              { label: 'Ieri', value: addDaysIso(todayIso, -1) },
              { label: 'Alaltăieri', value: addDaysIso(todayIso, -2) },
            ]}
          />
          <CulegatorCantaririSheet
            open={openWorker !== null}
            onOpenChange={handleWorkerSheetOpenChange}
            worker={openWorker}
            parcelaName={parcelaName}
            canEdit={canWriteRecoltari}
            canDelete={canDeleteRecoltari}
            onEdit={openEdit}
            onDelete={scheduleDelete}
          />
          <RecoltareStepForm
            open={formOpen}
            onOpenChange={setFormOpen}
            recoltari={recoltari}
            parcele={parcele}
            culegatori={culegatori}
            todayIso={todayIso}
            defaultDate={day}
            prefill={aiPrefill}
            initialCulegatorId={initialCulegatorId}
            editing={editing}
          />
        </>
      ) : null}
    </AppShell>
  )
}

function workerDetail(worker: RecoltareWorkerAggregate): string {
  const parts = [`Cal. 1: ${formatKg(worker.totalCal1Kg)}`]
  if (worker.totalCal2Kg > 0) parts.push(`Cal. 2: ${formatKg(worker.totalCal2Kg)}`)
  if (worker.harvestCount > 1) parts.push(`${worker.harvestCount} cântăriri`)
  return parts.join(' · ')
}

function PageSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Se încarcă recoltările">
      <div className="h-56 animate-pulse rounded-card bg-surface-muted" />
      <div className="space-y-2">
        <div className="h-[68px] animate-pulse rounded-box bg-surface-muted" />
        <div className="h-[68px] animate-pulse rounded-box bg-surface-muted" />
        <div className="h-[68px] animate-pulse rounded-box bg-surface-muted" />
      </div>
    </div>
  )
}
