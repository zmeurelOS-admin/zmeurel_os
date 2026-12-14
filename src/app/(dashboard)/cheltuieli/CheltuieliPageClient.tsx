'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ChevronLeft, ChevronRight, FileText, Pencil, Plus, Repeat, Search, Trash2, Wallet } from 'lucide-react'

import { AppShell } from '@/components/app/AppShell'
import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import { PageHeader } from '@/components/app/PageHeader'
import { CategorieIcon } from '@/components/cheltuieli/CategorieIcon'
import { CheltuieliDesktop } from '@/components/cheltuieli/CheltuieliDesktop'
import { FacturaDinPozaForm, type FacturaCititaDeja } from '@/components/factura/FacturaDinPozaForm'
import { CheltuialaRecurentaForm } from '@/components/cheltuieli/CheltuialaRecurentaForm'
import { RecurenteLista } from '@/components/cheltuieli/RecurenteLista'
import { ComutatorVedere } from '@/components/comenzi/ComutatoareComenzi'
import {
  CheltuialaStepForm,
  type FinancialKind,
  type FinancialPrefill,
} from '@/components/cheltuieli/CheltuialaStepForm'
import {
  BigInput,
  BottomSheet,
  elementAles,
  Button,
  EmptyState,
  FileDesktop,
  NavigarePerioada,
  ListRow,
  Notice,
  Segments,
  StatTile,
  StatusPill,
  SummaryList,
  SummaryRow,
  buttonVariants,
  kitTextAdaptiv as kitText,
  type ActiuneFisa,
  adaptiv,
} from '@/components/kit'
import { track } from '@/lib/analytics/track'
import { trackEvent } from '@/lib/analytics/trackEvent'
import { useTrackModuleView } from '@/lib/analytics/useTrackModuleView'
import { removeBon, resolveBonLink, signedBonUrl } from '@/lib/bonuri'
import { resolveCheltuialaCategorie, resolveInvestitieCategorie } from '@/lib/financial/categories'
import {
  isSameMonth,
  monthOfIso,
  rowsOfMonth,
  rowsOfYear,
  luniIntre,
  shiftMonthRef,
  sortNewestFirst,
  sumLei,
  type MonthRef,
} from '@/lib/financial/view'
import { capitalizeRo, formatLei, monthYearRo, searchKey, shortDateRo, weekdayDateRo } from '@/lib/format-ro'
import type { RegulaRecurenta } from '@/lib/cheltuieli/recurente'
import { useSchemaFeatures } from '@/lib/schema-features'
import { getRecurente } from '@/lib/supabase/queries/cheltuieli-recurente'
import { queryKeys } from '@/lib/query-keys'
import { deleteCheltuiala, getCheltuieli, type Cheltuiala } from '@/lib/supabase/queries/cheltuieli'
import { deleteInvestitie, getInvestitii, type Investitie } from '@/lib/supabase/queries/investitii'
import { isAutoManoperaCheltuiala } from '@/lib/supabase/queries/manopera-auto'
import { toast } from '@/lib/ui/toast'
import { useTodayIso } from '@/lib/ui/use-today-iso'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'
import { useDeschideDinUrl } from '@/lib/ui/useDeschideDinUrl'
import { useIdDinUrl, useVedereDinUrl } from '@/lib/ui/useIdDinUrl'
import { cn } from '@/lib/utils'

type Tab = 'cheltuieli' | 'investitii'

export interface CheltuieliPageClientProps {
  initialCheltuieli: Cheltuiala[]
  initialInvestitii: Investitie[]
  parcele: Array<{ id: string; nume_parcela: string | null; rol?: string | null }>
  /** Fila cu care pornește pagina (`/investitii` duce la „Investiții”). */
  initialTab: Tab
}

/** `?openForm=1&suma=…&data=…&categorie=…&descriere=…` (din chatul AI). */
export function parseAiFinancialPrefill(searchParams: Pick<URLSearchParams, 'get'>): FinancialPrefill | null {
  if (searchParams.get('openForm') !== '1') return null
  const read = (name: string) => (searchParams.get(name) ?? '').trim()
  return { suma: read('suma'), data: read('data'), categorie: read('categorie'), descriere: read('descriere') }
}

const FORM_QUERY_PARAMS = ['add', 'openForm', 'suma', 'data', 'descriere', 'categorie', 'furnizor', 'parcela', 'sursa'] as const

