import type { VedereModul } from './useIdDinUrl'

/**
 * Ce primește o filă (Plan, Capcane, Analize, Magazia) ca să se arate ca listă + fișă pe desktop (promptul 36, §A2):
 * elementul ales din adresă (`?id=`), vederea (`?vedere=tabel`) și ce face un clic. Pe telefon fila nu primește
 * nimic din toate acestea și rămâne cum era.
 */
export interface VedereDesktopFila {
  idAles: string | null
  onAlege: (id: string, optiuni: { push: boolean }) => void
  vedere: VedereModul
  /** Clic pe un rând din tabel: trece pe listă cu elementul ales. */
  onDeschideDinTabel: (id: string) => void
}
