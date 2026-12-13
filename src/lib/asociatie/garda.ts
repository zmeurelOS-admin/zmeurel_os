/** Gărzile de server ale Asociației (promptul 47). Oprită: paginile și rutele API răspund 404, fără să atingă baza. */
import { notFound } from 'next/navigation'
import { NextResponse } from 'next/server'

import { asociatiaActiva } from '@/lib/asociatie/activa'

/** Pentru server components: primul rând al paginii (sau al layout-ului). */
export function cereAsociatiaActiva(): void {
  if (!asociatiaActiva()) notFound()
}

/** Pentru rutele API: `const oprit = raspunsAsociatieOprita(); if (oprit) return oprit`. */
export function raspunsAsociatieOprita(): NextResponse | null {
  if (asociatiaActiva()) return null
  return NextResponse.json({ ok: false, success: false, error: 'Nu există.' }, { status: 404 })
}
