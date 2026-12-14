/** Trimite poza (deja micșorată) la `/api/factura-din-poza`. Nu aruncă: erorile vin cu mesajul lor. */
import { facturaCititaSchema, type FacturaCitita } from './schema'

export type CitireFactura = { ok: true; factura: FacturaCitita } | { ok: false; cod: string; mesaj: string }

export const NU_AM_PUTUT_CITI = 'Nu am putut citi acum.'

export async function citesteFactura(poza: Blob): Promise<CitireFactura> {
  try {
    const form = new FormData()
    form.set('poza', poza, 'factura.jpg')
    const raspuns = await fetch('/api/factura-din-poza', { method: 'POST', body: form })
    const corp = (await raspuns.json().catch(() => null)) as { ok?: boolean; factura?: unknown; error?: { code?: string; message?: string } } | null
    const factura = raspuns.ok && corp?.ok ? facturaCititaSchema.safeParse(corp.factura) : null
    if (factura?.success) return { ok: true, factura: factura.data }
    return { ok: false, cod: corp?.error?.code ?? 'AI_INDISPONIBIL', mesaj: corp?.error?.message ?? NU_AM_PUTUT_CITI }
  } catch {
    return { ok: false, cod: 'FARA_INTERNET', mesaj: NU_AM_PUTUT_CITI }
  }
}
