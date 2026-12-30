'use client'

/**
 * „Factura din poză” (promptul 45, §1): Poza → Verifică → Gata. Ce citește AI-ul e doar o propunere: nimic nu se scrie
 * până nu e complet fiecare rând și omul apasă „Salvează”.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Camera, ImageUp, NotebookPen } from 'lucide-react'

import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import {
  BigInput,
  Button,
  CalendarPanel,
  ListRow,
  Notice,
  StatusPill,
  StepForm,
  StepFormTitle,
  SuccessScreen,
  ToggleRow,
  adaptiv,
  longDayRo,
  useStepForm,
  kitTextAdaptiv as kitText,
} from '@/components/kit'
import { CampuriDocument, PlatitCu } from '@/components/registru/CampuriPlata'
import { BON_UNREADABLE_MESSAGE, prepareBonImage } from '@/lib/bonuri'
import { diferentaFataDeTotal } from '@/lib/factura/bani'
import { citesteFactura } from '@/lib/factura/citeste'
import {
  cantitateRand,
  cheltuieliDinRanduri,
  dataDocument,
  DOCUMENT_DIN_FEL,
  monedaStraina,
  ordoneazaRanduri,
  problemeRand,
  randuriDinFactura,
  sumaRandurilor,
  textProblema,
  type ProdusFacturaDePotrivit,
  type RandVerificare,
} from '@/lib/factura/randuri'
import type { FacturaCitita } from '@/lib/factura/schema'
import { formatLei } from '@/lib/format-ro'
import { cereConfirmare } from '@/lib/magazie/praguri'
import { formatCantitateStoc, type UnitateStoc } from '@/lib/magazie/unitati'
import { queryKeys } from '@/lib/query-keys'
import { ETICHETA_DOCUMENT, type DocumentTip, type MetodaPlata } from '@/lib/rapoarte/registru'
import { useSchemaFeatures } from '@/lib/schema-features'
import { facturaDejaNotata, salveazaFactura } from '@/lib/supabase/queries/factura'
import { getMagazieStoc, MagazieIndisponibilaError, MAGAZIE_INDISPONIBILA } from '@/lib/supabase/queries/magazie'
import { getProduseFitosanitare } from '@/lib/supabase/queries/tratamente'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'
import { hapticError, hapticSuccess } from '@/lib/utils/haptic'
import { cn } from '@/lib/utils'

import { RandFacturaEditor, type VedereRand } from './RandFacturaEditor'

const STEPS = ['poza', 'verifica'] as const
const NETWORK_ERROR = /failed to fetch|networkerror|network request failed|load failed|fetch failed/i

type Vedere = null | 'antet' | 'data' | 'renunta' | 'sigur' | 'dublura'
type Poza = { blob: Blob; previewUrl: string } | null

export interface FacturaCititaDeja {
  factura: FacturaCitita
  poza: Blob | null
}

export interface FacturaDinPozaFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  todayIso: string
  /** Din Cheltuieli („Pune și în Magazie”): documentul e deja citit, se pornește de la verificare. */
  initial?: FacturaCititaDeja | null
  /** „Completez de mână”: formularul obișnuit, cu poza păstrată. */
  onDeMana?: (poza: Blob | null) => void
}

interface Antet {
  furnizor: string
  data: string | null
  numar: string
  documentTip: DocumentTip | null
}

const antetDin = (factura: FacturaCitita, azi: string): Antet => ({
  furnizor: factura.furnizor?.trim() ?? '',
  data: dataDocument(factura.data, azi),
  numar: factura.numar?.trim() ?? '',
  documentTip: DOCUMENT_DIN_FEL[factura.fel],
})

function mesajEroare(error: unknown): string {
  const message = (error as { userMessage?: string } | null)?.userMessage || (error instanceof Error ? error.message : String(error ?? ''))
  if (NETWORK_ERROR.test(message)) return 'Nu există conexiune la internet. Când revine, apasă din nou „Salvează”: nu se dublează.'
  return message || 'Nu s-a salvat. Încearcă din nou.'
}

