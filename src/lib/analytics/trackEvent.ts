'use client'

import { buildAnalyticsPayload } from '@/lib/analytics/schema'

import { puneInCoada } from './coada'
import { getSessionId } from './session'

type EventMetadata = Record<string, unknown>
type StatusType = 'success' | 'failed' | 'abandoned' | 'started'

interface TrackEventParams {
  eventName: string
  moduleName?: string
  status?: StatusType
  metadata?: EventMetadata
}

function fireInsert(eventName: string, moduleName: string, metadata: EventMetadata, status?: StatusType): void {
  if (typeof window === 'undefined') return
  try {
    puneInCoada({
      event_name: eventName,
      module: moduleName,
      event_data: buildAnalyticsPayload(metadata ?? {}),
      session_id: getSessionId(),
      ...(status !== undefined ? { status } : {}),
    })
  } catch {
    // statistica nu blochează nimic
  }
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



