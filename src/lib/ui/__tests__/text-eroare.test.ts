import { describe, expect, it } from 'vitest'

import { toUserFacingErrorMessage } from '@/lib/ui/error-messages'
import { TEXT_FARA_DREPT, TEXT_FARA_INTERNET, TEXT_SESIUNE, textEroare, textEroareAuth } from '@/lib/ui/text-eroare'

const REZERVA = 'Clientul nu s-a salvat.'
const CU_INDEMN = 'Clientul nu s-a salvat. Încearcă din nou.'

describe('textEroare: ce vede omul când ceva nu merge', () => {
  it.each([
    ['fără internet', new TypeError('Failed to fetch'), TEXT_FARA_INTERNET],
    ['fără internet, Safari', { message: 'TypeError: Load failed' }, TEXT_FARA_INTERNET],
    ['sesiune expirată', { code: 'PGRST301', message: 'JWT expired' }, TEXT_SESIUNE],
    ['fără drept', { code: '42501', message: 'new row violates row-level security policy for table "clienti"' }, TEXT_FARA_DREPT],
    ['regulă a bazei', { code: '23505', message: 'duplicate key value violates unique constraint "x"' }, CU_INDEMN],
    ['nume tehnic', new Error('PRET_INVALID_abc_def'), CU_INDEMN],
    ['mesaj în engleză', new Error('Something is missing'), CU_INDEMN],
    ['gol', undefined, CU_INDEMN],
    ['al aplicației, cu diacritice', new Error('Numărul e deja la alt client.'), 'Numărul e deja la alt client.'],
    ['al aplicației, fără diacritice', new Error('Clientul are comenzi deschise.'), 'Clientul are comenzi deschise.'],
  ])('%s', (_nume, cauza, asteptat) => {
    expect(textEroare(cauza, REZERVA)).toBe(asteptat)
  })

  it('nu dublează îndemnul', () => {
    expect(textEroare(null, 'Nu s-a salvat. Verifică internetul și încearcă din nou.')).toBe('Nu s-a salvat. Verifică internetul și încearcă din nou.')
  })

  it('mesajele scurte (toast) nu arată nici ele engleză', () => {
    expect(toUserFacingErrorMessage(new Error('Unsupported state: value is required'))).toBe('Nu s-a putut salva. Încearcă din nou.')
    expect(toUserFacingErrorMessage(new Error('Failed to fetch'))).toBe(TEXT_FARA_INTERNET)
  })
})

describe('textEroareAuth', () => {
  it.each([
    [{ code: 'invalid_credentials', message: 'Invalid login credentials' }, /Email sau parolă greșite/],
    [{ message: 'Failed to fetch' }, /internet/],
    [{ code: 'same_password', message: 'New password should be different from the old password.' }, /deja/],
    [{ code: 'weak_password', message: 'Password should be at least 8 characters' }, /ușor de ghicit/],
    [{ code: 'over_email_send_rate_limit', message: 'For security purposes, you can only request this after 42 seconds.' }, /Prea multe încercări/],
    [{ message: 'Unable to validate email address: invalid format' }, /nu e scris corect/],
    [{ message: 'Auth session missing!' }, /expirat/],
    [{ code: 'unexpected_failure', message: 'Database error creating new user' }, /^Nu am putut face contul\. Încearcă din nou\.$/],
  ])('%o', (cauza, asteptat) => {
    expect(textEroareAuth(cauza, 'Nu am putut face contul.')).toMatch(asteptat)
  })
})
