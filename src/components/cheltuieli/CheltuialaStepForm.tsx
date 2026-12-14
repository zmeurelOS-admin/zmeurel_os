'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, Camera, MapPin, NotebookPen, Package, ReceiptText, Tag } from 'lucide-react'

import {
  BigInput,
  Button,
  CalendarPanel,
  KgField,
  Notice,
  NumericKeypad,
  StepForm,
  StepFormTitle,
  SuccessScreen,
  Tile,
  TileGroup,
  addDaysIso,
  kitTextAdaptiv as kitText,
  useKeypadFields,
  useStepForm,
  adaptiv,
} from '@/components/kit'
import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import type { FacturaCititaDeja } from '@/components/factura/FacturaDinPozaForm'
import { CampuriDocument, PlatitCu } from '@/components/registru/CampuriPlata'
import { retineMetoda, ultimaMetoda } from '@/components/registru/ultima-metoda'
import { track } from '@/lib/analytics/track'
import {
  BON_UNREADABLE_MESSAGE,
  bonStoragePathOf,
  prepareBonImage,
  removeBon,
  signedBonUrl,
  textSalvat,
  uploadBon,
  type BonTable,
  type FaraBon,
} from '@/lib/bonuri'
import { citesteFactura } from '@/lib/factura/citeste'
import { cheltuialaDinPoza } from '@/lib/factura/randuri'
import type { FacturaCitita } from '@/lib/factura/schema'
import {
  CATEGORII_CHELTUIELI,
  CATEGORII_INVESTITII,
  resolveCheltuialaCategorie,
  resolveInvestitieCategorie,
} from '@/lib/financial/categories'
import { formatLei, relativeDayRo, round2 } from '@/lib/format-ro'
import { normalizeParcelaRol } from '@/lib/parcele/dashboard-relevance'
import { queryKeys } from '@/lib/query-keys'
import { FARA_NOTA, textNota, type NotaPlata } from '@/lib/rapoarte/registru'
import { useSchemaFeatures } from '@/lib/schema-features'
import {
  createCheltuiala,
  getFrequentCheltuieliSuppliers,
  updateCheltuiala,
  type Cheltuiala,
} from '@/lib/supabase/queries/cheltuieli'
import { createInvestitie, updateInvestitie, type Investitie } from '@/lib/supabase/queries/investitii'
import { esteCheltuialaDinMagazie } from '@/lib/supabase/queries/magazie'
import { getProduseFitosanitare } from '@/lib/supabase/queries/tratamente'
import { citesteNota } from '@/lib/supabase/queries/registru'
import { hapticError, hapticSuccess } from '@/lib/utils/haptic'
import { cn } from '@/lib/utils'

import { CategorieIcon } from './CategorieIcon'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'

export type FinancialKind = 'cheltuiala' | 'investitie'

/** Ce vine prin URL din chatul AI (`?openForm=1&suma=…&data=…&categorie=…&descriere=…`). Text, posibil gol. */
export interface FinancialPrefill {
  suma: string
  data: string
  categorie: string
  descriere: string
}

export interface CheltuialaStepFormProps {
  kind: FinancialKind
  open: boolean
  /** Referință stabilă (setter sau `useCallback`). */
  onOpenChange: (open: boolean) => void
  todayIso: string
  /** Parcelele, pentru „+ Parcelă”; cheltuielile le primesc doar pe cele de vânzare. */
  parcele: ReadonlyArray<{ id: string; nume_parcela: string | null; rol?: string | null }>
  /** Se aplică o singură dată, la deschidere. */
  prefill?: FinancialPrefill | null
  /** Rândul editat. Formularul pornește pe sumă, cu valorile salvate. */
  editing?: Cheltuiala | Investitie | null
  /** „Pune și în Magazie” (promptul 45), cu documentul deja citit. Lipsă = butonul nu apare. */
  onPuneInMagazie?: (citit: FacturaCititaDeja) => void
}

/** „Completează din poză”: ce s-a citit din bonul ales acum. */
type Citire =
  | { stare: 'inactiv' }
  | { stare: 'citesc' }
  | { stare: 'eroare'; mesaj: string }
  | { stare: 'gata'; factura: FacturaCitita; produse: number; monedaStraina: string | null }

const FARA_CITIRE: Citire = { stare: 'inactiv' }

const STEPS = ['categorie', 'suma'] as const
const FIELDS = ['suma'] as const
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/
const NETWORK_ERROR = /failed to fetch|networkerror|network request failed|load failed|fetch failed/i

type Choice = 'data' | 'detalii' | 'parcela' | 'plata'

const CHOICE_LABEL: Record<Choice, string> = { data: 'Data', detalii: 'Detalii', parcela: 'Parcela', plata: 'Plata și documentul' }

interface Draft {
  categorie: string | null
  /** `null` = azi. */
  date: string | null
  furnizor: string
  descriere: string
  parcelaId: string | null
  sumaFromChat: boolean
}

const EMPTY_DRAFT: Draft = { categorie: null, date: null, furnizor: '', descriere: '', parcelaId: null, sumaFromChat: false }

/**
 * Poza bonului din formular: niciuna, cea deja salvată pe rând (editare) sau una nouă, pregătită
 * (JPEG micșorat) și încă neurcată.
 */
