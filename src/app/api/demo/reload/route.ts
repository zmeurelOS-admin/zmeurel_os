import { NextResponse } from 'next/server'

import { apiError, validateSameOriginMutation } from '@/lib/api/route-security'
import { getTenantDemoContext, reloadDemoDataForTenant } from '@/lib/demo/demo-seed-service'
import { captureApiError } from '@/lib/monitoring/report-error'
import { createServiceRoleClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { isFarmOwner } from '@/lib/tenant/account-deletion'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  let userId: string | null = null
  let tenantIdForSentry: string | null = null

  try {
    const body = (await request.json().catch(() => null)) as { demo_type?: unknown } | null
    const requestedDemoType = body?.demo_type
    const demoType =
      requestedDemoType === undefined || requestedDemoType === 'berries'
        ? 'berries'
        : requestedDemoType === 'solar'
          ? 'solar'
          : requestedDemoType === 'orchard'
            ? 'orchard'
            : requestedDemoType === 'fieldcrop'
              ? 'fieldcrop'
              : null
    if (!demoType) {
      return apiError(400, 'INVALID_DEMO_TYPE', 'Tip demo invalid.')
    }

    const invalidOriginResponse = validateSameOriginMutation(request)
    if (invalidOriginResponse) {
      return invalidOriginResponse
    }

    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user?.id) {
      return apiError(401, 'UNAUTHORIZED', 'Trebuie să fii în cont. Intră din nou.')
    }
    userId = user.id

    const tenant = await getTenantDemoContext(supabase, user.id)
    if (!tenant?.id) {
      return apiError(404, 'TENANT_NOT_FOUND', 'Tenant-ul nu a fost gasit pentru utilizatorul curent.')
    }
    tenantIdForSentry = tenant.id

    const admin = createServiceRoleClient()
    // Ferma rezolvată din sesiune e, pentru un operator, ferma în care lucrează: doar proprietarul o reîncarcă.
    if (!(await isFarmOwner(admin, tenant.id, user.id))) {
      return apiError(403, 'NOT_FARM_OWNER', 'Doar proprietarul fermei poate reîncărca datele demo.')
    }
    const result = await reloadDemoDataForTenant(admin, tenant.id, demoType)

    

    return NextResponse.json({
      status: 'reloaded',
      deletedRows: result.deletedRows,
      summary: result.summary,
    })
  } catch (error) {
    captureApiError(error, {
      route: '/api/demo/reload',
      userId,
      tenantId: tenantIdForSentry,
    })
    const message = error instanceof Error ? error.message : 'Unexpected error'
    console.error('[demo-seed] reload failure', { message })
    return apiError(500, 'INTERNAL_ERROR', 'Nu am putut reîncărca datele demo. Încearcă din nou.')
  }
}
