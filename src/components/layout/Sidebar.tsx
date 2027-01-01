'use client'

import Image from 'next/image'
import Link from '@/components/app/LinkLaCerere'
import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react'

import { AssociationContextSwitcher } from '@/components/association/AssociationContextSwitcher'
import { AssociationSidebar } from '@/components/association/AssociationSidebar'
import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import { ICONITE_MENIU } from '@/components/app/navigatie-iconite'
import { UserProfileMenu } from '@/components/app/UserProfileMenu'
import { LogoCuNume } from '@/components/brand/LogoCuNume'
import { kitFocus, kitText } from '@/components/kit'
import { NotificationBell } from '@/components/notifications/NotificationBell'
import { useDemoBannerVisible } from '@/hooks/useDemoBannerVisible'
import { APP_NAME } from '@/lib/brand'
import { hrefActivDesktop, intrariMeniuDesktop, meniuDesktop, type IntrareMeniu } from '@/lib/navigatie/meniu'
import { useShopOrdersInLivrareCount, ShopOrdersInLivrareNavBadge } from '@/lib/shop/useShopOrdersInLivrareCount'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'
import { cn } from '@/lib/utils'

const STORAGE_KEY = 'sidebar-collapsed'
const EXPANDED_WIDTH = 232
/** De la 1024 px (promptul 37, §1): bara laterală compactă, 216 px. Între 768 și 1023 px rămâne cea de 232 px. */
const EXPANDED_WIDTH_DESKTOP = 216
const COLLAPSED_WIDTH = 64
const DEMO_BANNER_HEIGHT = 48
/** De la 1024 px bannerul demo e o bandă de 32 px (promptul 39, §2). */
const DEMO_BANNER_HEIGHT_DESKTOP = 32

/** Rândul vechi al zonei asociației (`AssociationSidebar`): emoji + nume. */
export type SidebarNavItem = {
  href: string
  label: string
  emoji: string
  /** Activ doar la potrivire exactă (ex. hub fără sub-rute). */
  exact?: boolean
  /** Prefixe suplimentare care marchează itemul ca activ. */
  activePrefixes?: string[]
}

function isActiveHref(href: string, pathname: string, searchString: string, hash: string, exactPath = false) {
  const [beforeHash, hashPart = ''] = href.split('#')
  const [base, search = ''] = beforeHash.split('?')
  const pathNorm = pathname.replace(/\/$/, '') || '/'
  const baseNorm = base.replace(/\/$/, '') || '/'
  if (exactPath ? pathNorm !== baseNorm : !pathname.startsWith(base)) return false
  if (search && search !== searchString) return false
  if (hashPart && `#${hashPart}` !== hash) return false
  return true
}

export function isNavItemActive(item: SidebarNavItem, pathname: string, searchString: string, hash: string) {
  if (item.activePrefixes?.some((prefix) => pathname.startsWith(prefix))) return true
  return isActiveHref(item.href, pathname, searchString, hash, item.exact === true)
}

type SidebarLinkProps = {
  href: string
  label: string
  emoji?: string
  icon?: ReactNode
  collapsed: boolean
  active: boolean
  extern?: boolean
  onNavigate?: () => void
  badge?: ReactNode
  /** Textul vizibil, când e mai scurt decât `label` (care rămâne în `aria-label` și `title`). */
  scurt?: string
}

