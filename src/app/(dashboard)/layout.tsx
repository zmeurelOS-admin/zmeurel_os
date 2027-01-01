import { fermaArePermisAI } from '@/lib/ai/ferme-permise'
import { ANTET } from '@/lib/auth/proxy-headers'
import { BottomTabBar } from '@/components/app/BottomTabBar'
import { CautareGlobala } from '@/components/app/CautareGlobala'
import { AscultaInstalarea } from '@/components/pwa/BandaInstalare'
import { DashboardContextSync } from '@/components/app/DashboardContextSync'
import { DemoBanner } from '@/components/app/DemoBanner'
import { DashboardSidebarLoader } from '@/components/layout/DashboardSidebarLoader'
import {
  DashboardShellFloatingOverlays,
  DashboardShellTopSlot,
} from '@/components/layout/DashboardShellSlots'
import { LegalDocsPersistentBanner } from '@/components/legal-docs/LegalDocsPersistentBanner'
import { bannerActeDinLayout } from '@/lib/acte/stare'
import UnifiedMobileFab from '@/components/ui/UnifiedMobileFab'
import { AiPanelProvider } from '@/contexts/AiPanelContext'
import { isSuperAdmin } from '@/lib/auth/isSuperAdmin'
import { NuNumara } from '@/components/masurare/NuNumara'
import { asociatiaActiva } from '@/lib/asociatie/activa'
import { getAssociationRole } from '@/lib/association/auth'
import { parseFarmMemberAccessHeader } from '@/lib/farm-members/access'
import { isHiddenOperatorEmail } from '@/lib/farm-members/operator-link'
import { loadOwnerName, loadOwnerUserId } from '@/lib/farm-members/operator-link-server'
import { getTenantLegalDocs } from '@/lib/legal-docs/server'
import { createClient } from '@/lib/supabase/server'
import { headers } from 'next/headers'
import { Suspense } from 'react'

import { Providers } from '../providers'
import { farmDisplayName } from '@/lib/tenant/farm-display-name'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const headerStore = await headers()
  const userIdFromProxy = headerStore.get(ANTET.userId)
  const emailFromProxy = headerStore.get(ANTET.userEmail)
  const tenantIdFromProxy = headerStore.get(ANTET.tenantId)
  const memberRoleFromProxy: 'operator' | null =
    headerStore.get(ANTET.memberRole) === 'operator' ? 'operator' : null
  const memberAccess = parseFarmMemberAccessHeader(headerStore.get(ANTET.memberModules))
  const accessLevelFromProxy = headerStore.get(ANTET.accessLevel)
  const accessLevel: 'read' | 'write' | null =
    accessLevelFromProxy === 'read' || accessLevelFromProxy === 'write' ? accessLevelFromProxy : null

  const {
    data: { user },
  } = userIdFromProxy
    ? { data: { user: { id: userIdFromProxy, email: emailFromProxy } } }
    : await supabase.auth.getUser()

  if (!user) {
    throw new Error('DashboardLayout requires an authenticated user. Access should be guarded by src/proxy.ts.')
  }

  let associationShopApproved = false
  let farmName: string | null = null
  let legalDocsBannerText: string | null = null
  const tenantIdForAuth =
    typeof tenantIdFromProxy === 'string' && tenantIdFromProxy ? tenantIdFromProxy : null
  // Promptul 54, §3: pornește odată cu citirea fermei, nu după ea (erorile le tratează funcția: întoarce `false`).
  const superAdmin = isSuperAdmin(supabase, user.id)
  if (tenantIdForAuth) {
    const [{ data: tenantRow }, legalDocs] = await Promise.all([
      supabase
        .from('tenants')
        .select('is_association_approved, nume_ferma')
        .eq('id', tenantIdForAuth)
        .maybeSingle(),
      getTenantLegalDocs(supabase, tenantIdForAuth),
    ])
    // Asociația pe pauză (promptul 47): ferma aprobată e tratată ca oricare alta („Magazinul tău” = pagina fermei).
    associationShopApproved = asociatiaActiva() && tenantRow?.is_association_approved === true
    farmName = farmDisplayName(tenantRow?.nume_ferma)
    // Operatorul nu poate deschide Actele fermei (Setări sunt blocate pentru el), deci nu vede bannerul.
    // Ferma nouă, care n-a început actele, nu e întâmpinată cu un avertisment (promptul 53); rândul din Setări rămâne.
    const acteCerute = asociatiaActiva() || legalDocs.doc !== null
    legalDocsBannerText = !acteCerute ? null : bannerActeDinLayout({
      memberRole: memberRoleFromProxy,
      complete: legalDocs.status.complete,
      doc: legalDocs.doc,
    })
  }

  const linkOnly = memberRoleFromProxy === 'operator' && isHiddenOperatorEmail(user.email)
  const ownerName = linkOnly && tenantIdForAuth ? await loadOwnerName(tenantIdForAuth).catch(() => null) : null
  const ownerUserId =
    memberRoleFromProxy === 'operator' && tenantIdForAuth ? await loadOwnerUserId(tenantIdForAuth).catch(() => null) : null

  const initialAuth = {
    userId: user.id,
    email: user.email ?? null,
    isSuperAdmin: await superAdmin,
    tenantId: tenantIdForAuth,
    areAI: fermaArePermisAI(tenantIdForAuth),
    associationShopApproved,
    associationRole: await getAssociationRole(user.id),
    farmName,
    memberRole: memberRoleFromProxy,
    memberAccess,
    accessModule: headerStore.get(ANTET.accessModule),
    accessLevel,
    linkOnly,
    ownerName,
    ownerUserId,
  }

  return (
    <Providers initialAuth={initialAuth}>
      <AiPanelProvider>
        <DashboardContextSync />
        <AscultaInstalarea />
        {initialAuth.isSuperAdmin ? <NuNumara /> : null}
        <div className="min-h-screen bg-[var(--agri-bg)]">
          <DemoBanner />
          {legalDocsBannerText ? <LegalDocsPersistentBanner mesaj={legalDocsBannerText} /> : null}
          <DashboardShellTopSlot />
          <DashboardSidebarLoader />
          <main className="min-h-screen transition-[margin-left] duration-300 ease-in-out md:ml-[var(--sidebar-width)]">
            {children}
          </main>
          <DashboardShellFloatingOverlays />
          {/* Căutarea globală (Ctrl K / ⌘ K), doar pe desktop (promptul 35, §2). */}
          <CautareGlobala />
          <Suspense fallback={null}>
            <BottomTabBar />
          </Suspense>
          <UnifiedMobileFab />
        </div>
      </AiPanelProvider>
    </Providers>
  )
}
