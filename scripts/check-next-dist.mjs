/** Regula simplă din `check:critical` (promptul 56): în `src/`, fără teste, nu se importă nimic din `next/dist`. */
import { importuriNextDist } from './build-reguli.mjs'

const abateri = importuriNextDist(process.cwd())
if (abateri.length > 0) {
  console.error(
    [
      '✖ Import din `next/dist` în src/:',
      ...abateri.map((a) => `  ${a}`),
      'Pe 1 ianuarie 2027 un astfel de import a dat 500 pe Vercel (/start și ecranele din cont), deși local mergea:',
      'modulul spre care Next redirecționează lipsea din funcție. Folosește API-ul public (`next/link`, `next/navigation`).',
    ].join('\n'),
  )
  process.exit(1)
}
console.log('✓ Niciun import din `next/dist` în src/.')
