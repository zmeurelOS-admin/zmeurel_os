import { NextResponse } from 'next/server'

import { validateSameOriginMutation } from '@/lib/api/route-security'
import { adaugaUtm, utmDin } from '@/lib/masurare/sursa'
import { createClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'

/**
 * Închide sesiunea pe server (cookies httpOnly) și răspunde cu redirect 303 la `/start`.
 * Apelat prin POST nativ (formular) din banner/setări demo — fără fetch + `location.replace`.
 */
export async function POST(request: Request) {
  const invalid = validateSameOriginMutation(request)
  if (invalid) return invalid

  const supabase = await createClient()
  await supabase.auth.signOut()

  // Campania din adresa formularului merge mai departe (promptul 50).
  const tinta = adaugaUtm('/start', utmDin(new URL(request.url).searchParams), new URL(request.url).origin)
  return NextResponse.redirect(new URL(tinta, request.url), 303)
}
