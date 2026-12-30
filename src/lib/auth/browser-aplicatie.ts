/**
 * Browserul din interiorul Facebook, Messenger sau Instagram (reclama se deschide acolo). Google refuză intrarea în
 * astfel de ferestre („disallowed_useragent”), așa că acolo punem emailul primul (promptul 50).
 */
export function esteBrowserDinAplicatie(userAgent: string | null | undefined): boolean {
  return /\b(FBAN|FBAV|FB_IAB|FB4A|FBIOS|MessengerForiOS)\b|\bInstagram\b/i.test(userAgent ?? '')
}