type BonDraft =
  | { kind: 'none' }
  | { kind: 'saved'; value: string }
  | { kind: 'new'; blob: Blob; previewUrl: string }

const NO_BON: BonDraft = { kind: 'none' }

const dayOnly = (value: string | null | undefined) => String(value ?? '').slice(0, 10)

/** Cheia rândului pentru calea bonului: `client_sync_id`, altfel `id` (investițiile nu au `client_sync_id`). */
function rowBonKey(row: Cheltuiala | Investitie): string {
  const clientSyncId = 'client_sync_id' in row ? String(row.client_sync_id ?? '').trim() : ''
  return clientSyncId || row.id
}

function subscribeOnline(onChange: () => void) {
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}

/** `false` doar când browserul știe sigur că nu are rețea. */
function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  )
}

function errorMessage(cause: unknown, mode: 'create' | 'edit'): string {
  const message = (cause as { userMessage?: string } | null)?.userMessage || (cause instanceof Error ? cause.message : '')
  if (NETWORK_ERROR.test(message)) {
    return mode === 'create'
      ? 'Nu există conexiune la internet. Când revine, apasă din nou „Salvează”: nu se dublează.'
      : 'Nu există conexiune la internet. Când revine, apasă din nou „Salvează modificările”.'
  }
  return message || 'Nu s-a salvat. Verifică internetul și încearcă din nou.'
}

/**
 * Adaugă sau editează o cheltuială ori o investiție, în 2 pași: pe ce ai dat banii (plăci), apoi cât
 * (tastatura din aplicație), cu data, furnizorul și, opțional, parcela. Salvează direct din pasul 2.
 */
