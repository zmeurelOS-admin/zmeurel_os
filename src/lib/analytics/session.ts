import { citesteCheie, scrieCheie } from '@/lib/storage/chei'

const CHEIE_SESIUNE = 'caiet_session_id'
export function getSessionId(): string {
  if (typeof window === 'undefined') return ''
  // Cheia veche se preia o dată (`citesteCheie`): sesiunea de analytics continuă cu același id.
  let sid = citesteCheie(CHEIE_SESIUNE, 'session')
  if (!sid) {
    sid = crypto.randomUUID()
    scrieCheie(CHEIE_SESIUNE, sid, 'session')
  }
  return sid
}
