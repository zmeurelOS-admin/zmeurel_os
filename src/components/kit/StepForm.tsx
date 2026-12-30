'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { trackEvent } from '@/lib/analytics/trackEvent'
import { generateClientId } from '@/lib/offline/generateClientId'
import { semnaleazaSalvare } from '@/lib/pwa/instalare'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'
import { cn } from '@/lib/utils'

import {
  createFormLifecycle,
  createSession,
  navBack,
  navCanGoBack,
  navGoTo,
  navNext,
  stepLabelRo,
  stepProgressPercent,
  type StepFormSession,
  type StepNavConfig,
} from './lib/step-form'
import { adaptiv, kitTextAdaptiv } from './desktop/adaptiv'
import { useFormularExtern } from './formular-extern'

// ─── Hook ──────────────────────────────────────────────────────────────────────

/** Leagă evenimentele unei deschideri; separat de cheia de idempotență, care ajunge în bază. */
const idDeschidere = () => Math.random().toString(36).slice(2, 12)

/** Citit la deschidere, nu din `useEsteDesktop`: un formular deschis din adresă se deschide înainte să se afle ecranul. */
const esteEcranDesktop = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(min-width: 1024px)').matches)

export interface UseStepFormOptions {
  /** Cheile pașilor, în ordine. Lista se poate schimba între randări (pași care depind de răspunsuri). */
  steps: readonly string[]
  open: boolean
  /** Cheia pasului de recapitulare, dacă există. Nu se numără în „Pasul x din y”. */
  summaryKey?: string
  /** Pasul de pornire la deschidere (ex. recapitularea, la editare). Implicit primul. */
  initialStep?: string
  /** La `edit` nu se trimit evenimente de analytics, iar eticheta e „Editare”. */
  mode?: 'create' | 'edit'
  /** Modulul pentru ciclul `open_create_form` → `create_success` / `create_failed` / `form_abandoned`. `false` = fără. */
  /** `formular` numește formularul când mai multe folosesc același modul (rapoartele de abandon, promptul 50). */
  analytics?: { moduleName: string; formular?: string } | false
}

export interface StepFormApi {
  stepKey: string
  index: number
  /** Câți pași se numără (fără recapitulare). */
  count: number
  isSummary: boolean
  canGoBack: boolean
  /** Salvarea a reușit (după `markSuccess`). */
  done: boolean
  /** „Pasul x din y”, „Verificare” sau „Editare”. */
  label: string
  /** 0–100. */
  progress: number
  /**
   * Cheia de idempotență a înregistrării (`client_sync_id`). Aceeași cât e deschis formularul, inclusiv
   * la reîncercarea după eroare; alta la `restart` și la următoarea deschidere.
   */
  clientSyncId: string
  next: () => void
  back: () => void
  goTo: (key: string) => void
  /** Deschide un pas din recapitulare; „mai departe” și „înapoi” se întorc în recapitulare. */
  editFromSummary: (key: string) => void
  /** Salvarea a reușit: trimite `create_success` și trece pe ecranul de reușită. */
  markSuccess: (metadata?: Record<string, unknown>) => void
  /** Salvarea a eșuat: trimite `create_failed`. Formularul rămâne pe loc, cu aceeași cheie de idempotență. */
  markFailed: (metadata?: Record<string, unknown>) => void
  /** Desktop, pe o singură pagină: secțiunea atinsă e „pasul” la care a ajuns omul (promptul 50). */
  atinge: (key: string) => void
  /** Începe încă o înregistrare fără să închidă formularul (ex. „Salvează + următorul”). */
  restart: () => void
}

/**
 * Starea unui formular pe pași: navigarea, resetul la deschidere, ciclul de analytics și cheia de idempotență.
 * Modulul scrie doar conținutul pașilor și salvarea.
 */
