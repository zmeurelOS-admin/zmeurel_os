'use client'

import { buildAnalyticsPayload } from '@/lib/analytics/schema'
import { getSupabase } from '@/lib/supabase/client'
import { getTenantIdOrNull } from '@/lib/tenant/get-tenant'
import { getSessionId } from './session'

type EventMetadata = Record<string, unknown>
type StatusType = 'success' | 'failed' | 'abandoned' | 'started'

interface TrackEventParams {
  eventName: string
  moduleName?: string
  status?: StatusType
  metadata?: EventMetadata
}

interface AnalyticsContext {
  userId: string
  tenantId: string
}

let cachedContext: AnalyticsContext | null = null

async function getAnalyticsContext(): Promise<AnalyticsContext | null> {
  try {
    const supabase = getSupabase()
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

function fireInsert(eventName: string, moduleName: string, metadata: EventMetadata, status?: StatusType): void {
  if (typeof window === 'undefined') return

  queueMicrotask(() => {
    void (async () => {
      try {
        const context = await getAnalyticsContext()
        if (!context) return

        const supabase = getSupabase()
        await supabase.from('analytics_events').insert({
          tenant_id: context.tenantId,
          user_id: context.userId,
          event_name: eventName,
          module: moduleName,
          event_data: buildAnalyticsPayload(metadata ?? {}),
          session_id: getSessionId(),
          ...(status !== undefined ? { status } : {}),
        })
      } catch {
        // swallow errors: analytics must never block UX
      }
    })()
  })
}

export function trackEvent(params: TrackEventParams): void
export function trackEvent(eventType: string, module: string, metadata?: EventMetadata): void
export function trackEvent(eventType: string, metadata?: EventMetadata): void
export function trackEvent(
  eventTypeOrParams: string | TrackEventParams,
  moduleOrMetadata?: string | EventMetadata,
  metadata: EventMetadata = {}
): void {
  if (typeof eventTypeOrParams === 'object') {
    const { eventName, moduleName = 'general', status, metadata: meta = {} } = eventTypeOrParams
    fireInsert(eventName, moduleName, meta, status)
    return
  }

  const moduleName = typeof moduleOrMetadata === 'string' ? moduleOrMetadata : 'general'
  const payloadMetadata = typeof moduleOrMetadata === 'string' ? metadata : (moduleOrMetadata ?? {})
  fireInsert(eventTypeOrParams, moduleName, payloadMetadata)
}



