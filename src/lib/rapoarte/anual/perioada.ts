/** Perioada raportului anual (promptul 38-financiar, §4): `?an=2026` sau `?de=2026-03-01&pana=2026-11-30`. */
import type { PerioadaAnual } from './tipuri'

const ZI = /^(\d{4})-(\d{2})-(\d{2})$/

const ziValida = (value: string | null | undefined): string | null => {
  const text = String(value ?? '').trim()
  const match = ZI.exec(text)
  if (!match) return null
  const data = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  return data.getUTCFullYear() === Number(match[1]) && data.getUTCMonth() === Number(match[2]) - 1 && data.getUTCDate() === Number(match[3])
    ? text
    : null
}

export const dataRoScurta = (iso: string) => {
  const [an, luna, zi] = iso.slice(0, 10).split('-')
  return `${zi}.${luna}.${an}`
}

export function perioadaAn(an: number): PerioadaAnual {
  return { tip: 'an', start: `${an}-01-01`, end: `${an}-12-31`, eticheta: `anul ${an}`, an }
}

export function perioadaSezon(de: string, pana: string): PerioadaAnual {
  const [start, end] = de <= pana ? [de, pana] : [pana, de]
  return {
    tip: 'sezon',
    start,
    end,
    eticheta: `sezonul ${dataRoScurta(start)} – ${dataRoScurta(end)}`,
    an: Number(start.slice(0, 4)),
  }
}

/** Din parametrii adresei; orice lipsă sau greșeală → anul curent (`azi` = `AAAA-LL-ZZ`). */
export function perioadaDinParametri(
  parametri: { an?: string | null; de?: string | null; pana?: string | null },
  azi: string,
): PerioadaAnual {
  const de = ziValida(parametri.de)
  const pana = ziValida(parametri.pana)
  if (de && pana) return perioadaSezon(de, pana)
  const an = Number(parametri.an)
  if (Number.isInteger(an) && an >= 2000 && an <= 2100) return perioadaAn(an)
  return perioadaAn(Number(azi.slice(0, 4)))
}

export const inPerioada = (iso: string | null | undefined, perioada: Pick<PerioadaAnual, 'start' | 'end'>) => {
  const zi = String(iso ?? '').slice(0, 10)
  return zi.length === 10 && zi >= perioada.start && zi <= perioada.end
}

/** Lunile perioadei, `AAAA-LL`, în ordine. */
export function luniPerioada(perioada: Pick<PerioadaAnual, 'start' | 'end'>): string[] {
  const luni: string[] = []
  let an = Number(perioada.start.slice(0, 4))
  let luna = Number(perioada.start.slice(5, 7))
  const sfarsit = perioada.end.slice(0, 7)
  for (let pas = 0; pas < 240; pas += 1) {
    const cheie = `${an}-${String(luna).padStart(2, '0')}`
    if (cheie > sfarsit) break
    luni.push(cheie)
    luna += 1
    if (luna > 12) {
      luna = 1
      an += 1
    }
  }
  return luni
}

/** Adresa raportului pentru o perioadă. */
export function hrefPerioada(perioada: PerioadaAnual): string {
  return perioada.tip === 'an' ? `/rapoarte/anual?an=${perioada.an}` : `/rapoarte/anual?de=${perioada.start}&pana=${perioada.end}`
}
