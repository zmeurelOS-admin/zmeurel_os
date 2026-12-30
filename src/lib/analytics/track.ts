'use client'

import { buildAnalyticsPayload } from '@/lib/analytics/schema'
import { createClient } from '@/lib/supabase/client'
import { getTenantIdOrNull } from '@/lib/tenant/get-tenant'
import { getSessionId } from './session'

type AnalyticsContext = {
  userId: string
  tenantId: string
}

let cachedContext: AnalyticsContext | null = null

async function getAnalyticsContext(): Promise<AnalyticsContext | null> {
  try {
    const supabase = createClient()
    // Sesiunea locală, fără drum la server: evenimentul îl verifică oricum RLS (`user_id = auth.uid()`).
    const {
      data: { session },
    } = await supabase.auth.getSession()
    const user = session?.user

    if (!user) return null
    // Ținut minte pe utilizator: după demo → cont nou, evenimentele nu mai pleacă pe ferma demo (promptul 50).
    if (cachedContext?.userId === user.id) return cachedContext

    const tenantId = await getTenantIdOrNull(supabase)
    if (!tenantId) return null

    cachedContext = { userId: user.id, tenantId }
    return cachedContext
  } catch {
    return null
  }
}

export function track(eventName: string, eventData?: Record<string, unknown>) {
  try {
    if (typeof window === 'undefined') return

    queueMicrotask(() => {
      void (async () => {
        try {
          const context = await getAnalyticsContext()
          if (!context) return

          const supabase = createClient()
          await supabase.from('analytics_events').insert({
            tenant_id: context.tenantId,
            user_id: context.userId,
            event_name: eventName,
            event_data: buildAnalyticsPayload(eventData ?? {}),
            page_url: window.location.pathname,
            session_id: getSessionId(),
          })
        } catch {
          // analytics must never break UX
        }
      })()
    })
  } catch {
    // silently fail
  }
}
