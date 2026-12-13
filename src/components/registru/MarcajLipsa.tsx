const TEXT = 'Nu scrie cum s-a plătit; e socotit numerar'

/** Punctul discret de lângă suma unui rând fără metodă notată (nu apare în PDF și Excel). */
export function MarcajLipsa() {
  return <span role="img" aria-label={TEXT} title={TEXT} className="inline-block size-1.5 shrink-0 self-center rounded-full bg-warning" />
}