export function FacturaDinPozaForm({ open, onOpenChange, todayIso, initial = null, onDeMana }: FacturaDinPozaFormProps) {
  const queryClient = useQueryClient()
  const { memberRole } = useDashboardAuth()
  const { registruIncasari } = useSchemaFeatures()
  const esteProprietar = memberRole !== 'operator'
  const esteDesktop = useEsteDesktop()
  const form = useStepForm({ steps: STEPS, open, initialStep: initial ? 'verifica' : undefined, analytics: { moduleName: 'magazie', formular: 'factura_din_poza' } })

  const catalogQuery = useQuery({ queryKey: queryKeys.produseFitosanitare, queryFn: getProduseFitosanitare, staleTime: 5 * 60_000, enabled: open })
  const stocQuery = useQuery({
    queryKey: queryKeys.magazieStoc,
    queryFn: getMagazieStoc,
    staleTime: 30_000,
    enabled: open,
    retry: (n, error) => !(error instanceof MagazieIndisponibilaError) && n < 1,
  })
  const catalog = useMemo(() => catalogQuery.data ?? [], [catalogQuery.data])
  const stoc = useMemo(() => stocQuery.data ?? [], [stocQuery.data])
  const listeGata = catalogQuery.data !== undefined && stocQuery.data !== undefined
  const stocUnitati = useMemo(() => new Map<string, UnitateStoc>(stoc.map((rand) => [rand.produs_id, rand.unitate])), [stoc])

  const [poza, setPoza] = useState<Poza>(null)
  const [citind, setCitind] = useState(false)
  const [eroare, setEroare] = useState<string | null>(null)
  const [factura, setFactura] = useState<FacturaCitita | null>(null)
  const [randuri, setRanduri] = useState<RandVerificare[] | null>(null)
  const [antet, setAntet] = useState<Antet>({ furnizor: '', data: null, numar: '', documentTip: null })
  const [metoda, setMetoda] = useState<MetodaPlata | null>(null)
  const [treceLaCheltuieli, setTreceLaCheltuieli] = useState(true)
  const [acceptaSuma, setAcceptaSuma] = useState(false)
  const [ales, setAles] = useState<number | null>(null)
  const [vedereRand, setVedereRand] = useState<VedereRand>(null)
  const [vedere, setVedere] = useState<Vedere>(null)
  const [dubluraZi, setDubluraZi] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const galerieRef = useRef<HTMLInputElement>(null)

  // ─── Reset la o cheie nouă ───
  const [sessionKey, setSessionKey] = useState<string | null>(null)
  if (!open && sessionKey !== null) setSessionKey(null)
  if (open && sessionKey !== form.clientSyncId) {
    setSessionKey(form.clientSyncId)
    setPoza(initial?.poza ? { blob: initial.poza, previewUrl: '' } : null)
    setCitind(false)
    setEroare(null)
    setFactura(initial?.factura ?? null)
    setRanduri(null)
    setAntet(initial ? antetDin(initial.factura, todayIso) : { furnizor: '', data: null, numar: '', documentTip: null })
    setMetoda(null)
    setTreceLaCheltuieli(true)
    setAcceptaSuma(false)
    setAles(null)
    setVedereRand(null)
    setVedere(null)
    setDubluraZi(null)
    setSaving(false)
    setSaveError(null)
    setSaved(null)
  }

  // Rândurile se potrivesc abia când catalogul și Magazia sunt încărcate.
  if (open && factura && randuri === null && listeGata) {
    const inStoc = new Map(stoc.map((rand) => [rand.produs_id, rand]))
    const produse: ProdusFacturaDePotrivit[] = catalog.map((produs) => ({
      id: produs.id,
      nume: produs.nume_comercial,
      tip: produs.tip,
      inMagazie: inStoc.has(produs.id),
      unitate: inStoc.get(produs.id)?.unitate,
    }))
    const dinCatalog = new Set(catalog.map((produs) => produs.id))
    for (const rand of stoc) {
      if (!dinCatalog.has(rand.produs_id)) produse.push({ id: rand.produs_id, nume: rand.nume, tip: rand.tip ?? 'altul', inMagazie: true, unitate: rand.unitate })
    }
    // Operatorul nu are bani: rândurile doar de cheltuială (transport, reducere) nu-l privesc.
    setRanduri(randuriDinFactura(factura, produse).filter((rand) => esteProprietar || !rand.doarCheltuiala))
  }

  const liveKeyRef = useRef<string | null>(null)
  useEffect(() => {
    liveKeyRef.current = open ? form.clientSyncId : null
  }, [open, form.clientSyncId])

  const previewUrl = poza?.previewUrl || null
  useEffect(() => {
    if (!previewUrl) return
    return () => URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  const cuBani = esteProprietar && treceLaCheltuieli
  const lista = randuri ?? []
  const pastrate = lista.filter((rand) => !rand.scos)
  const scoase = lista.filter((rand) => rand.scos)
  const deCompletat = pastrate.filter((rand) => problemeRand(rand, { cuBani }).length > 0).length
  const produse = pastrate.filter((rand) => !rand.doarCheltuiala)
  const suma = sumaRandurilor(lista)
  const diferenta = cuBani && factura ? diferentaFataDeTotal(factura.total, suma) : null
  const areCeSalva = produse.length > 0 || (cuBani && pastrate.some((rand) => (rand.pret ?? 0) > 0))
  const canSave = areCeSalva && deCompletat === 0 && antet.data !== null && (diferenta === null || acceptaSuma) && !saving
  const randAles = ales === null ? null : (lista.find((rand) => rand.poz === ales) ?? null)

  const schimbaRand = (nou: RandVerificare) => {
    setRanduri((vechi) => (vechi ?? []).map((rand) => (rand.poz === nou.poz ? nou : rand)))
    setAcceptaSuma(false)
  }

  const citeste = async (blob: Blob) => {
    const key = form.clientSyncId
    setCitind(true)
    setEroare(null)
    const rezultat = await citesteFactura(blob)
    if (liveKeyRef.current !== key) return
    setCitind(false)
    if (!rezultat.ok) {
      setEroare(rezultat.mesaj)
      return
    }
    setFactura(rezultat.factura)
    setRanduri(null)
    setAntet(antetDin(rezultat.factura, todayIso))
    form.next()
  }

  const onPozaAleasa = async (file: File | undefined) => {
    if (!file) return
    const key = form.clientSyncId
    setCitind(true)
    setEroare(null)
    let blob: Blob
    try {
      blob = await prepareBonImage(file)
    } catch {
      if (liveKeyRef.current !== key) return
      setCitind(false)
      setEroare(BON_UNREADABLE_MESSAGE)
      return
    }
    if (liveKeyRef.current !== key) return
    setPoza({ blob, previewUrl: URL.createObjectURL(blob) })
    await citeste(blob)
  }

  const save = async (confirmat: { cantitati?: boolean; dublura?: boolean } = {}) => {
    if (!canSave || !antet.data) return
    const maiSunt = produse.some((rand) => {
      const cantitate = cantitateRand(rand)
      return 'cantitate' in cantitate && cereConfirmare(cantitate.cantitate, rand.unitate)
    })
    if (!confirmat.cantitati && maiSunt) {
      setVedere('sigur')
      return
    }
    setVedere(null)
    const key = form.clientSyncId
    setSaving(true)
    setSaveError(null)
    try {
      if (cuBani && registruIncasari && !confirmat.dublura) {
        const zi = await facturaDejaNotata({ numar: antet.numar, furnizor: antet.furnizor || null, cheie: key })
        if (liveKeyRef.current !== key) return
        if (zi) {
          setSaving(false)
          setDubluraZi(zi)
          setVedere('dublura')
          return
        }
      }
      const rezultat = await salveazaFactura({
        cheie: key,
        randuri: lista,
        furnizor: antet.furnizor.trim() || null,
        data: antet.data,
        numar: antet.numar.trim() || null,
        documentTip: antet.documentTip,
        metoda,
        poza: esteProprietar ? (poza?.blob ?? null) : null,
        treceLaCheltuieli: cuBani,
        esteProprietar,
        cuDocument: registruIncasari,
      })
      void queryClient.invalidateQueries({ queryKey: queryKeys.magazie })
      void queryClient.invalidateQueries({ queryKey: queryKeys.produseFitosanitare })
      if (rezultat.cheltuieli > 0) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.cheltuieli })
        void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard })
      }
      hapticSuccess()
      if (liveKeyRef.current !== key) return
      setSaving(false)
      setSaved(
        [
          rezultat.produse === 1 ? 'un produs în magazie' : rezultat.produse > 1 ? `${rezultat.produse} produse în magazie` : null,
          rezultat.cheltuieli > 0 ? `trecut la cheltuieli (${formatLei(rezultat.lei)})` : null,
        ]
          .filter(Boolean)
          .join(' · '),
      )
      form.markSuccess({ din: 'poza', randuri: pastrate.length, cheltuieli: rezultat.cheltuieli })
    } catch (error) {
      hapticError()
      if (liveKeyRef.current !== key) return
      setSaving(false)
      setSaveError(mesajEroare(error))
      form.markFailed()
    }
  }

  const close = () => onOpenChange(false)
  const closeGuard = () => {
    if (form.done) return false
    if (saving) return true
    if (!factura) return false
    setAles(null)
    setVedereRand(null)
    setVedere('renunta')
    return true
  }
  const handleBack = () => {
    if (vedereRand) {
      setVedereRand(null)
      return true
    }
    if (ales !== null) {
      setAles(null)
      return true
    }
    if (vedere) {
      setVedere(null)
      return true
    }
    // Documentul citit nu se mai citește o dată dintr-o apăsare pe „înapoi”.
    if (factura) {
      setVedere('renunta')
      return true
    }
    return false
  }

  const centrat = (titlu: string, text: React.ReactNode, butoane: React.ReactNode) => (
    <div className="flex min-h-full flex-col justify-center gap-3 py-6 text-center">
      <StepFormTitle>{titlu}</StepFormTitle>
      <p className={cn('break-words text-fg-muted', kitText.base)}>{text}</p>
      <div className="mt-3 flex flex-col gap-2.5">{butoane}</div>
    </div>
  )

  const pasPoza = (
    <div className="space-y-4">
      <StepFormTitle>{esteDesktop ? 'Alege poza facturii' : 'Fă poză facturii'}</StepFormTitle>
      <p className={cn('text-fg-muted', kitText.secondary)}>O pagină pe poză: factură, bon sau chitanță. Verifici fiecare rând înainte de salvare.</p>
      {previewUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- previzualizare din `blob:`
        <img src={previewUrl} alt="Poza documentului" className="mx-auto max-h-56 rounded-box border border-border object-contain" />
      ) : null}
      {citind ? (
        <p role="status" className={cn('text-center font-semibold text-fg', kitText.base)}>
          Se citește… (cel mult jumătate de minut)
        </p>
      ) : (
        <div className="flex flex-col gap-2.5">
          {eroare ? (
            <Notice tone="danger" title={eroare}>
              {poza && onDeMana ? 'Poza rămâne: o poți completa de mână.' : null}
            </Notice>
          ) : null}
          {eroare && poza ? (
            <Button type="button" variant="primary" size="touch-lg" className="w-full" onClick={() => void citeste(poza.blob)}>
              Încearcă din nou
            </Button>
          ) : null}
          {!esteDesktop ? (
            <Button type="button" variant={eroare ? 'neutral' : 'primary'} size="touch-lg" className="w-full" onClick={() => cameraRef.current?.click()}>
              <Camera aria-hidden />
              {poza ? 'Fă altă poză' : 'Fă poză'}
            </Button>
          ) : null}
          <Button
            type="button"
            variant={!esteDesktop || eroare ? 'neutral' : 'primary'}
            size="touch-lg"
            className="w-full"
            onClick={() => galerieRef.current?.click()}
          >
            <ImageUp aria-hidden />
            {esteDesktop ? 'Alege fișierul' : 'Alege din galerie'}
          </Button>
          {onDeMana ? (
            <Button type="button" variant="quiet" size="touch" className="w-full" onClick={() => onDeMana(poza?.blob ?? null)}>
              Completez de mână
            </Button>
          ) : null}
        </div>
      )}
      {[
        { ref: cameraRef, capture: 'environment' as const },
        { ref: galerieRef, capture: undefined },
      ].map((input, index) => (
        <input
          key={index}
          ref={input.ref}
          type="file"
          accept="image/*"
          capture={input.capture}
          hidden
          tabIndex={-1}
          aria-hidden
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            void onPozaAleasa(file)
          }}
        />
      ))}
    </div>
  )

  const randLista = (rand: RandVerificare) => {
    const probleme = problemeRand(rand, { cuBani })
    const cantitate = cantitateRand(rand)
    const valori = [
      !rand.doarCheltuiala && 'cantitate' in cantitate ? formatCantitateStoc(cantitate.cantitate, rand.unitate, true) : null,
      esteProprietar && rand.pret !== null ? formatLei(rand.pret) : null,
      rand.doarCheltuiala ? `doar cheltuială · ${rand.categorie}` : null,
    ]
      .filter(Boolean)
      .join(' · ')
    const titlu = rand.doarCheltuiala ? rand.denumire : (rand.produs?.nume ?? 'Alege produsul')
    return (
      <li key={rand.poz}>
        <ListRow
          avatar={false}
          title={titlu}
          detail={
            <span className="flex flex-col">
              {titlu === rand.denumire ? null : <span>{rand.denumire}</span>}
              {valori ? <span className="font-bold text-fg">{valori}</span> : null}
              {probleme.length > 0 ? <span className="text-warning-text">{probleme.map((problema) => textProblema(problema, rand.unitate)).join(', ')}</span> : null}
            </span>
          }
          trailing={probleme.length > 0 ? <StatusPill tone="warning">De completat</StatusPill> : rand.produs && rand.produs.id === null ? <StatusPill tone="info">nou</StatusPill> : null}
          onClick={() => setAles(rand.poz)}
        />
      </li>
    )
  }

  const rezumatAntet = [
    antet.furnizor || 'Fără furnizor',
    antet.data ? longDayRo(antet.data) : 'fără dată',
    [antet.documentTip ? ETICHETA_DOCUMENT[antet.documentTip] : null, antet.numar || null].filter(Boolean).join(' ') || null,
  ]
    .filter(Boolean)
    .join(' · ')
  const cheltuieli = cuBani ? cheltuieliDinRanduri(lista, form.clientSyncId, antet.numar || null) : []
  const straina = monedaStraina(factura?.moneda ?? null)

  const pasVerifica = !factura ? null : stocQuery.error instanceof MagazieIndisponibilaError ? (
    <Notice tone="warning" title={MAGAZIE_INDISPONIBILA} />
  ) : randuri === null ? (
    catalogQuery.isError || stocQuery.isError ? (
      <Notice
        tone="danger"
        title="Nu am putut încărca produsele."
        action={
          <Button
            type="button"
            variant="neutral"
            size="touch"
            onClick={() => {
              void catalogQuery.refetch()
              void stocQuery.refetch()
            }}
          >
            Încearcă din nou
          </Button>
        }
      />
    ) : (
      <p role="status" className={cn('py-6 text-center text-fg-muted', kitText.base)}>
        Se potrivesc produsele…
      </p>
    )
  ) : (
    <div className="space-y-3">
      {saveError ? (
        <Notice tone="danger" title="Nu s-a salvat">
          {saveError}
        </Notice>
      ) : null}
      {straina ? (
        <Notice tone="warning" title={`Documentul e în ${straina}.`}>
          Scrie sumele în lei: nu le convertesc.
        </Notice>
      ) : null}
      <Button type="button" variant="neutral" size="touch" className={cn('h-auto min-h-touch w-full min-w-0 justify-start whitespace-normal px-3 py-2 text-left', adaptiv.control)} aria-label={`Documentul: ${rezumatAntet}. Schimbă`} onClick={() => setVedere('antet')}>
        <NotebookPen aria-hidden />
        <span className="min-w-0 break-words">{rezumatAntet}</span>
      </Button>
      {antet.data === null ? (
        <Notice
          tone="warning"
          title="Alege data de pe document."
          action={
            <Button type="button" variant="neutral" size="touch" onClick={() => setVedere('data')}>
              Alege data
            </Button>
          }
        />
      ) : null}

      {pastrate.length === 0 ? <p className={cn('px-1 text-fg-muted', kitText.secondary)}>Niciun rând de salvat.</p> : null}
      <ul className="space-y-2" aria-label="Rândurile documentului">
        {ordoneazaRanduri(pastrate, { cuBani }).map(randLista)}
      </ul>
      {scoase.length > 0 ? (
        <ul className="space-y-2" aria-label="Rânduri scoase">
          {scoase.map((rand) => (
            <li key={rand.poz} className="flex items-center justify-between gap-2">
              <span className={cn('min-w-0 flex-1 break-words text-fg-muted line-through', kitText.secondary)}>{rand.denumire}</span>
              <Button type="button" variant="quiet" size="touch" onClick={() => schimbaRand({ ...rand, scos: false })}>
                Pune la loc
              </Button>
            </li>
          ))}
        </ul>
      ) : null}

      {esteProprietar ? (
        <>
          <div className="rounded-box border border-border bg-surface-muted px-4 py-3">
            <p className={cn('flex justify-between gap-2 text-fg-muted', kitText.secondary)}>
              <span>Total pe document</span>
              <span className="font-bold text-fg">{factura.total === null ? 'necitit' : formatLei(factura.total)}</span>
            </p>
            <p className={cn('flex justify-between gap-2 text-fg-muted', kitText.secondary)}>
              <span>Suma rândurilor</span>
              <span className="font-bold text-fg">{formatLei(suma)}</span>
            </p>
          </div>
          {factura.total === null ? <Notice tone="info" title="Documentul nu are total citit: verifică sumele de pe rânduri." /> : null}
          {diferenta !== null && !acceptaSuma ? (
            <Notice
              tone="warning"
              title={`Totalul și rândurile diferă cu ${formatLei(Math.abs(diferenta))}.`}
              action={
                <span className="flex flex-wrap gap-2">
                  <Button type="button" variant="neutral" size="touch" disabled={pastrate.length === 0} onClick={() => setAles(ordoneazaRanduri(pastrate, { cuBani })[0]?.poz ?? null)}>
                    Corectează rândurile
                  </Button>
                  <Button type="button" variant="neutral" size="touch" onClick={() => setAcceptaSuma(true)}>
                    Salvează cu suma rândurilor
                  </Button>
                </span>
              }
            />
          ) : null}
          <ToggleRow
            title="Trece și la cheltuieli"
            subtitle={
              cheltuieli.length > 0
                ? cheltuieli.map((cheltuiala) => `${cheltuiala.categorie} ${formatLei(cheltuiala.suma)}`).join(' · ')
                : 'fără cheltuială'
            }
            checked={treceLaCheltuieli}
            onCheckedChange={setTreceLaCheltuieli}
          />
          {treceLaCheltuieli && registruIncasari ? <PlatitCu value={metoda} onChange={setMetoda} /> : null}
        </>
      ) : null}
    </div>
  )

  let content: React.ReactNode
  let stepLabel: string | undefined
  if (vedere === 'renunta') {
    stepLabel = 'Nesalvat'
    content = centrat(
      'Renunți la factură?',
      'Ce s-a citit nu a fost salvat.',
      <>
        <Button type="button" variant="primary" size="touch-lg" className="w-full" onClick={() => setVedere(null)}>
          Continuă
        </Button>
        <Button type="button" variant="neutral" size="touch-lg" className="w-full" onClick={close}>
          Renunță
        </Button>
      </>,
    )
  } else if (vedere === 'sigur') {
    stepLabel = 'Verifică'
    content = centrat(
      'Sigur?',
      `Intră în magazie mai mult decât se cumpără de obicei: ${produse
        .flatMap((rand) => {
          const cantitate = cantitateRand(rand)
          return 'cantitate' in cantitate && cereConfirmare(cantitate.cantitate, rand.unitate)
            ? [`${formatCantitateStoc(cantitate.cantitate, rand.unitate, true)} de ${rand.produs?.nume ?? rand.denumire}`]
            : []
        })
        .join(', ')}.`,
      <>
        <Button type="button" variant="primary" size="touch-lg" className="w-full" loading={saving} onClick={() => void save({ cantitati: true })}>
          Da, salvez
        </Button>
        <Button type="button" variant="neutral" size="touch-lg" className="w-full" onClick={() => setVedere(null)}>
          Corectez
        </Button>
      </>,
    )
  } else if (vedere === 'dublura') {
    stepLabel = 'Verifică'
    content = centrat(
      'Factura pare notată deja',
      `Factura ${antet.numar} e deja notată pe ${dubluraZi ? longDayRo(dubluraZi) : 'altă zi'}.`,
      <>
        <Button type="button" variant="primary" size="touch-lg" className="w-full" onClick={() => setVedere(null)}>
          Nu o salva încă
        </Button>
        <Button type="button" variant="neutral" size="touch-lg" className="w-full" loading={saving} onClick={() => void save({ cantitati: true, dublura: true })}>
          Salvează oricum
        </Button>
      </>,
    )
  } else if (vedere === 'data') {
    stepLabel = 'Data'
    content = (
      <div className="space-y-4">
        <StepFormTitle>Ce zi e pe document?</StepFormTitle>
        <CalendarPanel
          value={antet.data ?? todayIso}
          onChange={(iso) => {
            setAntet((vechi) => ({ ...vechi, data: iso }))
            setVedere(null)
          }}
          max={todayIso}
          shortcuts={[{ label: 'Azi', value: todayIso }]}
        />
      </div>
    )
  } else if (vedere === 'antet') {
    stepLabel = 'Documentul'
    content = (
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          setVedere(null)
        }}
      >
        <StepFormTitle>Documentul</StepFormTitle>
        <BigInput label="Furnizor" value={antet.furnizor} onChange={(event) => setAntet((vechi) => ({ ...vechi, furnizor: event.target.value }))} autoComplete="off" maxLength={120} />
        <Button type="button" variant="neutral" size="touch" className="w-full" onClick={() => setVedere('data')}>
          {antet.data ? `Data: ${longDayRo(antet.data)}` : 'Alege data'}
        </Button>
        <CampuriDocument value={{ tip: antet.documentTip, nr: antet.numar }} onChange={(document) => setAntet((vechi) => ({ ...vechi, documentTip: document.tip, numar: document.nr }))} />
        <Button type="submit" variant="primary" size="touch-lg" className="w-full">
          Gata
        </Button>
      </form>
    )
  } else if (randAles) {
    stepLabel = 'Rândul'
    content = (
      <RandFacturaEditor
        key={randAles.poz}
        rand={randAles}
        catalog={catalog}
        stocUnitati={stocUnitati}
        cuBani={cuBani}
        esteProprietar={esteProprietar}
        vedere={vedereRand}
        onVedere={setVedereRand}
        onSchimba={schimbaRand}
        onGata={() => setAles(null)}
      />
    )
  } else {
    content = form.stepKey === 'poza' ? pasPoza : pasVerifica
  }

  const peLista = form.stepKey === 'verifica' && vedere === null && ales === null && randuri !== null

  return (
    <StepForm
      form={form}
      open={open}
      onOpenChange={onOpenChange}
      closeGuard={closeGuard}
      title="Factura din poză"
      description="Fă poză documentului, verifică rândurile și salvează."
      stepLabel={stepLabel}
      onBack={handleBack}
      footer={
        peLista
          ? {
              primary: {
                label: saving
                  ? 'Se salvează…'
                  : deCompletat > 0
                    ? `${deCompletat === 1 ? 'Un rând' : `${deCompletat} rânduri`} de completat`
                    : produse.length === 0
                      ? 'Salvează cheltuiala'
                      : `Salvează (${produse.length === 1 ? 'un produs' : `${produse.length} produse`})`,
                onClick: () => void save(),
                loading: saving,
                disabled: !canSave,
              },
            }
          : null
      }
      success={
        saved !== null ? (
          <SuccessScreen
            title="Salvat"
            description={saved}
            primaryAction={{ label: 'Gata', onClick: close }}
            secondaryAction={initial ? undefined : { label: 'Încă o factură', onClick: () => form.restart() }}
          />
        ) : undefined
      }
    >
      {content}
    </StepForm>
  )
}
