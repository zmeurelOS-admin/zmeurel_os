/**
 * Magazinul public și comanda de pe el cer Actele fermei din aplicație (promptul 54, §4): un produs poate fi activ și
 * fără ele (îl folosește ferma la comenzile ei), dar nu se vinde public. Se cheamă cu service role. `null` = nu s-a
 * putut verifica, iar atunci nu se arată și nu se primește nimic.
 */
type ClientRpc = {
  rpc: (fn: 'is_legal_docs_complete', args: { p_tenant_id: string }) => PromiseLike<{ data: unknown; error: unknown }>
}

export async function fermaAreActeComplete(admin: ClientRpc, tenantId: string): Promise<boolean | null> {
  const { data, error } = await admin.rpc('is_legal_docs_complete', { p_tenant_id: tenantId })
  return error ? null : data === true
}