export function useStepForm({
  steps,
  open,
  summaryKey,
  initialStep,
  mode = 'create',
  analytics = false,
}: UseStepFormOptions): StepFormApi {
  const config: StepNavConfig = { steps, summaryKey }

  // Cheia dată din afară (promptul 45) ține cât e deschis formularul; altfel una nouă la fiecare deschidere.
  const extern = useFormularExtern()
  const cheieDeschidere = extern ? () => extern.cheie : generateClientId

  const [session, setSession] = useState<StepFormSession>(() => createSession(open, cheieDeschidere, config, initialStep))

  // La fiecare deschidere pornim de la zero (reset în timpul randării, fără effect).
  // La închidere păstrăm pasul, ca să nu sară conținutul cât se animă ieșirea.
  if (session.open !== open) {
    setSession(open ? createSession(true, cheieDeschidere, config, initialStep) : { ...session, open: false })
  }

  const [lifecycle] = useState(() => createFormLifecycle(trackEvent, idDeschidere))
  const moduleName = mode === 'create' && analytics ? analytics.moduleName : null
  const formular = analytics ? analytics.formular : undefined

  const index = Math.min(session.nav.index, Math.max(steps.length - 1, 0))
  const nav = { ...session.nav, index }
  const stepKey = steps[index] ?? ''

  const stepKeyRef = useRef(stepKey)
  useEffect(() => {
    stepKeyRef.current = stepKey
  }, [stepKey])

  const pendingClose = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (pendingClose.current) {
      clearTimeout(pendingClose.current)
      pendingClose.current = null
    }
    if (open) lifecycle.opened(moduleName, { formular, ecran: esteEcranDesktop() ? 'desktop' : 'telefon', step: stepKeyRef.current })
    else lifecycle.closed()

    return () => {
      // Demontare cu formularul deschis = renunțare. Amânată un tick, ca remontarea din StrictMode să o anuleze.
      pendingClose.current = setTimeout(() => lifecycle.closed(), 0)
    }
  }, [open, lifecycle, moduleName, formular])

  // După efectul de deschidere: primul pas e deja trecut în `open_create_form`.
  useEffect(() => {
    if (open) lifecycle.step(stepKey)
  }, [open, stepKey, lifecycle])

  const isSummary = Boolean(summaryKey) && stepKey === summaryKey

  return {
    stepKey,
    index,
    count: summaryKey && steps.includes(summaryKey) ? steps.length - 1 : steps.length,
    isSummary,
    canGoBack: !session.done && (mode === 'edit' && summaryKey ? !isSummary : navCanGoBack(nav)),
    done: session.done,
    label: session.done ? '' : mode === 'edit' ? 'Editare' : stepLabelRo(nav, config),
    progress: stepProgressPercent(nav, config, session.done),
    clientSyncId: session.clientSyncId,
    next: () => setSession((prev) => ({ ...prev, nav: navNext(prev.nav, config) })),
    back: () =>
      setSession((prev) => ({
        ...prev,
        // La editare, orice pas se întoarce în recapitulare.
        nav:
          mode === 'edit' && summaryKey
            ? navGoTo(prev.nav, config, summaryKey)
            : navBack(prev.nav, config),
      })),
    goTo: (key) => setSession((prev) => ({ ...prev, nav: navGoTo(prev.nav, config, key) })),
    editFromSummary: (key) => setSession((prev) => ({ ...prev, nav: navGoTo(prev.nav, config, key, true) })),
    markSuccess: (metadata) => {
      lifecycle.succeeded(metadata)
      // Prima salvare deschide invitația de instalare din Acasă (promptul 34, §4).
      semnaleazaSalvare()
      if (extern && session.clientSyncId === extern.cheie) extern.onSalvat()
      setSession((prev) => ({ ...prev, done: true }))
    },
    markFailed: (metadata) => lifecycle.failed(metadata),
    atinge: (key) => lifecycle.step(key),
    restart: () => {
      lifecycle.restarted(initialStep ?? steps[0])
      setSession(createSession(true, generateClientId, config, initialStep))
    },
  }
}

// ─── Carcasa ───────────────────────────────────────────────────────────────────

export interface StepFormFooterAction {
  label: ReactNode
  onClick: () => void
  disabled?: boolean
  loading?: boolean
  icon?: ReactNode
}

