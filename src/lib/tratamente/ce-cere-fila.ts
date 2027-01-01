/** Ce date cere fiecare filă din Tratamente (promptul 54, §3): numai ce arată; restul, la deschiderea unui formular. */
export function ceCereFila({ tab, formular, aplicareDinUrl }: {
  tab: 'aplicari' | 'plan' | 'capcane' | 'analize'
  /** E deschis un formular de tratament sau de plan nou. */
  formular: boolean
  /** Adresa cere o aplicare anume (`?aplicare=`). */
  aplicareDinUrl: boolean
}): { tratamente: boolean; jurnal: boolean } {
  // Catalogul, volumele de soluție și vremea: fila Aplicări, fila Plan și formularele.
  const tratamente = tab === 'aplicari' || tab === 'plan' || formular
  // Lucrările și aplicările: în plus, Analizele (avertizările de pe analiză) și o aplicare cerută din adresă.
  return { tratamente, jurnal: tratamente || tab === 'analize' || aplicareDinUrl }
}