export function CheltuialaStepForm({
  kind,
  open,
  onOpenChange,
  todayIso,
  parcele,
  prefill = null,
  editing = null,
  onPuneInMagazie,
}: CheltuialaStepFormProps) {
  const queryClient = useQueryClient()
  const isInvestitie = kind === 'investitie'
  const mode = editing ? 'edit' : 'create'
  const categorii: readonly string[] = isInvestitie ? CATEGORII_INVESTITII : CATEGORII_CHELTUIELI
  const resolve = isInvestitie ? resolveInvestitieCategorie : resolveCheltuialaCategorie
  const prefillCategorie = prefill?.categorie.trim() ? resolve(prefill.categorie) : null

  // Plata și documentul, pentru Registrul de încasări și plăți (promptul 43): doar proprietarul, după migrare.
  const { userId, memberRole, areAI } = useDashboardAuth()
  const { registruIncasari, cheltuieliParcela } = useSchemaFeatures()
  // Parcela (promptul 44): investițiile o au de mult, cheltuielile după migrarea 20261215100000.
  const cuParcela = isInvestitie || cheltuieliParcela
  const parcelaSalvata = editing?.parcela_id ?? null
  // O cheltuială venită din Magazie intră pe parcelă la tratament; aici n-ar trebui pusă a doua oară.
  const dinMagazieQuery = useQuery({
    queryKey: queryKeys.cheltuialaDinMagazie(editing?.id ?? ''),
    queryFn: () => esteCheltuialaDinMagazie(editing?.id ?? ''),
    enabled: open && !isInvestitie && cheltuieliParcela && editing !== null && memberRole !== 'operator',
    staleTime: 60_000,
  })
  const dinMagazie = !isInvestitie && dinMagazieQuery.data === true
  const cuNota = registruIncasari && memberRole !== 'operator'
  const tabelNota = isInvestitie ? 'investitii' : 'cheltuieli_diverse'
  const notaQuery = useQuery({
    queryKey: queryKeys.notaPlata(tabelNota, editing?.id ?? ''),
    queryFn: () => citesteNota(tabelNota, editing?.id ?? ''),
    enabled: open && cuNota && editing !== null,
    staleTime: 0,
    refetchOnMount: 'always',
  })
  /** `null` = neatinsă: la editare rămâne ce e în bază, la un rând nou pleacă ultima metodă folosită. */
  const [notaScrisa, setNotaScrisa] = useState<NotaPlata | null>(null)
  const nota: NotaPlata = notaScrisa ?? (editing ? (notaQuery.data ?? FARA_NOTA) : { ...FARA_NOTA, metoda: cuNota ? ultimaMetoda(userId) : null })

  const esteDesktop = useEsteDesktop()
  const form = useStepForm({
    steps: STEPS,
    open,
    mode,
    initialStep: editing || prefillCategorie ? 'suma' : undefined,
    analytics: { moduleName: isInvestitie ? 'investitii' : 'cheltuieli' },
  })
  // Sume până la 9.999.999,99 lei.
  const fields = useKeypadFields({ fields: FIELDS, maxIntegerDigits: 7 })

  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT)
  const [choice, setChoice] = useState<Choice | null>(null)
  const [confirmingClose, setConfirmingClose] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saved, setSaved] = useState<{ suma: number; categorie: string; faraBon: FaraBon } | null>(null)
  const [bon, setBon] = useState<BonDraft>(NO_BON)
  const [citire, setCitire] = useState<Citire>(FARA_CITIRE)
  const [bonPreparing, setBonPreparing] = useState(false)
  const [bonReadError, setBonReadError] = useState(false)
  const [bonUploadFailed, setBonUploadFailed] = useState(false)
  const online = useOnline()
  const bonInputRef = useRef<HTMLInputElement>(null)
  // Ultima poză urcată în această deschidere: o reîncercare după o eroare la rând nu o mai urcă o dată.
  const uploadedBon = useRef<{ blob: Blob; path: string } | null>(null)

  // ─── O cheie de formular nouă înseamnă o înregistrare nouă ───
  const [sessionKey, setSessionKey] = useState<string | null>(null)
  const [restarted, setRestarted] = useState(false)
  if (!open && sessionKey !== null) {
    setSessionKey(null)
    setRestarted(false)
  }
  if (open && sessionKey !== form.clientSyncId) {
    // Poate rula de două ori pentru aceeași deschidere: aceleași intrări dau același rezultat.
    setSessionKey(form.clientSyncId)
    fields.reset()

    if (editing) {
      setDraft({
        categorie: resolve(editing.categorie),
        date: dayOnly(editing.data) || null,
        furnizor: editing.furnizor ?? '',
        descriere: editing.descriere ?? '',
        parcelaId: editing.parcela_id ?? null,
        sumaFromChat: false,
      })
      fields.setValue('suma', Number(editing.suma_lei) > 0 ? Number(editing.suma_lei) : null)
    } else if (prefill && !restarted) {
      const suma = Number(String(prefill.suma).replace(',', '.'))
      const hasSuma = Number.isFinite(suma) && suma > 0
      setDraft({
        ...EMPTY_DRAFT,
        categorie: prefillCategorie,
        date: ISO_DAY.test(prefill.data) && prefill.data <= todayIso ? prefill.data : null,
        descriere: prefill.descriere,
        sumaFromChat: hasSuma,
      })
      if (hasSuma) fields.setValue('suma', suma)
    } else {
      setDraft(EMPTY_DRAFT)
    }

    const savedBon = editing?.document_url?.trim() || null
    setBon(savedBon ? { kind: 'saved', value: savedBon } : NO_BON)
    setBonPreparing(false)
    setBonReadError(false)
    setBonUploadFailed(false)
    setNotaScrisa(null)
    setCitire(FARA_CITIRE)

    setChoice(null)
    setConfirmingClose(false)
    setSaving(false)
    setSaveError(null)
    setSaved(null)
  }

  // Miniatura pozei noi trăiește cât e aleasă.
  const newBonUrl = bon.kind === 'new' ? bon.previewUrl : null
  useEffect(() => {
    if (!newBonUrl) return
    return () => URL.revokeObjectURL(newBonUrl)
  }, [newBonUrl])

  const savedBonValue = bon.kind === 'saved' ? bon.value : null
  const { data: savedBonUrl = null } = useQuery({
    queryKey: queryKeys.bonUrl(savedBonValue ?? ''),
    queryFn: () => signedBonUrl(savedBonValue),
    enabled: open && savedBonValue !== null,
    // URL-ul semnat ține o oră.
    staleTime: 45 * 60_000,
    gcTime: 50 * 60_000,
    refetchOnWindowFocus: false,
  })

  const { data: frequentSuppliers = [] } = useQuery({
    queryKey: queryKeys.cheltuieliFrequentSuppliers,
    queryFn: () => getFrequentCheltuieliSuppliers(4),
    enabled: open && !isInvestitie,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  })

  const date = draft.date ?? todayIso
  const suma = fields.numbers.suma ?? 0
  const parcela = parcele.find((item) => item.id === draft.parcelaId) ?? null
  const detailsText = [draft.furnizor.trim(), draft.descriere.trim()].filter(Boolean).join(' · ')
  const bonChanged = bon.kind === 'new' || (bon.kind === 'none' && Boolean(editing?.document_url?.trim()))

  const dirty = editing
    ? round2(suma) !== round2(Number(editing.suma_lei)) ||
      draft.categorie !== resolve(editing.categorie) ||
      date !== dayOnly(editing.data) ||
      draft.furnizor.trim() !== (editing.furnizor ?? '').trim() ||
      draft.descriere.trim() !== (editing.descriere ?? '').trim() ||
      (cuParcela && draft.parcelaId !== parcelaSalvata) ||
      notaScrisa !== null ||
      bonChanged
    : suma > 0 || draft.categorie !== null || bon.kind === 'new'

  // ─── Salvarea ───
  const inFlight = useRef(false)
  const sentKeys = useRef(new Set<string>())
  const liveKeyRef = useRef<string | null>(null)
  useEffect(() => {
    liveKeyRef.current = open ? form.clientSyncId : null
  }, [open, form.clientSyncId])

  const canSave = draft.categorie !== null && suma > 0 && !saving && !bonPreparing

  // ─── Poza bonului ───
  const pickBon = () => {
    if (saving || bonPreparing) return
    bonInputRef.current?.click()
  }

  const onBonChosen = async (file: File | undefined) => {
    if (!file) return
    const key = form.clientSyncId
    setBonPreparing(true)
    setBonReadError(false)
    setBonUploadFailed(false)
    try {
      const blob = await prepareBonImage(file)
      if (liveKeyRef.current !== key) return
      setBon({ kind: 'new', blob, previewUrl: URL.createObjectURL(blob) })
      setCitire(FARA_CITIRE)
    } catch {
      if (liveKeyRef.current === key) setBonReadError(true)
    } finally {
      if (liveKeyRef.current === key) setBonPreparing(false)
    }
  }

  // Poza bonului, citită de AI: completează câmpurile, nu salvează nimic.
  const completeazaDinPoza = async () => {
    if (bon.kind !== 'new' || citire.stare === 'citesc') return
    const key = form.clientSyncId
    const blob = bon.blob
    setCitire({ stare: 'citesc' })
    const [rezultat, catalog] = await Promise.all([
      citesteFactura(blob),
      queryClient.fetchQuery({ queryKey: queryKeys.produseFitosanitare, queryFn: getProduseFitosanitare, staleTime: 5 * 60_000 }).catch(() => []),
    ])
    if (liveKeyRef.current !== key) return
    if (!rezultat.ok) {
      setCitire({ stare: 'eroare', mesaj: rezultat.mesaj })
      return
    }
    const citit = cheltuialaDinPoza(
      rezultat.factura,
      catalog.map((produs) => ({ id: produs.id, nume: produs.nume_comercial, tip: produs.tip, inMagazie: false })),
      todayIso,
    )
    setDraft((previous) => ({
      ...previous,
      categorie: citit.categorie,
      date: citit.data ?? previous.date,
      furnizor: citit.furnizor ?? previous.furnizor,
      sumaFromChat: false,
    }))
    if (citit.suma !== null) fields.setValue('suma', citit.suma)
    if (cuNota && (citit.documentTip || citit.numar)) setNotaScrisa({ ...nota, documentTip: citit.documentTip, documentNr: citit.numar ?? '' })
    setCitire({ stare: 'gata', factura: rezultat.factura, produse: citit.produseMagazie, monedaStraina: citit.monedaStraina })
  }

  const dropBon = () => {
    setCitire(FARA_CITIRE)
    setBon(NO_BON)
    setBonReadError(false)
    setBonUploadFailed(false)
  }

  const save = async ({ withoutBon = false }: { withoutBon?: boolean } = {}) => {
    if (!canSave || draft.categorie === null || inFlight.current) return
    const key = form.clientSyncId
    const categorie = draft.categorie
    const table: BonTable = isInvestitie ? 'investitii' : 'cheltuieli'

    // Investițiile nu au cheie de idempotență în bază: o cheie de formular se trimite o singură dată.
    if (!editing && isInvestitie && sentKeys.current.has(key)) {
      setSaved({ suma, categorie, faraBon: null })
      form.markSuccess({ has_bon: uploadedBon.current !== null })
      return
    }

    inFlight.current = true
    setSaving(true)
    setSaveError(null)
    setBonUploadFailed(false)

    const furnizor = draft.furnizor.trim()
    const descriere = draft.descriere.trim()

    // ─── 1. Bonul, înaintea rândului ───
    // `undefined` = `document_url` rămâne cum e; `null` = se scoate; text = calea din bucket.
    let documentUrl: string | null | undefined
    let removeAfterSave: string | null = null
    // Fără internet poza nu pleacă și nu intră în coadă: se salvează fără bon.
    const skippedOffline = bon.kind === 'new' && !withoutBon && typeof navigator !== 'undefined' && !navigator.onLine

    if (bon.kind === 'new' && !withoutBon && !skippedOffline) {
      try {
        if (uploadedBon.current?.blob === bon.blob) {
          documentUrl = uploadedBon.current.path
        } else {
          documentUrl = await uploadBon({
            table,
            key: editing ? rowBonKey(editing) : key,
            blob: bon.blob,
            // La editare se scrie peste fișierul existent al rândului.
            path: editing ? bonStoragePathOf(editing.document_url) : null,
          })
          uploadedBon.current = { blob: bon.blob, path: documentUrl }
        }
      } catch {
        hapticError()
        inFlight.current = false
        if (liveKeyRef.current === key) {
          setBonUploadFailed(true)
          setSaving(false)
        }
        return
      }
    } else if (editing && bon.kind === 'none' && editing.document_url?.trim()) {
      documentUrl = null
      removeAfterSave = editing.document_url
    }
    const bonPatch = documentUrl !== undefined ? { document_url: documentUrl } : {}
    const notaPatch =
      cuNota && (!editing || notaScrisa) ? { metoda_plata: nota.metoda, document_tip: nota.documentTip, document_nr: nota.documentNr.trim() || null } : {}

    try {
      if (isInvestitie) {
        if (editing) {
          await updateInvestitie(editing.id, {
            data: date,
            suma_lei: suma,
            furnizor,
            descriere,
            parcela_id: draft.parcelaId,
            // Categoria se rescrie doar dacă a fost schimbată: un rând vechi își păstrează numele din bază.
            ...(categorie !== resolveInvestitieCategorie(editing.categorie) ? { categorie } : {}),
            ...bonPatch,
            ...notaPatch,
          })
          track('investitie_edit', { id: editing.id })
        } else {
          await createInvestitie({
            data: date,
            categorie,
            suma_lei: suma,
            furnizor: furnizor || undefined,
            descriere: descriere || undefined,
            parcela_id: draft.parcelaId ?? undefined,
            document_url: documentUrl ?? undefined,
            // Cheia formularului: o reîncercare nu dublează investiția (după migrarea 20261121140000).
            client_sync_id: key,
            ...notaPatch,
          })
          sentKeys.current.add(key)
          track('investitie_add', { suma, categorie })
        }
        void queryClient.invalidateQueries({ queryKey: queryKeys.investitii })
      } else {
        if (editing) {
          await updateCheltuiala(editing.id, {
            ...(cheltuieliParcela && draft.parcelaId !== parcelaSalvata ? { parcela_id: draft.parcelaId } : {}),
            data: date,
            suma_lei: suma,
            furnizor,
            descriere,
            ...(categorie !== resolveCheltuialaCategorie(editing.categorie) ? { categorie } : {}),
            ...bonPatch,
            ...notaPatch,
          })
          track('cheltuiala_edit', { id: editing.id })
        } else {
          // Cheia formularului pleacă spre server ca `client_sync_id`: o reîncercare nu dublează cheltuiala.
          await createCheltuiala({
            ...(cheltuieliParcela && draft.parcelaId ? { parcela_id: draft.parcelaId } : {}),
            client_sync_id: key,
            data: date,
            categorie,
            suma_lei: suma,
            furnizor: furnizor || undefined,
            descriere: descriere || undefined,
            document_url: documentUrl ?? undefined,
            ...notaPatch,
          })
          track('cheltuiala_add', { suma, categorie })
        }
        void queryClient.invalidateQueries({ queryKey: queryKeys.cheltuieli })
      }
      if (cuNota) retineMetoda(userId, nota.metoda)
      // Bonul scos: fișierul se șterge după ce rândul nu-l mai arată (best effort, fără să blocheze).
      if (removeAfterSave) void removeBon(removeAfterSave)
      if (documentUrl) void queryClient.invalidateQueries({ queryKey: queryKeys.bonUrl(documentUrl) })
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard })
      hapticSuccess()
      if (liveKeyRef.current === key) {
        // „Salvează fără bon” după o urcare picată: ecranul de final spune și el „fără bon”.
        setSaved({ suma, categorie, faraBon: skippedOffline ? 'offline' : withoutBon && bon.kind === 'new' ? 'ales' : null })
        form.markSuccess({ has_bon: Boolean(documentUrl) })
      }
    } catch (cause) {
      hapticError()
      if (liveKeyRef.current === key) {
        setSaveError(errorMessage(cause, mode))
        form.markFailed()
      }
    } finally {
      inFlight.current = false
      if (liveKeyRef.current === key) setSaving(false)
    }
  }

  const close = () => onOpenChange(false)
  const showOfflineBon = bon.kind === 'new' && !online

  const closeGuard = () => {
    if (form.done) return false
    if (saving) return true
    // O poză care încă se pregătește contează ca nesalvată.
    if (!dirty && !bonPreparing) return false
    setConfirmingClose(true)
    return true
  }

  const handleBack = () => {
    if (confirmingClose) {
      setConfirmingClose(false)
      return true
    }
    if (choice) {
      setChoice(null)
      return true
    }
    return false
  }

  // Desktop (promptul 36, §A4): categoria și suma ca secțiuni pe o singură pagină; alegerile (data, detaliile, parcela)
  // țin locul secțiunii sumei, iar tastatura (nedesenată pe desktop) ascultă tastele cât nu e deschisă o alegere.
  const oPagina = esteDesktop && !confirmingClose
  const onSuma = form.stepKey === 'suma' || oPagina
  const showChoice = onSuma && choice !== null && !confirmingClose
  const showKeypad = onSuma && !showChoice && !confirmingClose
  const noun = isInvestitie ? 'investiție' : 'cheltuială'

  const continutCategorie = (
      <div className="space-y-4">
        <StepFormTitle>{isInvestitie ? 'În ce ai investit?' : 'Pe ce ai dat banii?'}</StepFormTitle>
        <TileGroup type="single" value={draft.categorie} onValueChange={() => undefined} aria-label="Categorie">
          {categorii.map((categorie) => (
            <Tile
              key={categorie}
              value={categorie}
              leading={<CategorieIcon kind={kind} categorie={categorie} />}
              title={categorie}
              // Și placa deja aleasă trebuie să ducă mai departe, de aceea `onClick`.
              onClick={() => {
                setDraft((previous) => ({ ...previous, categorie }))
                form.next()
              }}
            />
          ))}
        </TileGroup>
      </div>
  )
  const continutSuma = (
      <div className="space-y-2">
        <StepFormTitle>{isInvestitie ? 'Cât ai investit?' : 'Cât ai dat?'}</StepFormTitle>

        {/* Sus, nu sub câmpuri: la 390×800 zona de sub sumă e sub marginea ecranului. */}
        {saveError ? (
          <Notice tone="danger" title="Nu s-a salvat">
            {saveError}
          </Notice>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          <Pastila
            icon={<Tag aria-hidden />}
            label="Categoria"
            value={draft.categorie}
            placeholder="Alege categoria"
            onClick={() => form.goTo('categorie')}
          />
          <Pastila icon={<CalendarDays aria-hidden />} label="Data" value={relativeDayRo(date, todayIso)} onClick={() => setChoice('data')} />
        </div>

        <KgField label="Suma" unit="lei" value={fields.values.suma} active onActivate={() => undefined} />
        {draft.sumaFromChat ? (
          <p className={cn('text-center font-semibold text-info-text', kitText.secondary)}>Din chat — verifică suma</p>
        ) : null}

        <div className={cn('grid gap-2', !cuParcela || dinMagazie ? 'grid-cols-1' : 'grid-cols-2')}>
          <Button
            type="button"
            variant="quiet"
            size="touch"
            className="min-w-0 px-2"
            aria-label={detailsText ? `Furnizor și descriere: ${detailsText}. Schimbă` : 'Adaugă furnizorul sau ce ai cumpărat'}
            onClick={() => setChoice('detalii')}
          >
            <NotebookPen aria-hidden />
            {/* La cheltuială, lângă parcelă, eticheta scurtă încape și la 360 px. */}
            <span className="truncate">{detailsText || (!isInvestitie && cuParcela && !dinMagazie ? 'Furnizor' : 'Furnizor / ce ai cumpărat')}</span>
          </Button>
          {cuParcela && !dinMagazie ? (
            <Button
              type="button"
              variant="quiet"
              size="touch"
              className="min-w-0 px-2"
              aria-label={
                parcela ? `Parcela: ${parcela.nume_parcela ?? 'fără nume'}. Schimbă` : isInvestitie ? 'Adaugă parcela' : 'Pe parcelă (opțional)'
              }
              onClick={() => setChoice('parcela')}
            >
              <MapPin aria-hidden />
              {/* Numele parcelei trece pe al doilea rând la 360 px, nu se taie. */}
              <span className="line-clamp-2 whitespace-normal text-left leading-tight">{parcela ? parcela.nume_parcela?.trim() || 'Parcelă fără nume' : isInvestitie ? 'Parcelă' : 'Pe parcelă'}</span>
            </Button>
          ) : null}
        </div>
        {dinMagazie ? <p className={cn('text-center text-fg-muted', kitText.helper)}>Intră pe parcelă la tratament, din Magazie.</p> : null}

        {cuNota ? (
          <Button
            type="button"
            variant="quiet"
            size="touch"
            className="w-full min-w-0 px-2"
            disabled={saving || (editing !== null && notaQuery.isPending)}
            aria-label={textNota(nota) ? `Plata și documentul: ${textNota(nota)}. Schimbă` : 'Adaugă cum ai plătit și documentul (opțional)'}
            onClick={() => setChoice('plata')}
          >
            <ReceiptText aria-hidden />
            <span className="truncate">{textNota(nota) || '+ Plata și documentul'}</span>
          </Button>
        ) : null}
        <BonRow bon={bon} savedUrl={savedBonUrl} preparing={bonPreparing} disabled={saving} onPick={pickBon} onRemove={dropBon} />
        {areAI && bon.kind === 'new' && !editing && !isInvestitie && memberRole !== 'operator' && online ? (
          citire.stare === 'gata' ? (
            <div className="space-y-2">
              <p role="status" className={cn('text-center font-semibold text-info-text', kitText.secondary)}>
                {citire.monedaStraina ? `Documentul e în ${citire.monedaStraina}: scrie suma în lei.` : 'Completat din poză: verifică suma, data și categoria.'}
              </p>
              {citire.produse > 0 && onPuneInMagazie ? (
                <Button type="button" variant="neutral" size="touch" className="w-full" onClick={() => onPuneInMagazie({ factura: citire.factura, poza: bon.blob })}>
                  <Package aria-hidden />
                  {citire.produse === 1 ? 'Pune și în Magazie (un produs)' : `Pune și în Magazie (${citire.produse} produse)`}
                </Button>
              ) : null}
            </div>
          ) : (
            <>
              {citire.stare === 'eroare' ? <Notice tone="danger" title={citire.mesaj} /> : null}
              <Button type="button" variant="neutral" size="touch" className="w-full" loading={citire.stare === 'citesc'} disabled={saving} onClick={() => void completeazaDinPoza()}>
                {citire.stare === 'citesc' ? 'Se citește…' : citire.stare === 'eroare' ? 'Încearcă din nou' : 'Completează din poză'}
              </Button>
            </>
          )
        ) : null}
        {/*
          Problemele cu bonul stau aici, sub rândul bonului, nu deasupra sumei: la 390 px o bandă deasupra
          împingea suma sub tastatură. „Încearcă din nou” e butonul principal de jos.
        */}
        {bonUploadFailed ? (
          <Notice
            tone="danger"
            title="Bonul nu s-a putut încărca."
            action={
              <Button
                type="button"
                variant="neutral"
                size="touch"
                className="w-full"
                disabled={!canSave}
                onClick={() => void save({ withoutBon: true })}
              >
                Salvează fără bon
              </Button>
            }
          />
        ) : showOfflineBon ? (
          <Notice tone="warning" title="Poza bonului se poate adăuga doar cu internet.">
            {editing
              ? 'Modificările se salvează fără poza nouă.'
              : isInvestitie
                ? 'Investiția se salvează fără bon.'
                : 'Cheltuiala se salvează fără bon.'}
          </Notice>
        ) : null}
        {bonReadError ? <Notice tone="danger" title={BON_UNREADABLE_MESSAGE} /> : null}
        {/* Selectorul nativ al telefonului (cameră sau galerie), nu o fereastră a noastră peste formular. */}
        <input
          ref={bonInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          tabIndex={-1}
          aria-hidden
          data-testid="bon-input"
          onChange={(event) => {
            const file = event.target.files?.[0]
            // Aceeași poză aleasă din nou trebuie să declanșeze iar `change`.
            event.target.value = ''
            void onBonChosen(file)
          }}
        />
      </div>
  )

  let content: React.ReactNode
  if (confirmingClose) {
    content = (
      <div className="flex min-h-full flex-col justify-center gap-3 py-6 text-center">
        <StepFormTitle>{editing ? 'Renunți la modificări?' : suma > 0 ? `Renunți la ${formatLei(suma)}?` : `Renunți la ${noun}?`}</StepFormTitle>
        <p className={cn('text-fg-muted', kitText.base)}>{editing ? 'Rămâne cum era salvată.' : 'Ce ai scris nu a fost salvat.'}</p>
        <div className="mt-3 flex flex-col gap-2.5">
          <Button type="button" variant="primary" size="touch-lg" className="w-full" onClick={() => setConfirmingClose(false)}>
            Continuă
          </Button>
          <Button type="button" variant="neutral" size="touch-lg" className="w-full" onClick={close}>
            Renunță
          </Button>
        </div>
      </div>
    )
  } else if (form.stepKey === 'categorie') {
    content = continutCategorie
  } else if (showChoice && choice === 'data') {
    content = (
      <div className="space-y-4">
        <StepFormTitle>Ce zi?</StepFormTitle>
        <CalendarPanel
          value={date}
          onChange={(iso) => {
            setDraft((previous) => ({ ...previous, date: iso }))
            setChoice(null)
          }}
          max={todayIso}
          shortcuts={[
            { label: 'Azi', value: todayIso },
            { label: 'Ieri', value: addDaysIso(todayIso, -1) },
            { label: 'Alaltăieri', value: addDaysIso(todayIso, -2) },
          ]}
        />
      </div>
    )
  } else if (showChoice && choice === 'parcela') {
    content = (
      <div className="space-y-4">
        <StepFormTitle>Pe ce parcelă?</StepFormTitle>
        <TileGroup type="single" value={draft.parcelaId ?? 'fara'} onValueChange={() => undefined} aria-label="Parcelă">
          <Tile
            value="fara"
            title="Toată ferma"
            subtitle="Fără parcelă"
            onClick={() => {
              setDraft((previous) => ({ ...previous, parcelaId: null }))
              setChoice(null)
            }}
          />
          {parcele.filter((item) => isInvestitie || item.id === draft.parcelaId || normalizeParcelaRol(item.rol) !== 'personal').map((item) => (
            <Tile
              key={item.id}
              value={item.id}
              title={item.nume_parcela?.trim() || 'Parcelă fără nume'}
              onClick={() => {
                setDraft((previous) => ({ ...previous, parcelaId: item.id }))
                setChoice(null)
              }}
            />
          ))}
        </TileGroup>
      </div>
    )
  } else if (showChoice && choice === 'plata') {
    content = (
      <div className="space-y-4">
        <StepFormTitle>Cum ai plătit?</StepFormTitle>
        <PlatitCu value={nota.metoda} onChange={(metoda) => setNotaScrisa({ ...nota, metoda })} />
        <CampuriDocument
          value={{ tip: nota.documentTip, nr: nota.documentNr }}
          onChange={(document) => setNotaScrisa({ ...nota, documentTip: document.tip, documentNr: document.nr })}
        />
        <p className={cn('text-fg-muted', kitText.helper)}>Opțional. Apare în Registrul de încasări și plăți.</p>
        <Button type="button" variant="primary" size="touch-lg" className="w-full" onClick={() => setChoice(null)}>
          Gata
        </Button>
      </div>
    )
  } else if (showChoice && choice === 'detalii') {
    content = (
      <DetaliiChoice
        furnizor={draft.furnizor}
        descriere={draft.descriere}
        suppliers={frequentSuppliers}
        onDone={(furnizor, descriere) => {
          setDraft((previous) => ({ ...previous, furnizor, descriere }))
          setChoice(null)
        }}
      />
    )
  } else {
    content = continutSuma
  }

  const footerSalvare = {
    primary: {
      label: saving
        ? 'Se salvează…'
        : bonUploadFailed
          ? 'Încearcă din nou'
          : editing
          ? 'Salvează modificările'
          : suma > 0
            ? `Salvează ${formatLei(suma)}`
            : 'Salvează',
      onClick: () => void save(),
      loading: saving,
      disabled: !canSave,
    },
  }
  const sectiuni = confirmingClose
    ? undefined
    : [
        { key: 'categorie', titlu: 'Categoria', gata: Boolean(draft.categorie), continut: continutCategorie },
        { key: 'suma', titlu: showChoice && choice ? CHOICE_LABEL[choice] : 'Suma', gata: canSave, continut: showChoice ? content : continutSuma },
      ]

  return (
    <StepForm
      form={form}
      open={open}
      onOpenChange={onOpenChange}
      closeGuard={closeGuard}
      title={editing ? `Editează: ${noun}` : isInvestitie ? 'Investiție nouă' : 'Cheltuială nouă'}
      description="Alegi categoria, apoi scrii suma."
      stepLabel={confirmingClose ? 'Nesalvat' : showChoice && choice ? CHOICE_LABEL[choice] : undefined}
      onBack={handleBack}
      dock={
        showKeypad ? (
          <NumericKeypad
            onKey={(keypadKey) => {
              if (draft.sumaFromChat) setDraft((previous) => ({ ...previous, sumaFromChat: false }))
              fields.press(keypadKey)
            }}
            disabled={saving}
            aria-label="Tastatură pentru sumă"
          />
        ) : undefined
      }
      footer={showKeypad ? footerSalvare : null}
      sectiuni={sectiuni}
      salvare={showChoice ? null : footerSalvare}
      success={
        saved ? (
          <SuccessScreen
            title={editing ? 'Modificat' : 'Salvat'}
            description={textSalvat(`${saved.categorie} · ${formatLei(saved.suma)}`, saved.faraBon)}
            primaryAction={{ label: 'Gata', onClick: close }}
            secondaryAction={
              editing
                ? undefined
                : {
                    label: isInvestitie ? 'Încă o investiție' : 'Încă o cheltuială',
                    onClick: () => {
                      setRestarted(true)
                      form.restart()
                    },
                  }
            }
          />
        ) : undefined
      }
    >
      {content}
    </StepForm>
  )
}

/** „+ Poză bon” sau miniatura bonului ales, cu „Schimbă” și „Scoate”. */
function BonRow({
  bon,
  savedUrl,
  preparing,
  disabled,
  onPick,
  onRemove,
}: {
  bon: BonDraft
  savedUrl: string | null
  preparing: boolean
  disabled: boolean
  onPick: () => void
  onRemove: () => void
}) {
  if (bon.kind === 'none') {
    return (
      <Button
        type="button"
        variant="quiet"
        size="touch"
        className="w-full"
        loading={preparing}
        disabled={disabled}
        aria-label={preparing ? 'Se pregătește poza bonului' : 'Adaugă poza bonului (opțional)'}
        onClick={onPick}
      >
        {preparing ? null : <Camera aria-hidden />}
        {preparing ? 'Se pregătește poza…' : '+ Poză bon'}
      </Button>
    )
  }

  const thumbnail = bon.kind === 'new' ? bon.previewUrl : savedUrl
  return (
    <div className="flex items-center gap-2" role="group" aria-label="Poza bonului">
      <span className={cn('flex size-touch shrink-0 items-center justify-center overflow-hidden rounded-box border border-border bg-surface-muted text-fg-muted [&_svg]:size-5', adaptiv.miniatura)}>
        {thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element -- miniatură din `blob:` sau URL semnat, nu trece prin optimizarea Next
          <img src={thumbnail} alt="Poza bonului" className="size-full object-cover" />
        ) : (
          <Camera aria-hidden />
        )}
      </span>
      <Button
        type="button"
        variant="neutral"
        size="touch"
        className="min-w-0 flex-1 px-3"
        loading={preparing}
        disabled={disabled}
        aria-label="Schimbă poza bonului"
        onClick={onPick}
      >
        Schimbă
      </Button>
      <Button
        type="button"
        variant="quiet"
        size="touch"
        className="min-w-0 flex-1 px-3"
        disabled={disabled || preparing}
        aria-label="Scoate poza bonului"
        onClick={onRemove}
      >
        Scoate
      </Button>
    </div>
  )
}

/** Pastilă schimbabilă: arată valoarea aleasă și deschide alegerea ei. */
function Pastila({
  icon,
  label,
  value,
  placeholder,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  value: string | null
  placeholder?: string
  onClick: () => void
}) {
  const missing = !value
  return (
    <Button
      type="button"
      variant="neutral"
      size="touch"
      aria-label={missing ? `${label}: ${placeholder ?? 'nealeasă'}` : `${label}: ${value} — schimbă`}
      onClick={onClick}
      className={cn('min-w-0 justify-start px-3', missing && 'border-primary text-primary')}
    >
      {icon}
      <span className="truncate">{value ?? placeholder}</span>
    </Button>
  )
}

function DetaliiChoice({
  furnizor,
  descriere,
  suppliers,
  onDone,
}: {
  furnizor: string
  descriere: string
  suppliers: readonly string[]
  onDone: (furnizor: string, descriere: string) => void
}) {
  const [furnizorText, setFurnizorText] = useState(furnizor)
  const [descriereText, setDescriereText] = useState(descriere)

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault()
        onDone(furnizorText.trim(), descriereText.trim())
      }}
    >
      <StepFormTitle>De la cine și ce?</StepFormTitle>
      <BigInput
        label="Furnizor (opțional)"
        value={furnizorText}
        onChange={(event) => setFurnizorText(event.target.value)}
        autoComplete="off"
        enterKeyHint="next"
        maxLength={120}
        placeholder="ex. Agro Suceava"
      />
      {suppliers.length > 0 ? (
        <div className="flex flex-wrap gap-2" aria-label="Furnizori folosiți des">
          {suppliers.map((supplier) => (
            <Button key={supplier} type="button" variant="neutral" size="touch" onClick={() => setFurnizorText(supplier)}>
              {supplier}
            </Button>
          ))}
        </div>
      ) : null}
      <BigInput
        label="Ce ai cumpărat (opțional)"
        value={descriereText}
        onChange={(event) => setDescriereText(event.target.value)}
        autoComplete="off"
        enterKeyHint="done"
        maxLength={200}
        placeholder="ex. 200 de caserole"
      />
      {/* Sub câmpuri, nu în zona de jos: acolo l-ar acoperi tastatura telefonului. */}
      <Button type="submit" variant="primary" size="touch-lg" className="w-full">
        Gata
      </Button>
    </form>
  )
}