/** Un rând al barei laterale (folosit și de zona asociației). */
export function SidebarLink({ href, label, emoji, icon, collapsed, active, extern, onNavigate, badge, scurt }: SidebarLinkProps) {
  const continut = (
    <>
      <span
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-control [&_svg]:size-5 lg:size-6 lg:rounded-[6px] lg:[&_svg]:size-4',
          active ? 'bg-primary text-primary-contrast lg:bg-transparent lg:text-primary' : 'text-fg-muted',
        )}
        aria-hidden
      >
        {icon ?? <span className="text-[19px] leading-none">{emoji}</span>}
      </span>
      {collapsed ? null : (
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {/* De la 1024 px numele stă pe un rând (cu bara de derulare a listei, rândul ar trece de 32 px). */}
          <span className="min-w-0 break-words lg:truncate">{scurt ?? label}</span>
          {badge ? <span className="shrink-0">{badge}</span> : null}
          {extern ? <ExternalLink className="ml-auto size-4 shrink-0 text-fg-subtle" aria-hidden /> : null}
        </span>
      )}
    </>
  )
  const className = cn(
    'flex min-h-touch items-center rounded-control font-semibold transition-colors',
    // De la 1024 px: rânduri de 32 px, text de 13.5 px (promptul 37, §1).
    'lg:min-h-d-control lg:rounded-[6px] lg:text-d-baza',
    collapsed ? 'justify-center px-1' : 'gap-2.5 px-2 py-1 lg:gap-2 lg:px-1.5 lg:py-0',
    active ? 'bg-primary-soft text-fg lg:text-primary' : 'text-fg-muted hover:bg-surface-muted hover:text-fg',
    kitText.secondary,
    kitFocus,
  )
  if (extern) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} className={className}>
        {continut}
      </a>
    )
  }
  return (
    <Link href={href} aria-current={active ? 'page' : undefined} aria-label={label} title={label} onClick={onNavigate} className={className}>
      {continut}
    </Link>
  )
}

function Grup({ titlu, separat = false, collapsed, children }: { titlu?: string; separat?: boolean; collapsed: boolean; children: ReactNode }) {
  return (
    <div className="space-y-0.5 lg:space-y-px">
      {titlu && !collapsed ? <h2 className={cn('px-2 pb-1 pt-3 font-bold text-fg-subtle lg:pb-0.5 lg:pt-2.5 lg:text-d-eticheta lg:font-semibold', kitText.helper)}>{titlu}</h2> : null}
      {(titlu && collapsed) || separat ? <div className="mx-2 my-2 h-px bg-border" aria-hidden /> : null}
      {children}
    </div>
  )
}

/**
 * Bara laterală (de la 768 px): grupată după treabă (promptul 35, §1) — Acasă, apoi Vânzări · Ferma · Bani ·
 * Asociația, cu aceleași reguli de acces ca telefonul (`meniuDesktop` din `src/lib/navigatie/meniu.ts`). Sus logo-ul
 * „Caietul Fermei” și clopoțelul, jos Setări și contul. În zona asociației (`/asociatie/*`), lista asociației.
 */
