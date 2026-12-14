'use client'

import { usePathname } from 'next/navigation'
import { createContext, useContext, useMemo } from 'react'

import type { AssociationRole } from '@/lib/association/auth'
import { getAccessForPath, type FarmMemberModuleAccess } from '@/lib/farm-members/access'

export interface DashboardAuthValue {
  userId: string | null
  email: string | null
  isSuperAdmin: boolean
  /** Din proxy (`x-caiet-tenant-id`); folosit la invoke edge (ex. meteo). */
  tenantId: string | null
  /** Ferma are AI (`FERME_AI`, hotărât pe server). Lipsă = nu: butoanele cu AI nu apar. */
  areAI?: boolean
  /** Tenant aprobat pentru magazin asociație (hub public). */
  associationShopApproved: boolean
  /** Rol în `association_members`, dacă există. */
  associationRole: AssociationRole | null
  /** `nume_ferma` pentru tenantul curent (context switcher). */
  farmName: string | null
  /** Rol limitat din `farm_members`, propagat de proxy. */
  memberRole?: 'operator' | null
  /** Toate modulele disponibile pentru operatorul curent, propagate de proxy. */
  memberAccess?: FarmMemberModuleAccess[]
  /** Modulul curent permis pentru operator, dacă ruta curentă este într-un modul accesibil. */
  accessModule?: string | null
  /** Nivelul de acces pentru modulul curent (`read` ascunde scrierile în UI). */
  accessLevel?: 'read' | 'write' | null
  /** Operator din link (cont ascuns, fără parolă): la ieșire i se spune că îi trebuie link nou. */
  linkOnly?: boolean
  /** Numele proprietarului fermei, doar pentru operatorul din link (textul de la ieșire). */
  ownerName?: string | null
  /** Contul proprietarului, doar pentru operator (fișa aplicării: „Cine” = „Proprietarul”). */
  ownerUserId?: string | null
}

const DashboardAuthContext = createContext<DashboardAuthValue>({
  userId: null,
  email: null,
  isSuperAdmin: false,
  tenantId: null,
  areAI: false,
  associationShopApproved: false,
  associationRole: null,
  farmName: null,
  memberRole: null,
  memberAccess: [],
  accessModule: null,
  accessLevel: null,
  linkOnly: false,
  ownerName: null,
  ownerUserId: null,
})

export function DashboardAuthProvider({
  value,
  children,
}: {
  value: DashboardAuthValue
  children: React.ReactNode
}) {
  // Layout-ul nu se redesenează la navigarea între pagini, deci modulul și nivelul primite de la server ar rămâne
  // cele ale primei pagini. Pentru operator le calculăm din drepturi și ruta curentă (aceeași regulă ca în proxy).
  const pathname = usePathname()
  const resolved = useMemo<DashboardAuthValue>(() => {
    if (value.memberRole !== 'operator' || !pathname) return value
    const access = getAccessForPath(pathname, value.memberAccess ?? [])
    return { ...value, accessModule: access?.module ?? null, accessLevel: access?.level ?? null }
  }, [value, pathname])
  return <DashboardAuthContext.Provider value={resolved}>{children}</DashboardAuthContext.Provider>
}

export function useDashboardAuth() {
  return useContext(DashboardAuthContext)
}
