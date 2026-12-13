/**
 * Comutatorul Asociației (promptul 47: Asociația e pe pauză). Un singur loc: oprit implicit, pornit doar cu
 * `NEXT_PUBLIC_ASOCIATIE_ACTIVA=1`. Valoarea se fixează la build (variabilă `NEXT_PUBLIC_`), deci schimbarea ei în
 * Vercel cere un deploy nou. Fără importuri: îl folosesc și `proxy.ts`, și componentele din browser.
 */
export function asociatiaActiva(): boolean {
  return process.env.NEXT_PUBLIC_ASOCIATIE_ACTIVA === '1'
}