type Row = { kind: 'cheltuiala'; row: Cheltuiala } | { kind: 'investitie'; row: Investitie }

function errorText(cause: unknown, fallback: string): string {
  return (cause as { userMessage?: string } | null)?.userMessage || (cause instanceof Error && cause.message ? cause.message : fallback)
}

/**
 * O singură pagină „Cheltuieli”, cu două file: Cheltuieli (pe lună) și Investiții (pe an).
 * Tabelele rămân separate (`cheltuieli_diverse`, `investitii`); doar interfața e comună.
 */
export function CheltuieliPageClient({ initialCheltuieli, initialInvestitii, parcele, initialTab }: CheltuieliPageClientProps) {
  useTrackModuleView('cheltuieli')

  const queryClient = useQueryClient()
  const { memberRole, accessLevel } = useDashboardAuth()
  const isOperator = memberRole === 'operator'
  const canWrite = !isOperator || accessLevel === 'write'
  const canDelete = !isOperator
  const todayIso = useTodayIso()

  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryString = searchParams.toString()

  const [tab, setTab] = useState<Tab>(initialTab)
  const esteDesktop = useEsteDesktop()
  const [idAles, alegeId] = useIdDinUrl()
  const [vedere, setVedere] = useVedereDinUrl()
  const [query, setQuery] = useState('')
  const [monthOffset, setMonthOffset] = useState(0)
  const [yearOffset, setYearOffset] = useState(0)

  const [formOpen, setFormOpen] = useState(false)
  // Documentul citit în formularul de cheltuială, trimis la „Factura din poză” („Pune și în Magazie”).
  const [dinPoza, setDinPoza] = useState<FacturaCititaDeja | null>(null)
  const [formKind, setFormKind] = useState<FinancialKind>(initialTab === 'investitii' ? 'investitie' : 'cheltuiala')
  const [prefill, setPrefill] = useState<FinancialPrefill | null>(null)
  const [editing, setEditing] = useState<Cheltuiala | Investitie | null>(null)

  const [openedTelefon, setOpenedTelefon] = useState<Row | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  // Cheltuielile recurente (promptul 38-financiar, §3): doar proprietarul, după migrarea 20261212120000.
  const { cheltuieliRecurente: areRecurente } = useSchemaFeatures()
  const [recurenteOpen, setRecurenteOpen] = useState(false)
  const [recurentaFormOpen, setRecurentaFormOpen] = useState(false)
  const [recurentaEditing, setRecurentaEditing] = useState<RegulaRecurenta | null>(null)

  // ─── Date ───
  const cheltuieliQuery = useQuery({
    queryKey: queryKeys.cheltuieli,
    queryFn: getCheltuieli,
    initialData: initialCheltuieli,
    staleTime: 30000,
    refetchOnWindowFocus: false,
  })
  const investitiiQuery = useQuery({
    queryKey: queryKeys.investitii,
    queryFn: getInvestitii,
    initialData: initialInvestitii,
    staleTime: 30000,
    refetchOnWindowFocus: false,
  })
  const recurenteQuery = useQuery({
    queryKey: queryKeys.cheltuieliRecurente,
    queryFn: getRecurente,
    enabled: !isOperator && areRecurente,
  })
  const poateRecurente = !isOperator && areRecurente && recurenteQuery.data?.disponibil !== false
  const reguliRecurente = useMemo(() => recurenteQuery.data?.reguli ?? [], [recurenteQuery.data])
  const randuriRecurente = useMemo(() => recurenteQuery.data?.randuri ?? [], [recurenteQuery.data])
  /** id cheltuială → descrierea regulii care a generat-o. */
  const regulaRandului = useMemo(() => {
    const descrieri = new Map(reguliRecurente.map((regula) => [regula.id, regula.descriere]))
    return new Map(randuriRecurente.map((rand) => [rand.id, descrieri.get(rand.regula_recurenta_id ?? '') ?? 'o regulă recurentă']))
  }, [reguliRecurente, randuriRecurente])
  const cheltuieli = cheltuieliQuery.data ?? initialCheltuieli
  const investitii = investitiiQuery.data ?? initialInvestitii
  const activeQuery = tab === 'cheltuieli' ? cheltuieliQuery : investitiiQuery

  // ─── Perioada ───
  const currentMonth: MonthRef | null = todayIso ? monthOfIso(todayIso) : null
  const month = currentMonth ? shiftMonthRef(currentMonth, monthOffset) : null
  const year = currentMonth ? currentMonth.year + yearOffset : null

  const monthRows = useMemo(() => (month ? sortNewestFirst(rowsOfMonth(cheltuieli, month)) : []), [cheltuieli, month])
  const cheltuieliAn = useMemo(() => (month ? rowsOfYear(cheltuieli, month.year) : []), [cheltuieli, month])
  const yearRows = useMemo(() => (year ? sortNewestFirst(rowsOfYear(investitii, year)) : []), [investitii, year])
  const investitiiAnTrecut = useMemo(() => (year ? rowsOfYear(investitii, year - 1) : []), [investitii, year])
  const parcelaNames = useMemo(
    () => new Map(parcele.map((parcela) => [parcela.id, parcela.nume_parcela?.trim() || 'Parcelă fără nume'])),
    [parcele],
  )

  // ─── Deschiderea din adresă (`?add=1`, `?openForm=1&…` din chatul AI) ───
  const formRequestedInUrl = searchParams.get('add') === '1' || searchParams.get('openForm') === '1'
  const [seenQuery, setSeenQuery] = useState<string | null>(null)
  const [pendingFromUrl, setPendingFromUrl] = useState<{ prefill: FinancialPrefill | null; kind: FinancialKind } | null>(null)
  if (seenQuery !== queryString) {
    setSeenQuery(queryString)
    if (formRequestedInUrl) {
      setPendingFromUrl({
        prefill: parseAiFinancialPrefill(searchParams),
        kind: searchParams.get('fila') === 'investitii' ? 'investitie' : 'cheltuiala',
      })
    } else if (pendingFromUrl) {
      setPendingFromUrl(null)
      if (canWrite) {
        setTab(pendingFromUrl.kind === 'investitie' ? 'investitii' : 'cheltuieli')
        setFormKind(pendingFromUrl.kind)
        setPrefill(pendingFromUrl.prefill)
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

  // ─── Acțiuni ───
  const openCreate = useCallback(() => {
    setFormKind(tab === 'investitii' ? 'investitie' : 'cheltuiala')
    setPrefill(null)
    setEditing(null)
    setFormOpen(true)
  }, [tab])

  const openRow = useCallback((row: Row) => {
    setOpenedTelefon(row)
    setConfirmingDelete(false)
    setDeleteError(null)
    setSheetOpen(true)
  }, [])

  // `?deschide=<id>` (din Registrul de încasări și plăți): luna (sau anul) rândului, cu el deschis.
  useDeschideDinUrl(Boolean(currentMonth), (id, peDesktop) => {
    if (!currentMonth) return
    const cheltuiala = cheltuieli.find((item) => item.id === id)
    const investitie = cheltuiala ? undefined : investitii.find((item) => item.id === id)
    if (cheltuiala) {
      setTab('cheltuieli')
      setMonthOffset(luniIntre(currentMonth, monthOfIso(cheltuiala.data)))
      if (!peDesktop) openRow({ kind: 'cheltuiala', row: cheltuiala })
    } else if (investitie) {
      setTab('investitii')
      setYearOffset(monthOfIso(investitie.data).year - currentMonth.year)
      if (!peDesktop) openRow({ kind: 'investitie', row: investitie })
    }
  })

  const openEdit = (row: Row) => {
    // Foaia se închide înainte să se deschidă formularul.
    setSheetOpen(false)
    setFormKind(row.kind)
    setPrefill(null)
    setEditing(row.row)
    setFormOpen(true)
  }

  const confirmDelete = async () => {
    if (!opened || deleting) return
    setDeleting(true)
    setDeleteError(null)
    const bonDocument = opened.row.document_url
    try {
      if (opened.kind === 'cheltuiala') {
        await deleteCheltuiala(opened.row.id)
        queryClient.setQueryData<Cheltuiala[]>(queryKeys.cheltuieli, (previous) =>
          previous ? previous.filter((item) => item.id !== opened.row.id) : previous,
        )
        void queryClient.invalidateQueries({ queryKey: queryKeys.cheltuieli })
        trackEvent('delete_item', 'cheltuieli')
        track('cheltuiala_delete', { id: opened.row.id })
      } else {
        await deleteInvestitie(opened.row.id)
        queryClient.setQueryData<Investitie[]>(queryKeys.investitii, (previous) =>
          previous ? previous.filter((item) => item.id !== opened.row.id) : previous,
        )
        void queryClient.invalidateQueries({ queryKey: queryKeys.investitii })
        track('investitie_delete', { id: opened.row.id })
      }
      // Doar fișierul din `bonuri` al acestui rând; best effort, fără să blocheze.
      void removeBon(bonDocument)
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard })
      toast.success(opened.kind === 'cheltuiala' ? 'Cheltuială ștearsă' : 'Investiție ștearsă')
      setSheetOpen(false)
    } catch (cause) {
      setDeleteError(errorText(cause, 'Nu s-a putut șterge.'))
    } finally {
      setDeleting(false)
    }
  }

  const loading = todayIso === null
  const isCheltuieli = tab === 'cheltuieli'
  const rows: Row[] = isCheltuieli
    ? monthRows.map((row) => ({ kind: 'cheltuiala' as const, row }))
    : yearRows.map((row) => ({ kind: 'investitie' as const, row }))
  // Căutarea privește doar lista; cardurile de sus rămân totalurile perioadei.
  const searchText = searchKey(query)
  const visibleRows = searchText
    ? rows.filter((item) => {
        const categorie =
          item.kind === 'cheltuiala' ? resolveCheltuialaCategorie(item.row.categorie) : resolveInvestitieCategorie(item.row.categorie)
        const parcela = item.row.parcela_id ? parcelaNames.get(item.row.parcela_id) : null
        return [categorie, item.row.descriere, item.row.furnizor, parcela].some((value) => searchKey(value).includes(searchText))
      })
    : rows
  const periodLabel = isCheltuieli
    ? month
      ? capitalizeRo(monthYearRo(month.year, month.month))
      : ''
    : year
      ? `Anul ${year}`
      : ''
  const atPresent = isCheltuieli ? Boolean(month && currentMonth && isSameMonth(month, currentMonth)) : yearOffset === 0

  const addButton = (
    <Button type="button" variant="primary" size="touch-lg" className="w-full" onClick={openCreate}>
      <Plus aria-hidden />
      {isCheltuieli ? 'Adaugă cheltuială' : 'Adaugă investiție'}
    </Button>
  )

  // Desktop (promptul 35, §8): rândul ales (`?id=`) are fișa în dreapta, cu același conținut ca foaia.
  const alesDesktop = elementAles(visibleRows, (item) => item.row.id, idAles)
  const opened = esteDesktop ? alesDesktop : openedTelefon
  const cheieFisa = esteDesktop ? (alesDesktop?.row.id ?? null) : null
  const [cheieVazuta, setCheieVazuta] = useState<string | null>(null)
  if (cheieVazuta !== cheieFisa) {
    setCheieVazuta(cheieFisa)
    setConfirmingDelete(false)
    setDeleteError(null)
  }

  const openedAuto = opened?.kind === 'cheltuiala' && isAutoManoperaCheltuiala(opened.row)
  const openedRegula = opened?.kind === 'cheltuiala' ? (regulaRandului.get(opened.row.id) ?? null) : null
  const openedBon = resolveBonLink(opened?.row.document_url)
  // Un bon din bucket se deschide printr-un URL semnat (1 oră), cerut cât e foaia deschisă.
  const openedBonPath = openedBon?.kind === 'storage' ? openedBon.path : null
  const signedBonQuery = useQuery({
    queryKey: queryKeys.bonUrl(openedBonPath ?? ''),
    queryFn: () => signedBonUrl(openedBonPath),
    enabled: (sheetOpen || esteDesktop) && openedBonPath !== null,
    staleTime: 45 * 60_000,
    gcTime: 50 * 60_000,
    refetchOnWindowFocus: false,
  })
  const openedBonUrl = openedBon ? (openedBon.kind === 'direct' ? openedBon.url : (signedBonQuery.data ?? null)) : null
  const openedBonLoading = openedBonPath !== null && signedBonQuery.isPending

  const titluFisa =
          confirmingDelete
            ? opened?.kind === 'investitie'
              ? 'Ștergi investiția?'
              : 'Ștergi cheltuiala?'
            : opened
              ? formatLei(Number(opened.row.suma_lei) || 0)
              : 'Detalii'
  const descriereFisa = opened ? capitalizeRo(weekdayDateRo(opened.row.data)) : undefined
  // `pentruDesktop`: fără butoanele foii (pe desktop stau în capul fișei, promptul 36, §A1).
  const continutFisaPentru = (pentruDesktop: boolean) => opened ? (
          confirmingDelete ? (
            <div className="space-y-4">
              {deleteError ? (
                <Notice tone="danger" title="Nu s-a șters">
                  {deleteError}
                </Notice>
              ) : (
                <p className={cn('text-fg', kitText.base)}>
                  {formatLei(Number(opened.row.suma_lei) || 0)} din {shortDateRo(opened.row.data)} se șterge de tot.
                </p>
              )}
              <Button type="button" variant="danger" size="touch-lg" className="w-full" loading={deleting} onClick={() => void confirmDelete()}>
                Șterge
              </Button>
              <Button type="button" variant="neutral" size="touch-lg" className="w-full" onClick={() => setConfirmingDelete(false)}>
                Înapoi
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {openedAuto ? (
                <div className="flex">
                  <StatusPill tone="info">Automat din Recoltări</StatusPill>
                </div>
              ) : openedRegula ? (
                <div className="flex">
                  <StatusPill tone="info">Recurentă</StatusPill>
                </div>
              ) : null}
              <SummaryList>
                <SummaryRow
                  label="Categorie"
                  value={
                    opened.kind === 'cheltuiala'
                      ? resolveCheltuialaCategorie(opened.row.categorie)
                      : resolveInvestitieCategorie(opened.row.categorie)
                  }
                />
                {opened.row.furnizor?.trim() ? <SummaryRow label="Furnizor" value={opened.row.furnizor.trim()} /> : null}
                {opened.row.parcela_id ? (
                  <SummaryRow label="Parcelă" value={parcelaNames.get(opened.row.parcela_id) ?? 'Parcelă necunoscută'} />
                ) : null}
              </SummaryList>
              {opened.row.descriere?.trim() ? (
                <p className={cn('whitespace-pre-line break-words px-1 text-fg', kitText.base)}>
                  {opened.row.descriere.replace('[AUTO_MANOPERA]', '').trim()}
                </p>
              ) : null}

              {openedAuto ? (
                <Notice tone="info" title="Se schimbă doar din Recoltări">
                  Suma urmează kilogramele notate și tarifele culegătorilor din ziua aceea.
                </Notice>
              ) : openedRegula ? (
                <Notice tone="info" title={`Din „${openedRegula}”`}>
                  O lună dintr-o cheltuială recurentă. „Editează” schimbă doar luna aceasta; o lună schimbată nu mai urmează regula.
                </Notice>
              ) : null}

              {pentruDesktop ? null : (
              <div className="flex flex-col gap-2.5">
                {openedBon ? (
                  openedBonUrl ? (
                    <a
                      href={openedBonUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(buttonVariants({ variant: 'neutral', size: 'touch' }), 'h-auto min-h-touch w-full py-2', adaptiv.control)}
                    >
                      {openedBon.kind === 'storage' ? (
                        // eslint-disable-next-line @next/next/no-img-element -- URL semnat din bucketul privat, nu trece prin optimizarea Next
                        <img src={openedBonUrl} alt="" className={cn('size-touch shrink-0 rounded-box border border-border object-cover', adaptiv.miniatura)} />
                      ) : (
                        <FileText aria-hidden />
                      )}
                      Vezi bonul
                    </a>
                  ) : (
                    <Button type="button" variant="neutral" size="touch" className="w-full" loading={openedBonLoading} disabled>
                      <FileText aria-hidden />
                      {openedBonLoading ? 'Se deschide bonul…' : 'Bonul nu se poate deschide acum'}
                    </Button>
                  )
                ) : null}
                {canWrite && !openedAuto ? (
                  <Button type="button" variant="primary" size="touch-lg" className="w-full" onClick={() => openEdit(opened)}>
                    <Pencil aria-hidden />
                    Editează
                  </Button>
                ) : null}
                {canDelete && !openedAuto ? (
                  <Button
                    type="button"
                    variant="quiet"
                    size="touch"
                    className="w-full text-danger-text"
                    onClick={() => {
                      setDeleteError(null)
                      setConfirmingDelete(true)
                    }}
                  >
                    <Trash2 aria-hidden />
                    Șterge
                  </Button>
                ) : null}
              </div>
              )}
            </div>
          )
  ) : null

  const actiuniFisaDesktop: { principala: ActiuneFisa | null; rand: ActiuneFisa[]; meniu: ActiuneFisa[] } =
    opened && !confirmingDelete
      ? {
          principala: canWrite && !openedAuto ? { cheie: 'editeaza', eticheta: 'Editează', icon: <Pencil aria-hidden />, onClick: () => openEdit(opened) } : null,
          rand: openedBon
            ? [
                openedBonUrl
                  ? { cheie: 'bon', eticheta: 'Vezi bonul', icon: <FileText aria-hidden />, href: openedBonUrl, extern: true }
                  : { cheie: 'bon', eticheta: openedBonLoading ? 'Se deschide bonul…' : 'Bonul nu se poate deschide acum', icon: <FileText aria-hidden />, disabled: true, loading: openedBonLoading },
              ]
            : [],
          meniu:
            canDelete && !openedAuto
              ? [
                  {
                    cheie: 'sterge',
                    eticheta: 'Șterge',
                    icon: <Trash2 aria-hidden />,
                    pericol: true,
                    onClick: () => {
                      setDeleteError(null)
                      setConfirmingDelete(true)
                    },
                  },
                ]
              : [],
        }
      : { principala: null, rand: [], meniu: [] }

  const deschideRecurenta = (regula: RegulaRecurenta | null) => {
    // Foaia listei se închide înainte să se deschidă formularul.
    setRecurenteOpen(false)
    setRecurentaEditing(regula)
    setRecurentaFormOpen(true)
  }

  const navPerioada = (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant="neutral"
        size="icon-touch"
        aria-label={isCheltuieli ? 'Luna dinainte' : 'Anul dinainte'}
        onClick={() => (isCheltuieli ? setMonthOffset((value) => value - 1) : setYearOffset((value) => value - 1))}
      >
        <ChevronLeft aria-hidden />
      </Button>
      <p className={cn('min-w-0 flex-1 truncate text-center font-extrabold text-fg', kitText.card)} aria-live="polite">
        {periodLabel || '…'}
      </p>
      <Button
        type="button"
        variant="neutral"
        size="icon-touch"
        aria-label={isCheltuieli ? 'Luna următoare' : 'Anul următor'}
        disabled={atPresent}
        onClick={() => (isCheltuieli ? setMonthOffset((value) => value + 1) : setYearOffset((value) => value + 1))}
      >
        <ChevronRight aria-hidden />
      </Button>
    </div>
  )

  return (
    <AppShell
      desktop={esteDesktop ? 'plin' : undefined}
      header={
        <PageHeader
          title="Cheltuieli"
          subtitle={periodLabel || undefined}
          contentVariant="workspace"
          actiune={canWrite && !loading ? { label: isCheltuieli ? 'Adaugă cheltuială' : 'Adaugă investiție', onClick: openCreate } : null}
          alteActiuni={
            poateRecurente && isCheltuieli && !loading ? (
              <Button type="button" variant="neutral" size={esteDesktop ? 'd' : 'touch'} onClick={() => setRecurenteOpen(true)}>
                <Repeat aria-hidden />
                Recurente
              </Button>
            ) : undefined
          }
          comutatoare={
            <FileDesktop<Tab>
              aria-label="Ce arăt"
              value={tab}
              onValueChange={(next) => {
                setTab(next)
                setQuery('')
              }}
              options={[
                { value: 'cheltuieli', label: 'Cheltuieli' },
                { value: 'investitii', label: 'Investiții' },
              ]}
            />
          }
          cifre={[
            {
              cheie: 'total',
              valoare: formatLei(rows.reduce((suma, item) => suma + (Number(item.row.suma_lei) || 0), 0)),
              eticheta: `${isCheltuieli ? 'cheltuit' : 'investit'} ${periodLabel ? periodLabel.toLowerCase().replace(/^anul /, 'în ') : ''}`.trim(),
            },
            { cheie: 'nr', valoare: rows.length, eticheta: isCheltuieli ? (rows.length === 1 ? 'cheltuială' : 'cheltuieli') : rows.length === 1 ? 'investiție' : 'investiții' },
          ]}
        />
      }
      bottomBarFixed
      bottomBar={
        // Butonul mare ține locul butonului plutitor (+).
        canWrite && !loading ? (
          <div className="mx-auto w-full max-w-md px-4">
            <div className="rounded-box shadow-2">{addButton}</div>
          </div>
        ) : undefined
      }
    >
      {esteDesktop && !loading ? (
        <CheltuieliDesktop
          randuri={visibleRows}
          parcelaNames={parcelaNames}
          todayIso={todayIso ?? ''}
          vedere={vedere}
          idAles={idAles}
          onAlege={(id, { push }) => alegeId(id, { push })}
          onDeschideDinTabel={(id) => {
            setVedere('lista')
            alegeId(id, { push: true })
          }}
          confirmareStergere={confirmingDelete ? continutFisaPentru(true) : null}
          actiuniFisa={actiuniFisaDesktop}
          perioada={
            <NavigarePerioada
              eticheta={periodLabel || '…'}
              etichetaInapoi={isCheltuieli ? 'Luna dinainte' : 'Anul dinainte'}
              etichetaInainte={isCheltuieli ? 'Luna următoare' : 'Anul următor'}
              onInapoi={() => (isCheltuieli ? setMonthOffset((value) => value - 1) : setYearOffset((value) => value - 1))}
              onInainte={() => (isCheltuieli ? setMonthOffset((value) => value + 1) : setYearOffset((value) => value + 1))}
              inainteDezactivat={atPresent}
            />
          }
          cautare={query}
          onCautare={setQuery}
          comutatorVedere={<ComutatorVedere vedere={vedere} onVedere={setVedere} />}
          regulaRandului={regulaRandului}
        />
      ) : null}
      <div className={cn('mx-auto w-full max-w-modul space-y-4 pt-3', esteDesktop && !loading && 'lg:hidden')}>
        <Segments<Tab>
          aria-label="Ce arăt"
          panelId="cheltuieli-lista"
          value={tab}
          onValueChange={(next) => {
            setTab(next)
            setQuery('')
          }}
          options={[
            { value: 'cheltuieli', label: 'Cheltuieli' },
            { value: 'investitii', label: 'Investiții' },
          ]}
        />

        {/* Perioada: luna la cheltuieli, anul la investiții. */}
        {navPerioada}

        {activeQuery.isError ? (
          <Notice
            tone="danger"
            title="Nu s-au încărcat"
            action={
              <Button type="button" variant="neutral" size="touch" loading={activeQuery.isRefetching} onClick={() => void activeQuery.refetch()}>
                Reîncearcă
              </Button>
            }
          >
            {errorText(activeQuery.error, 'Verifică internetul și încearcă din nou.')}
          </Notice>
        ) : null}

        <div className="grid grid-cols-2 gap-2.5">
          <StatTile
            tone="inverse"
            value={formatLei(sumLei(rows.map((item) => item.row)))}
            label={`${isCheltuieli ? 'Luna aceasta' : `În ${year ?? ''}`} · ${rows.length} ${rows.length === 1 ? 'înregistrare' : 'înregistrări'}`}
          />
          {isCheltuieli ? (
            <StatTile value={formatLei(sumLei(cheltuieliAn))} label={`Tot anul ${month?.year ?? ''}`} />
          ) : (
            <StatTile value={formatLei(sumLei(investitiiAnTrecut))} label={`Anul trecut (${year ? year - 1 : ''})`} />
          )}
        </div>

        {canWrite ? <div className="hidden md:block lg:hidden">{addButton}</div> : null}

        {poateRecurente && isCheltuieli && !loading ? (
          <ListRow
            avatar={false}
            leading={
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-muted text-fg [&_svg]:size-5" aria-hidden>
                <Repeat />
              </span>
            }
            title="Cheltuieli recurente"
            detail={
              reguliRecurente.length === 0
                ? 'Combustibil, curent: o dată, pe tot anul'
                : `${reguliRecurente.length} ${reguliRecurente.length === 1 ? 'regulă' : 'reguli'} · câte o cheltuială pe lună`
            }
            onClick={() => setRecurenteOpen(true)}
          />
        ) : null}

        {rows.length > 5 ? (
          <BigInput
            aria-label="Caută după categorie, furnizor sau descriere"
            placeholder="Caută: categorie, furnizor…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            leading={<Search aria-hidden />}
            autoComplete="off"
            autoCorrect="off"
            enterKeyHint="search"
          />
        ) : null}

        <section id="cheltuieli-lista" role="tabpanel" aria-label={isCheltuieli ? 'Cheltuieli' : 'Investiții'}>
          {loading ? (
            <div className="space-y-2" aria-busy="true" aria-label="Se încarcă">
              <div className="h-[68px] animate-pulse rounded-box bg-surface-muted" />
              <div className="h-[68px] animate-pulse rounded-box bg-surface-muted" />
            </div>
          ) : visibleRows.length === 0 && rows.length > 0 ? (
            <EmptyState icon={<Search />} title="Nimic găsit" description="Caută după categorie, furnizor sau ce ai cumpărat." />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={<Wallet />}
              title={isCheltuieli ? 'Nicio cheltuială în această lună' : 'Nicio investiție în acest an'}
              description={
                canWrite
                  ? isCheltuieli
                    ? 'Notează ce ai plătit: motorină, ambalaje, tratamente.'
                    : 'Notează ce ai cumpărat pe termen lung: butași, irigație, utilaje.'
                  : undefined
              }
            />
          ) : (
            <ul className="space-y-2">
              {visibleRows.map((item) => {
                const categorie =
                  item.kind === 'cheltuiala' ? resolveCheltuialaCategorie(item.row.categorie) : resolveInvestitieCategorie(item.row.categorie)
                const auto = item.kind === 'cheltuiala' && isAutoManoperaCheltuiala(item.row)
                const parcelaId = item.row.parcela_id ?? null
                const title = auto ? 'Manoperă cules' : item.row.descriere?.trim() || categorie
                const recurenta = item.kind === 'cheltuiala' && regulaRandului.has(item.row.id)
                const detail = [
                  auto ? 'Automat din Recoltări' : recurenta ? `Recurentă · ${categorie}` : title === categorie ? null : categorie,
                  shortDateRo(item.row.data),
                  item.row.furnizor?.trim() || null,
                  parcelaId ? parcelaNames.get(parcelaId) ?? null : null,
                ]
                  .filter(Boolean)
                  .join(' · ')
                return (
                  <li key={`${item.kind}-${item.row.id}`}>
                    <ListRow
                      avatar={false}
                      leading={
                        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-muted text-fg [&_svg]:size-5" aria-hidden>
                          <CategorieIcon kind={item.kind} categorie={item.row.categorie} />
                        </span>
                      }
                      title={title}
                      detail={detail}
                      onClick={() => openRow(item)}
                      chevron={false}
                      aria-label={`${title}, ${formatLei(Number(item.row.suma_lei) || 0)}, ${shortDateRo(item.row.data)}. Deschide`}
                      trailing={
                        <span className={cn('font-extrabold text-fg', kitText.base)}>{formatLei(Number(item.row.suma_lei) || 0)}</span>
                      }
                    />
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>

      {todayIso ? (
        <CheltuialaStepForm
          kind={formKind}
          open={formOpen}
          onOpenChange={setFormOpen}
          todayIso={todayIso}
          parcele={parcele}
          prefill={prefill}
          editing={editing}
          onPuneInMagazie={(citit) => {
            // Niciodată două ferestre una peste alta: cheltuiala se închide (nesalvată), factura o face ea.
            setFormOpen(false)
            setDinPoza(citit)
          }}
        />
      ) : null}

      {todayIso ? (
        <FacturaDinPozaForm
          open={dinPoza !== null}
          onOpenChange={(deschis) => {
            if (!deschis) setDinPoza(null)
          }}
          todayIso={todayIso}
          initial={dinPoza}
        />
      ) : null}

      {poateRecurente && todayIso ? (
        <>
          <RecurenteLista
            open={recurenteOpen}
            onOpenChange={setRecurenteOpen}
            reguli={reguliRecurente}
            randuri={randuriRecurente}
            onNoua={() => deschideRecurenta(null)}
            onModifica={(regula) => deschideRecurenta(regula)}
          />
          <CheltuialaRecurentaForm
            open={recurentaFormOpen}
            onOpenChange={setRecurentaFormOpen}
            todayIso={todayIso}
            editing={recurentaEditing}
            randuri={randuriRecurente}
          />
        </>
      ) : null}

      <BottomSheet open={sheetOpen} onOpenChange={setSheetOpen} title={titluFisa} description={descriereFisa}>
        {continutFisaPentru(false)}
      </BottomSheet>
    </AppShell>
  )
}
