'use client'

import { buildAnalyticsPayload } from '@/lib/analytics/schema'

import { puneInCoada } from './coada'
import { getSessionId } from './session'

export function track(eventName: string, eventData?: Record<string, unknown>) {
  try {
    if (typeof window === 'undefined') return
    puneInCoada({
      event_name: eventName,
      event_data: buildAnalyticsPayload(eventData ?? {}),
      page_url: window.location.pathname,
      session_id: getSessionId(),
    })
  } catch {
    // statistica nu strică nimic
  }
}