export function Sidebar() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { isSuperAdmin, associationRole, memberRole, memberAccess, areAI } = useDashboardAuth()
  const bannerVisible = useDemoBannerVisible()
  const [collapsed, setCollapsed] = useState(false)
  const [hash, setHash] = useState('')
  const { data: shopInLivrareCount = 0 } = useShopOrdersInLivrareCount()
  const esteDesktop = useEsteDesktop()
  const latimeLarga = esteDesktop ? EXPANDED_WIDTH_DESKTOP : EXPANDED_WIDTH

  const searchString = searchParams.toString()
  const inAssociationWorkspace = pathname.startsWith('/asociatie') && Boolean(associationRole)
  const ctx = useMemo(() => ({ memberRole, memberAccess, isSuperAdmin, associationRole, areAI }), [areAI, associationRole, isSuperAdmin, memberAccess, memberRole])
  // Promptul 35, §1: grupată după treabă (Vânzări · Ferma · Bani · Asociația), din aceeași sursă ca telefonul.
  const meniu = useMemo(() => meniuDesktop(ctx), [ctx])
  const toateHref = useMemo(() => intrariMeniuDesktop(meniu).map((intrare) => intrare.href), [meniu])
  const activ = hrefActivDesktop(pathname, toateHref, searchString)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        setCollapsed(window.localStorage.getItem(STORAGE_KEY) === '1')
      } catch {
        setCollapsed(false)
      }
    }, 0)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0')
    } catch {
      // Fără acces la stocare: rămâne lățimea din sesiune.
    }
    document.documentElement.style.setProperty('--sidebar-width', `${collapsed ? COLLAPSED_WIDTH : latimeLarga}px`)
  }, [collapsed, latimeLarga])

  useEffect(() => {
    const updateHash = () => setHash(window.location.hash || '')
    updateHash()
    window.addEventListener('hashchange', updateHash)
    return () => window.removeEventListener('hashchange', updateHash)
  }, [])

  const bannerOffset = bannerVisible ? (esteDesktop ? DEMO_BANNER_HEIGHT_DESKTOP : DEMO_BANNER_HEIGHT) : 0
  const rand = (intrare: IntrareMeniu) => (
    <SidebarLink
      key={intrare.href}
      href={intrare.href}
      label={intrare.label}
      icon={ICONITE_MENIU[intrare.iconita]}
      collapsed={collapsed}
      active={activ === intrare.href}
      extern={intrare.extern}
      scurt={esteDesktop ? intrare.scurt : undefined}
      badge={(intrare.href === '/livrari' || intrare.href === '/comenzi') && shopInLivrareCount > 0 ? <ShopOrdersInLivrareNavBadge count={shopInLivrareCount} /> : undefined}
    />
  )

  return (
    <aside
      className="fixed left-0 top-0 z-nav hidden border-r border-border bg-surface text-fg transition-[width] duration-300 ease-in-out md:flex"
      style={{ top: bannerOffset, height: `calc(100vh - ${bannerOffset}px)`, width: collapsed ? COLLAPSED_WIDTH : latimeLarga }}
      aria-label="Navigare desktop"
    >
      <div className="flex h-full w-full flex-col">
        <div className={cn('flex items-center gap-2 border-b border-border py-3 lg:py-2', collapsed ? 'flex-col px-2' : 'px-3')}>
          <Link href="/dashboard" aria-label={`${APP_NAME}: Acasă`} className={cn('min-w-0 flex-1 rounded-control py-1', kitFocus)}>
            {collapsed ? (
              <Image src="/icons/icon.svg" alt={APP_NAME} width={40} height={40} className="mx-auto size-10" />
            ) : (
              <LogoCuNume className="h-10 lg:h-8" />
            )}
          </Link>
          <NotificationBell deschidere="dreapta" />
        </div>

        {associationRole ? (
          <div className={cn('border-b border-border px-2 py-2', collapsed && 'px-1.5')}>
            <AssociationContextSwitcher collapsed={collapsed} />
          </div>
        ) : null}

        <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-2 lg:space-y-0 lg:px-1.5 lg:py-1" aria-label="Module">
          {inAssociationWorkspace ? (
            <AssociationSidebar collapsed={collapsed} pathname={pathname} searchString={searchString} hash={hash} />
          ) : (
            <>
              <Grup collapsed={collapsed}>{meniu.sus.map(rand)}</Grup>
              {meniu.grupuri.map((grup) => (
                <Grup key={grup.titlu} titlu={grup.titlu} collapsed={collapsed}>
                  {grup.intrari.map(rand)}
                </Grup>
              ))}
            </>
          )}
          {meniu.admin.length > 0 ? (
            <Grup titlu={`Admin (${APP_NAME})`} collapsed={collapsed}>
              {meniu.admin.map(rand)}
            </Grup>
          ) : null}
          {inAssociationWorkspace ? null : (
            <Grup separat collapsed={collapsed}>
              {meniu.jos.map(rand)}
            </Grup>
          )}
        </nav>

        <div data-subsol-bara className={cn('flex items-center gap-1 border-t border-border p-2 lg:p-1.5', collapsed && 'flex-col')}>
          <div className="min-w-0 flex-1">
            <UserProfileMenu restrans={collapsed} />
          </div>
          <button
            type="button"
            aria-label={collapsed ? 'Lărgește bara laterală' : 'Strânge bara laterală'}
            onClick={() => setCollapsed((current) => !current)}
            className={cn('flex size-touch shrink-0 items-center justify-center rounded-control text-fg-muted hover:bg-surface-muted lg:size-d-control', kitFocus)}
          >
            {collapsed ? <ChevronRight className="size-5" aria-hidden /> : <ChevronLeft className="size-5" aria-hidden />}
          </button>
        </div>
      </div>
    </aside>
  )
}
