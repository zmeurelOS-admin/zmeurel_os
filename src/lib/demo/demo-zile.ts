/**
 * Demo-ul trebuie să arate la fel în orice lună (promptul 55): datele sunt relative la ziua creării, iar ce ține de
 * sezonul curent (culesul pus pe parcele, stadiile, linia din plan făcută) nu trece în anul dinainte.
 */
export function nuInainteDeAnulAcesta(zi: string, azi: string): string {
  const intaiIanuarie = `${azi.slice(0, 4)}-01-01`
  return zi < intaiIanuarie ? intaiIanuarie : zi
}
