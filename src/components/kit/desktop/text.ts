/**
 * Scara de text de desktop (promptul 37, §1): 20 (titlul fișei) / 18 (titlul paginii) / 15 (cifrele din bandă) /
 * 13.5 (baza) / 12.5 (secundar) / 12 (etichete). Doar în componentele de desktop (`check:kit`, regula `d-only`).
 * Mărimile vin din `--d-fs-*` (globals.css): „Mărimea: Mare” le urcă.
 */
export const dText = {
  /** 20 px — titlul fișei (`h2`). */
  fisa: 'text-d-fisa tracking-[-0.01em]',
  /** 18 px — titlul paginii (`h1`). */
  titlu: 'text-d-titlu tracking-[-0.01em]',
  /** 15 px — cifrele din banda antetului. */
  cifra: 'text-d-cifra tabular-nums',
  /** 13.5 px — text de bază, butoane, câmpuri, celule. */
  baza: 'text-d-baza',
  /** 12.5 px — a doua linie dintr-un rând, contextul. */
  secundar: 'text-d-secundar',
  /** 12 px — etichete, capete de tabel, pastile, contoare. Niciodată singurul text al unui buton. */
  eticheta: 'text-d-eticheta',
} as const

/** Conturul de focus pe desktop (mai subțire decât pe telefon). */
export const dFocus = 'outline-none focus-visible:ring-2 focus-visible:ring-primary/45'