export interface StepFormFooter {
  /** Butonul principal (56 px). */
  primary: StepFormFooterAction
  /** Al doilea buton, sub cel principal (ex. „Salvează + următorul”). */
  secondary?: StepFormFooterAction
}

/** Un pas arătat ca secțiune pe o singură pagină (desktop, promptul 35, §9). */
export interface SectiuneFormular {
  /** Cheia pasului (din `steps`). */
  key: string
  titlu: ReactNode
  /** Conținutul pasului: aceleași componente ca pe telefon. */
  continut: ReactNode
  /** Pasul e completat; „Salvează” e activ doar când toate sunt gata. Implicit da. */
  gata?: boolean
}

export interface StepFormFrameProps {
  form: StepFormApi
  onClose: () => void
  /** Înlocuiește eticheta implicită („Pasul x din y”). */
  stepLabel?: string
  /** Butoanele de jos pentru pasul curent. Fără `footer`, zona de jos dispare (pași care merg mai departe la alegere). */
  footer?: StepFormFooter | null
  /**
   * Zonă fixă între conținut și butoane, mereu vizibilă (ex. `NumericKeypad`).
   * Conținutul de deasupra se derulează; tastatura nu iese din ecran pe telefoanele scunde.
   */
  dock?: ReactNode
  /** Ce apare după `form.markSuccess()` (de obicei `SuccessScreen`). */
  success?: ReactNode
  /**
   * Prinde „înapoi” înaintea navigării (ex. închide un calendar deschis în pas).
   * Întoarce `true` dacă a tratat apăsarea.
   */
  onBack?: () => boolean
  children: ReactNode
  className?: string
  /**
   * Desktop (de la 1024 px, promptul 35, §9): pașii ca secțiuni pe o singură pagină, cu „Salvează” jos. Pe telefon
   * se ignoră (pașii rămân pași). Logica, validarea, cheia de idempotență, analytics și ecranul de reușită sunt aceleași.
   */
  sectiuni?: readonly SectiuneFormular[]
  /** Butonul de jos pe o singură pagină (de obicei „Salvează”). Lipsă = `footer`. */
  salvare?: StepFormFooter | null
  /** Titlul ferestrei, arătat în capul panoului doar pe desktop (promptul 38; pe telefon rămâne pentru cititoarele de ecran). */
  titlu?: string
}

/** Pe desktop, cu secțiuni: o singură pagină. Pur, testat. */
export function arataPeOPagina(sectiuni: readonly SectiuneFormular[] | undefined, esteDesktop: boolean): boolean {
  return esteDesktop && Boolean(sectiuni && sectiuni.length > 0)
}

/**
 * Carcasa formularului pe pași, fără fereastră: antet (înapoi, eticheta pasului, închide, bară de progres),
 * zonă cu scroll, zonă fixă opțională (tastatura), zonă de jos cu unul sau două butoane.
 */
