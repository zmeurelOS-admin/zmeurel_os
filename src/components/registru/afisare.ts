/** Textele rândurilor din registru, comune telefonului și desktopului. Pur, testat. */
import { formatLei, round2 } from '@/lib/format-ro'
import { totalExclus, type RandJurnal, type Registru, type Sume } from '@/lib/rapoarte/registru'

export const sumaRand = (rand: RandJurnal): { lei: number; incasare: boolean } => {
  const incasari = rand.incasariNumerar + rand.incasariBanca
  return rand.sursa === 'vanzare' || rand.sursa === 'butasi' ? { lei: incasari, incasare: true } : { lei: rand.platiNumerar + rand.platiBanca, incasare: false }
}

export const etichetaMetoda = (rand: Pick<RandJurnal, 'metoda'>): string => (rand.metoda === 'card' || rand.metoda === 'transfer' ? 'bancă' : 'numerar')

export const totalIncasari = (sume: Sume) => round2(sume.incasariNumerar + sume.incasariBanca)
export const totalPlati = (sume: Sume) => round2(sume.platiNumerar + sume.platiBanca)

/** Modulul din care vine rândul, cu rândul deschis. */
export function legaturaRand(rand: Pick<RandJurnal, 'sursa' | 'sursaId'>): { href: string; text: string } {
  switch (rand.sursa) {
    case 'vanzare':
      return { href: `/vanzari?deschide=${rand.sursaId}`, text: 'Deschide în Vânzări' }
    case 'butasi':
      return { href: `/vanzari-butasi?sezon=toate&id=${rand.sursaId}`, text: 'Deschide în Material săditor' }
    case 'investitie':
      return { href: `/cheltuieli?fila=investitii&deschide=${rand.sursaId}`, text: 'Deschide în Investiții' }
    default:
      return { href: `/cheltuieli?deschide=${rand.sursaId}`, text: 'Deschide în Cheltuieli' }
  }
}

/** „un rând” / „3 rânduri” / „20 de rânduri”. */
export function cate(numar: number, unul: string, mai: string): string {
  if (numar === 1) return unul
  const rest = numar % 100
  return `${numar} ${rest === 0 || rest >= 20 ? 'de ' : ''}${mai}`
}

export const cateOperatiuni = (numar: number) => cate(numar, 'o operațiune', 'operațiuni')

/** Ce trebuie știut despre cifre: manopera calculată, ce nu intră, ce nu e notat. Pentru perioada arătată. */
export function observatii(registru: Registru): string[] {
  const lista: string[] = []
  const manopera = registru.randuri.filter((rand) => rand.sursa === 'manopera')
  if (manopera.length > 0) {
    lista.push(`${cate(manopera.length, 'Un rând', 'rânduri')} de manoperă, ${formatLei(round2(manopera.reduce((suma, rand) => suma + rand.platiNumerar + rand.platiBanca, 0)))}: calculate din recoltări, ca plăți în numerar în ziua culesului.`)
  }
  const faraMetoda = registru.randuri.filter((rand) => rand.faraMetoda).length
  if (faraMetoda > 0) lista.push(`${cate(faraMetoda, 'Un rând', 'rânduri')} cu punct: nu scrie cum s-a plătit, deci ${faraMetoda === 1 ? 'e socotit' : 'sunt socotite'} numerar.`)
  const faraDocument = registru.randuri.filter((rand) => !rand.document).length
  if (faraDocument > 0) lista.push(`${cate(faraDocument, 'Un rând', 'rânduri')} fără document.`)
  if (registru.estimari.length > 0) lista.push(`${cate(registru.estimari.length, 'O estimare neinclusă', 'estimări neincluse')}, ${formatLei(totalExclus(registru.estimari))}.`)
  if (registru.viitoare.length > 0) lista.push(`${cate(registru.viitoare.length, 'O operațiune cu dată viitoare', 'operațiuni cu dată viitoare')} (${formatLei(totalExclus(registru.viitoare))}): intră la ziua lor.`)
  return lista
}
