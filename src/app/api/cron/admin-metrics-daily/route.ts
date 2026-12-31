import { NextResponse } from 'next/server'

import { captureApiError } from '@/lib/monitoring/report-error'
import { getSupabaseAdmin } from '@/lib/supabase/admin'
import { adaugaZile } from '@/lib/tratamente/zile'
import { ziuaInRomania } from '@/lib/utils/bucharest-date'

export const runtime = 'nodejs'

const RUTA = '/api/cron/admin-metrics-daily'

/**
 * Ștergerea conversațiilor AI mai vechi de 90 de zile e **oprită** (promptul 52). N-a rulat niciodată, fiindcă
 * metricile picau înaintea ei, iar rândurile șterse nu se mai pot recupera: o pornește doar un „da” explicit al
 * lui Andrei. Până atunci nu se șterge nimic.
 */
const STERGE_CONVERSATIILE_AI: boolean = false

type Supabase = ReturnType<typeof getSupabaseAdmin>

function hasValidCronSecret(request: Request): boolean {
  const expected = process.env.CRON_SECRET
  if (!expected) return false

  const headerSecret = request.headers.get('x-cron-secret')
  const bearer = request.headers.get('authorization')
  const bearerSecret = bearer?.startsWith('Bearer ') ? bearer.slice(7) : null

  return headerSecret === expected || bearerSecret === expected
}

function raporteaza(error: unknown, pas: string) {
  captureApiError(error, { route: RUTA, tags: { pas } })
  return { ok: false as const, motiv: 'eroare' as const }
}

/**
 * `curata_masurarea` (promptul 50): vizite peste 12 luni, erori din browser peste 90 de zile.
 * `curata_incercarile_de_cont` (promptul 53): amprentele de la conturile noi, peste 2 zile.
 */
async function curata(supabase: Supabase, functie: 'curata_masurarea' | 'curata_incercarile_de_cont') {
  try {
    const { data, error } = await supabase.rpc(functie)
    if (!error) return { ok: true as const, sterse: data }
    // Fără migrare nu e nimic de curățat și nimic de raportat.
    if (error.code === 'PGRST202' || error.code === '42883') {
      return { ok: false as const, motiv: 'lipseste_migrarea' as const }
    }
    return raporteaza(error, functie)
  } catch (error) {
    return raporteaza(error, functie)
  }
}

/**
 * Metricile pe ziua de ieri, după ora României: cronul rulează dimineața devreme, iar ziua curentă abia a
 * început. Zilele rămase fără rând nu se completează de aici.
 */
async function scrieMetricile(supabase: Supabase) {
  try {
    const zi = adaugaZile(ziuaInRomania(), -1)
    const { data, error } = await supabase.rpc('refresh_tenant_metrics_daily', { p_date: zi })
    if (error) return raporteaza(error, 'metrici')
    return { ok: true as const, zi, rand: data }
  } catch (error) {
    return raporteaza(error, 'metrici')
  }
}

async function stergeConversatiileVechi(supabase: Supabase) {
  if (!STERGE_CONVERSATIILE_AI) return { ok: true as const, motiv: 'oprit' as const }
  try {
    const limita = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()
    const { error } = await supabase.from('ai_conversations').delete().lt('created_at', limita)
    if (error) return raporteaza(error, 'conversatii_ai')
    return { ok: true as const }
  } catch (error) {
    return raporteaza(error, 'conversatii_ai')
  }
}

export async function GET(request: Request) {
  if (!hasValidCronSecret(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = getSupabaseAdmin()
  // Pașii sunt independenți: fiecare își prinde și își raportează eroarea, deci unul picat nu îi oprește pe ceilalți.
  const curatare = await curata(supabase, 'curata_masurarea')
  const incercari = await curata(supabase, 'curata_incercarile_de_cont')
  const metrici = await scrieMetricile(supabase)
  const conversatiiAi = await stergeConversatiileVechi(supabase)

  const picat = [curatare, incercari, metrici, conversatiiAi].some((pas) => 'motiv' in pas && pas.motiv === 'eroare')
  return NextResponse.json({ ok: !picat, curatare, incercari, metrici, conversatiiAi }, { status: picat ? 500 : 200 })
}
