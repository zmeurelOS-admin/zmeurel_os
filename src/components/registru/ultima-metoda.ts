/** Ultima metodă de plată folosită, pe utilizator și pe telefonul lui (promptul 43): următorul formular pornește cu ea. */
import { citesteMetoda, type MetodaPlata } from '@/lib/rapoarte/registru'
import { citesteCheie, scrieCheie } from '@/lib/storage/chei'

const cheie = (userId: string) => `caiet_metoda_plata_${userId}`

export const ultimaMetoda = (userId: string | null | undefined): MetodaPlata | null => (userId ? citesteMetoda(citesteCheie(cheie(userId))) : null)

/** Doar o alegere făcută se ține minte; „nimic ales” nu o șterge pe cea dinainte. */
export function retineMetoda(userId: string | null | undefined, metoda: MetodaPlata | null): void {
  if (userId && metoda) scrieCheie(cheie(userId), metoda)
}
