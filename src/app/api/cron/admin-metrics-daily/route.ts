import { NextResponse } from 'next/server'

import { captureApiError } from '@/lib/monitoring/report-error'
import { getSupabaseAdmin } from '@/lib/supabase/admin'

export const runtime = 'nodejs'

function hasValidCronSecret(request: Request): boolean {
  const expected = process.env.CRON_SECRET
  if (!expected) return false

  const headerSecret = request.headers.get('x-cron-secret')
  const bearer = request.headers.get('authorization')
  const bearerSecret = bearer?.startsWith('Bearer ') ? bearer.slice(7) : null

  return headerSecret === expected || bearerSecret === expected
}

/**
 * Curățarea tabelelor de măsurare (promptul 50): vizite peste 12 luni, erori din browser peste 90 de zile.
 * Rulează separat de restul cronului, cu eroarea ei: metricile de mai jos pică azi (`refresh_tenant_metrics_daily`
 * cere `auth.uid()`, promptul 52), iar ce e după ele nu mai ajunge să ruleze.
 */
async function curataMasurarea(supabase: ReturnType<typeof getSupabaseAdmin>) {
  try {
    const { data, error } = await supabase.rpc('curata_masurarea')
    if (!error) return { ok: true, sterse: data }
    // Fără migrare nu e nimic de curățat și nimic de raportat.
    if (error.code === 'PGRST202' || error.code === '42883') return { ok: false, motiv: 'lipseste_migrarea' }
    captureApiError(error, { route: '/api/cron/admin-metrics-daily', tags: { pas: 'curata_masurarea' } })
  } catch (error) {
    captureApiError(error, { route: '/api/cron/admin-metrics-daily', tags: { pas: 'curata_masurarea' } })
  }
  return { ok: false, motiv: 'eroare' }
}

export async function GET(request: Request) {
  if (!hasValidCronSecret(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const curatare = await curataMasurarea(getSupabaseAdmin())

  try {
    const supabase = getSupabaseAdmin()
    const today = new Date().toISOString().slice(0, 10)
    const { data, error } = await supabase.rpc('refresh_tenant_metrics_daily', { p_date: today })

    if (error) {
      throw error
    }

    const aiConversationRetentionCutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()
    const { error: cleanupError } = await supabase
      .from('ai_conversations')
      .delete()
      .lt('created_at', aiConversationRetentionCutoff)

    if (cleanupError) {
      throw cleanupError
    }

    return NextResponse.json({ ok: true, metrics: data, curatare })
  } catch (error) {
    captureApiError(error, { route: '/api/cron/admin-metrics-daily' })
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to refresh metrics', curatare },
      { status: 500 }
    )
  }
}
