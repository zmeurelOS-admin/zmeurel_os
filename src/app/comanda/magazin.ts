/**
 * Pagina afacerii lui Andrei (`zmeurel.ro`, `comanda.zmeurel.ro`): numele și domeniile rămân „Zmeurel” (promptul 32,
 * promptul 36). Sursa unică pentru restul aplicației (manifestul, proxy-ul, redirecționarea), ca numele vechi să stea
 * doar în folderul ei. Numele domeniilor sunt în `hosturi.json`, citit și de `next.config.js`.
 *
 * În extrasezon (promptul 51) magazinul vechi e retras: toate cele trei domenii arată „Revenim în sezon”.
 */
import hosturi from './hosturi.json'

/** Domeniul magazinului, dacă `SHOP_DOMAIN` nu e pus. */
export const DOMENIU_MAGAZIN_IMPLICIT = hosturi.domeniuMagazinImplicit

/** Domeniile unde `/` e pagina afacerii, nu platforma. */
export const HOSTURI_AFACERE: readonly string[] = hosturi.hosturiAfacere

/** Numele afacerii (manifestul de pe domeniile ei, eticheta iconiței). */
export const NUME_MAGAZIN = 'Zmeurel'

/** Adresa canonică a paginii. */
export const ADRESA_PAGINII = `https://${hosturi.hosturiAfacere[0]}`

export const DESCRIERE_PAGINA =
  'Zmeura proaspătă din Văratec se coace din nou în iunie. Scrie-ne pe WhatsApp și te anunțăm când începem livrările.'

/** Toate hosturile care arată pagina: cele ale afacerii, domeniul magazinului și `SHOP_DOMAIN`, dacă e pus. */
export function hosturiExtrasezon(shopDomain: string | undefined = process.env.SHOP_DOMAIN): string[] {
  const dinMediu = shopDomain?.trim().toLowerCase()
  return [...new Set([...HOSTURI_AFACERE, DOMENIU_MAGAZIN_IMPLICIT, ...(dinMediu ? [dinMediu] : [])])]
}

/** `host` e antetul `Host`, cu sau fără port. */
export function esteHostExtrasezon(host: string | null | undefined): boolean {
  const nume = (host ?? '').split(':')[0]?.toLowerCase().replace(/\.$/, '') ?? ''
  return hosturiExtrasezon().includes(nume)
}

/* Telefonul și mesajele paginii (numărul de suport al platformei e separat, în `lib/support.ts`). */
const TELEFON_INTERNATIONAL = '40752953048'
export const TELEFON_AFISAT = '0752 953 048'
export const LINK_TELEFON = `tel:+${TELEFON_INTERNATIONAL}`

const linkWhatsApp = (mesaj: string) => `https://wa.me/${TELEFON_INTERNATIONAL}?text=${encodeURIComponent(mesaj)}`
export const LINK_ANUNT = linkWhatsApp('Bună ziua! Anunțați-mă când începe zmeura.')
export const LINK_BUTASI = linkWhatsApp('Bună ziua! Mă interesează butașii de zmeură.')