export function StepFormFrame({
  form,
  onClose,
  stepLabel,
  footer,
  dock,
  success,
  onBack,
  children,
  className,
  sectiuni,
  salvare,
  titlu,
}: StepFormFrameProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const esteDesktop = useEsteDesktop()
  const oPagina = arataPeOPagina(sectiuni, esteDesktop)

  useEffect(() => {
    if (oPagina) {
      // Pe o pagină, „mai departe” (ex. clientul ales) duce la secțiunea pasului nou, fără să schimbe pagina.
      const sectiune = scrollRef.current?.querySelector?.(`[data-sectiune="${form.stepKey}"]`)
      if (sectiune && form.index > 0) sectiune.scrollIntoView?.({ block: 'start', behavior: 'smooth' })
      return
    }
    scrollRef.current?.scrollTo?.({ top: 0 })
  }, [form.index, form.done, form.stepKey, oPagina])

  const showSuccess = form.done && Boolean(success)
  const toateGata = (sectiuni ?? []).every((sectiune) => sectiune.gata !== false)
  const jos: StepFormFooter | null | undefined = oPagina
    ? (() => {
        const baza = salvare === undefined ? footer : salvare
        if (!baza) return baza
        return { ...baza, primary: { ...baza.primary, disabled: Boolean(baza.primary.disabled) || !toateGata } }
      })()
    : footer
  const handleBack = () => {
    if (onBack?.()) return
    form.back()
  }

  return (
    <div data-kit-nume="StepForm" className={cn('flex min-h-0 flex-1 flex-col bg-surface text-fg', className)}>
      <div className={cn('shrink-0 space-y-3 px-4 pb-2.5 pt-[max(0.75rem,env(safe-area-inset-top,0px))]', adaptiv.formCap)}>
        <div className={cn('flex min-h-touch items-center justify-between gap-2', adaptiv.formRand)}>
          <Button
            type="button"
            variant="quiet"
            size="icon-touch"
            aria-label="Înapoi"
            onClick={handleBack}
            className={cn('bg-surface-muted', (!form.canGoBack || oPagina) && (esteDesktop ? 'hidden' : 'invisible'))}
          >
            <ChevronLeft aria-hidden />
          </Button>
          {esteDesktop && titlu ? (
            // Desktop: titlul ferestrei în stânga, eticheta pasului lângă el (titlul e deja numele ferestrei: `aria-hidden`).
            <span className="flex min-w-0 flex-1 items-baseline gap-2">
              <span aria-hidden className={adaptiv.formTitlu}>
                {titlu}
              </span>
              <span className={cn('shrink-0 font-semibold text-fg-muted', kitTextAdaptiv.secondary)} aria-live="polite">
                {showSuccess || oPagina ? '' : (stepLabel ?? form.label)}
              </span>
            </span>
          ) : (
            <span className={cn('font-semibold text-fg-muted', kitTextAdaptiv.secondary)} aria-live="polite">
              {showSuccess || oPagina ? '' : (stepLabel ?? form.label)}
            </span>
          )}
          <Button
            type="button"
            variant="quiet"
            size="icon-touch"
            aria-label="Închide"
            onClick={onClose}
            className="bg-surface-muted"
          >
            <X aria-hidden />
          </Button>
        </div>
        <div
          hidden={oPagina}
          role="progressbar"
          aria-label="Progresul formularului"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={form.progress}
          className={cn('h-1.5 overflow-hidden rounded-full bg-surface-muted', adaptiv.formProgres)}
        >
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
            style={{ width: `${form.progress}%` }}
          />
        </div>
      </div>

      <div
        ref={scrollRef}
        className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-2', adaptiv.formCorp, dock && !showSuccess ? 'pb-3' : 'pb-6')}
      >
        {showSuccess ? (
          success
        ) : oPagina ? (
          <div className={cn('space-y-6 pb-2', adaptiv.formSectiuni)}>
            {(sectiuni ?? []).map((sectiune) => (
              <section key={sectiune.key} data-sectiune={sectiune.key} onFocusCapture={() => form.atinge(sectiune.key)} onPointerDownCapture={() => form.atinge(sectiune.key)} aria-label={typeof sectiune.titlu === 'string' ? sectiune.titlu : undefined} className={cn('scroll-mt-2 space-y-3', adaptiv.formSectiune)}>
                <h3 className={cn('font-bold text-fg-muted', kitTextAdaptiv.secondary)}>{sectiune.titlu}</h3>
                {sectiune.continut}
              </section>
            ))}
          </div>
        ) : (
          children
        )}
      </div>

      {/* Pe desktop (de la 1024 px) tastatura din aplicație nu se desenează; tastele fizice ajung în același câmp
          (`NumericKeypad` ascultă tastatura cât e montată). Promptul 35, §9. */}
      {dock && !showSuccess ? <div className="shrink-0 px-4 pb-3 lg:hidden">{dock}</div> : null}

      {jos && !showSuccess ? (
        <div className={cn('flex shrink-0 flex-col gap-2.5 border-t border-border-subtle bg-surface px-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))] pt-3', adaptiv.formJos)}>
          <Button
            type="button"
            variant="primary"
            size="touch-lg"
            className={cn('w-full', adaptiv.formButonJos)}
            disabled={jos.primary.disabled}
            loading={jos.primary.loading}
            onClick={jos.primary.onClick}
          >
            {jos.primary.loading ? null : jos.primary.icon}
            {jos.primary.label}
          </Button>
          {jos.secondary ? (
            <Button
              type="button"
              variant="neutral"
              size="touch-lg"
              className={cn('w-full', adaptiv.formButonJos)}
              disabled={jos.secondary.disabled}
              loading={jos.secondary.loading}
              onClick={jos.secondary.onClick}
            >
              {jos.secondary.loading ? null : jos.secondary.icon}
              {jos.secondary.label}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export interface StepFormProps extends Omit<StepFormFrameProps, 'onClose' | 'className'> {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Numele ferestrei pentru cititoarele de ecran (ex. „Adaugă kilograme”). */
  title: string
  description?: string
  /**
   * Întrebat la orice încercare de închidere (X, Esc, atingere în afară, „înapoi” pe Android).
   * Dacă întoarce `true`, formularul rămâne deschis și modulul arată confirmarea (ex. „Renunți la 2 kg?”).
   * Închiderea hotărâtă de modul (după confirmare, după salvare) se face direct cu `onOpenChange(false)`.
   */
  closeGuard?: () => boolean
}

/**
 * Trece cererile de închidere (X, Esc, „înapoi” pe Android) prin `closeGuard`. Istoricul nu se atinge
 * (promptul 34, §5): dacă garda oprește un „înapoi”, `ui/dialog` reface singur ascultătorul, ca următorul
 * „înapoi” să ajungă tot aici. Întoarce o funcție stabilă.
 */
function useGuardedOpenChange(onOpenChange: (open: boolean) => void, closeGuard?: () => boolean) {
  const latest = useRef({ onOpenChange, closeGuard })
  useEffect(() => {
    latest.current = { onOpenChange, closeGuard }
  })

  return useCallback((next: boolean) => {
    const current = latest.current
    if (next || !current.closeGuard?.()) current.onOpenChange(next)
  }, [])
}

/**
 * Formular pe pași într-o fereastră: ecran plin pe telefon, card de 480 px între 768 și 1023 px, panou de 480 px lipit
 * de marginea dreaptă de la 1024 px (promptul 35, §9).
 * Peste `ui/dialog` (portal, capcană de focus, Esc, ascunderea butonului plutitor, „înapoi” pe Android).
 */
export function StepForm({ open, onOpenChange, title, description, closeGuard, ...frameProps }: StepFormProps) {
  const requestOpenChange = useGuardedOpenChange(onOpenChange, closeGuard)

  return (
    <Dialog open={open} onOpenChange={requestOpenChange}>
      <DialogContent
        showCloseButton={false}
        mobileFullHeight
        panouDreapta
        data-panou-formular=""
        className="flex h-dvh max-h-dvh w-screen max-w-none flex-col gap-0 overflow-hidden rounded-none border-0 bg-surface p-0 text-fg shadow-overlay sm:max-w-none sm:p-0 md:h-[min(90dvh,860px)] md:max-h-[min(90dvh,860px)] md:w-[min(96vw,480px)] md:rounded-card md:border md:border-border lg:h-dvh lg:max-h-dvh lg:w-[480px] lg:rounded-none lg:border-y-0 lg:border-r-0 lg:border-l lg:data-[state=open]:zoom-in-100 lg:data-[state=open]:slide-in-from-right-8"
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <DialogDescription className="sr-only">{description ?? 'Completezi pas cu pas.'}</DialogDescription>
        <StepFormFrame titlu={title} {...frameProps} onClose={() => requestOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

/** Titlul unui pas: supratitlu opțional + întrebarea pasului (26 px). */
export function StepFormTitle({ eyebrow, children }: { eyebrow?: ReactNode; children: ReactNode }) {
  return (
    <div className={cn('space-y-1', adaptiv.formTitluPas)}>
      {eyebrow ? <p className={cn('font-bold text-primary', kitTextAdaptiv.secondary)}>{eyebrow}</p> : null}
      <h2 className={cn('font-extrabold text-fg', kitTextAdaptiv.screen)}>{children}</h2>
    </div>
  )
}
