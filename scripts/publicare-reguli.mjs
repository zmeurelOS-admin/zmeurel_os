/**
 * Când rulează proba de pe site după o publicare (promptul 56, §2). Funcție pură; citirea din GitHub e în
 * `asteapta-publicarea.mjs`.
 *
 * `publicari`: publicările în producție anunțate de Vercel, cea mai nouă prima: `{ sha, stare, contine }`, cu `stare`
 * 'success' | 'failure' | 'pending' și `contine` = conține commitul urmărit (e el sau unul de după el).
 */
export function hotaraste({ sha, headMain, publicari, expirat }) {
  const reusita = publicari.find((p) => p.stare === 'success')
  if (reusita?.contine) {
    return {
      actiune: 'ruleaza',
      nota: reusita.sha === sha ? '' : `Proba rulează pe publicarea mai nouă ${reusita.sha.slice(0, 8)}, care conține commitul.`,
    }
  }

  // Publicarea vârfului din main a picat: commitul nu mai are cum ajunge în producție.
  const varf = publicari.find((p) => p.sha === headMain && p.contine)
  if (varf?.stare === 'failure') {
    return { actiune: 'esec', nota: `Publicarea Vercel pentru ${varf.sha.slice(0, 8)} a eșuat.` }
  }

  if (!expirat) return { actiune: 'asteapta', nota: '' }

  const proprieReusita = publicari.some((p) => p.sha === sha && p.stare === 'success')
  const maiNoua = publicari.find((p) => p.contine && p.sha !== sha)
  if (!proprieReusita && maiNoua) {
    return {
      actiune: 'sarita',
      nota: `Publicarea commitului ${sha.slice(0, 8)} a fost sărită sau anulată: a venit ${maiNoua.sha.slice(0, 8)}. Proba rămâne pentru rularea ei.`,
    }
  }
  return { actiune: 'esec', nota: `Vercel n-a anunțat o publicare reușită pentru ${sha.slice(0, 8)} în timpul de așteptare.` }
}
