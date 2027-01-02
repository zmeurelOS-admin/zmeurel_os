// Promptul 57: funcțiile de vreme răspund doar serverului (cheia de serviciu) sau unui utilizator autentificat.
// Fără importuri: se testează și în Node.

/** Cheile de server din mediul funcției: cea veche (`service_role`) și, dacă există, cele noi (`sb_secret_…`). */
export function cheiDeServer(env: (nume: string) => string | undefined): string[] {
  const chei = [env('SUPABASE_SERVICE_ROLE_KEY')]
  try {
    const noi: unknown = JSON.parse(env('SUPABASE_SECRET_KEYS') ?? '{}')
    if (noi && typeof noi === 'object') chei.push(...(Object.values(noi) as unknown[]).map((v) => (typeof v === 'string' ? v : '')))
  } catch {
    // Variabilă scrisă altfel decât JSON: rămâne cheia veche.
  }
  return chei.filter((cheie): cheie is string => Boolean(cheie))
}

const amprenta = async (text: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))

/** Compară amprentele, toate până la capăt: timpul nu spune cât din cheie s-a potrivit. */
export async function esteCheieDeServer(prezentate: string[], chei: string[]): Promise<boolean> {
  let gasita = 0
  for (const prezentata of prezentate.filter(Boolean)) {
    const a = await amprenta(prezentata)
    for (const cheie of chei) {
      const b = await amprenta(cheie)
      let diferente = 0
      for (let i = 0; i < a.length; i += 1) diferente |= a[i] ^ b[i]
      gasita |= diferente === 0 ? 1 : 0
    }
  }
  return gasita === 1
}

/** Pentru jurnal: doar forma cheii, niciodată o parte din ea. */
export function formaCheii(cheie: string): 'lipsă' | 'jwt' | 'sb' | 'alta' {
  if (!cheie) return 'lipsă'
  if (/^sb_(secret|publishable)_/.test(cheie)) return 'sb'
  return cheie.split('.').length === 3 ? 'jwt' : 'alta'
}
