/** Punctul discret de lângă suma unui rând fără metodă notată (nu apare în PDF și Excel). */
export function MarcajLipsa() {
  return (
    <span title="Nu scrie cum s-a plătit; e socotit numerar" className="inline-flex items-center">
      <span aria-hidden className="inline-block size-1.5 rounded-full bg-warning" />
      <span className="sr-only">metoda nu e notată</span>
    </span>
  )
}
