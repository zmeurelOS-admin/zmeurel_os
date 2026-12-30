/** Evenimentele vizitatorilor fără cont (promptul 50). Aceleași nume ca în `noteaza_eveniment_vizitator`. */
export const EVENIMENTE_VIZITATOR = ['vizita', 'demo_deschis', 'demo_pornit', 'inregistrare_inceputa'] as const

export type EvenimentVizitator = (typeof EVENIMENTE_VIZITATOR)[number]

export function esteEvenimentVizitator(valoare: unknown): valoare is EvenimentVizitator {
  return (EVENIMENTE_VIZITATOR as readonly unknown[]).includes(valoare)
}

/** Paginile publice pe care se numără vizita și se arată întrebarea de acord. */
const PAGINI_PUBLICE = ['/', '/start', '/login', '/register', '/termeni', '/confidentialitate', '/ajutor']

export function estePaginaPublica(pathname: string): boolean {
  return PAGINI_PUBLICE.includes(pathname)
}

/** Nu se numără niciodată: raportul public, invitația, livratorul, pagina afacerii. */
export function estePaginaExclusa(pathname: string): boolean {
  return /^\/(a|invite|livrator|comanda)(\/|$)/.test(pathname)
}

const ROBOTI =
  /googlebot|bingbot|yandexbot|duckduckbot|baiduspider|applebot|ahrefsbot|semrushbot|mj12bot|petalbot|bytespider|facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|telegrambot|whatsapp\/|crawler|spider|lighthouse|curl\/|wget\/|python-requests/i

export function esteRobot(userAgent: string | null | undefined): boolean {
  return !userAgent || ROBOTI.test(userAgent)
}
