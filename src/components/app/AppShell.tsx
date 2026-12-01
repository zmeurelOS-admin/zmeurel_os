'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'

interface AppShellProps {
  /** Omite slotul de header din shell când e `null` (ex. header randat în client). */
  header?: React.ReactNode | null
  children: React.ReactNode
  fab?: React.ReactNode
  bottomBar?: React.ReactNode
  bottomBarFixed?: boolean
  bottomInset?: string
  /**
   * Desktop (promptul 37, §2): pagina pe toată înălțimea ferestrei, fără derulare de pagină. `plin` = lista, fișa și
   * tabelul derulează fiecare (`CorpDesktop`); `panou` = tablourile (Acasă, Bani), al căror corp derulează ca un panou.
   * Lipsă = ca înainte (pagina derulează). Pe telefon nu schimbă nimic.
   */
  desktop?: 'plin' | 'panou'
}

/** Distanța barei fixe față de bara de jos (px), aceeași în stil și în spațiul lăsat dedesubt. */
const DISTANTA_BARA = 12
/** Aer între ultimul rând al paginii și bara fixă (px). */
const AER_SUB_CONTINUT = 16

/**
 * Bara fixată jos (butonul mare al paginii): pagina lasă dedesubt exact cât ocupă ea (promptul 34, §6), măsurat,
 * nu ghicit: înălțimea barei (crește cu „Mărimea: Mare”) + distanța față de bara de jos + bara de jos cu zona sigură.
 * Pe desktop bara e ascunsă (`md:hidden`), deci înălțimea măsurată e 0.
 */
function useInaltimeBara(activ: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  const [inaltime, setInaltime] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!activ || !el) return
    const masoara = () => setInaltime(el.offsetHeight)
    // `ResizeObserver` raportează și la pornire; fără el, o singură măsurare, după desenare.
    if (typeof ResizeObserver === 'undefined') {
      const cadru = window.requestAnimationFrame(masoara)
      return () => window.cancelAnimationFrame(cadru)
    }
    const observer = new ResizeObserver(masoara)
    observer.observe(el)
    return () => observer.disconnect()
  }, [activ])

  return { ref, inaltime: activ ? inaltime : 0 }
}

/**
 * Înălțimea rămasă sub ce stă deasupra paginii (bannerul demo, invitațiile): pagina de desktop se oprește exact la
 * marginea ferestrei. Se reface la redimensionare și când se schimbă ce e deasupra (bannerul închis).
 */
function useInaltimeRamasa(activ: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  const [sus, setSus] = useState(0)

  useLayoutEffect(() => {
    const el = ref.current
    if (!activ || !el) return
    const masoara = () => setSus(Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY)))
    masoara()
    window.addEventListener('resize', masoara)
    // Ce stă deasupra (bannerul demo) poate apărea după prima desenare: carcasa din jurul lui `main` își schimbă
    // atunci înălțimea, iar pagina se remăsoară.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(masoara)
    observer?.observe(document.body)
    const carcasa = el.closest('main')?.parentElement
    if (carcasa) observer?.observe(carcasa)
    return () => {
      window.removeEventListener('resize', masoara)
      observer?.disconnect()
    }
  }, [activ])

  return { ref, sus }
}

export function AppShell({
  header,
  children,
  fab,
  bottomBar,
  bottomBarFixed = false,
  bottomInset = 'var(--app-nav-clearance)',
  desktop,
}: AppShellProps) {
  const esteDesktop = useEsteDesktop()
  const paginaDesktop = esteDesktop && Boolean(desktop)
  const { ref: paginaRef, sus } = useInaltimeRamasa(paginaDesktop)
  const baraFixa = Boolean(bottomBar) && bottomBarFixed
  const { ref: baraRef, inaltime: inaltimeBara } = useInaltimeBara(baraFixa)
  const spatiuJos =
    baraFixa && inaltimeBara > 0 ? `calc(${bottomInset} + ${inaltimeBara + DISTANTA_BARA + AER_SUB_CONTINUT}px)` : bottomInset

  if (paginaDesktop) {
    return (
      <div
        ref={paginaRef}
        data-pagina-desktop={desktop}
        className="relative flex flex-col overflow-hidden bg-page"
        style={{ height: `calc(100dvh - ${sus}px)` }}
      >
        {header != null ? <div className="relative z-bar shrink-0">{header}</div> : null}
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
        {fab}
      </div>
    )
  }

  return (
    <div className="min-h-0 bg-[var(--agri-bg)]">
      {header != null ? <div className="relative z-bar">{header}</div> : null}

      {/* Fără z-index aici: un strat propriu ar închide tot ce e `fixed` în pagină sub bara de jos și sub FAB. */}
      <div className="relative px-[var(--shell-content-px)] sm:px-5 md:px-6" style={{ paddingBottom: spatiuJos }}>
        <div className="mx-auto w-full max-w-md pb-28 pt-0.5 sm:max-w-full sm:pb-32 md:pt-1">{children}</div>
      </div>

      {bottomBar ? (
        bottomBarFixed ? (
          <div
            ref={baraRef}
            className="fixed inset-x-0 z-bar md:hidden"
            style={{ bottom: `calc(var(--app-nav-clearance) + ${DISTANTA_BARA}px)` }}
          >
            {bottomBar}
          </div>
        ) : (
          <div className="relative z-30">{bottomBar}</div>
        )
      ) : null}
      {fab}
    </div>
  )
}
