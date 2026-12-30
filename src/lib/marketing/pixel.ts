/**
 * Pixelul Meta (promptul 50, §8): pornit doar cu `NEXT_PUBLIC_META_PIXEL_ID` la build **și** cu „Accept” pe rândul lui.
 * Fără variabilă nu se încarcă nimic și nu apare nicio întrebare despre el.
 */
export const PIXEL_ID = (process.env.NEXT_PUBLIC_META_PIXEL_ID ?? '').trim()

export function pixelConfigurat(id: string = PIXEL_ID): boolean {
  return /^\d{5,20}$/.test(id)
}
