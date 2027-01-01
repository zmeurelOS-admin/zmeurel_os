-- 20270101100000_produs_activ_fara_acte.sql (promptul 54, §4). NEAPLICATĂ la scriere.
-- Ordinea: întâi aplicația publicată (magazinul public cere singur actele), apoi migrarea.
begin;

create or replace function public.enforce_produse_requires_legal_docs()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (
    (tg_op = 'INSERT' and coalesce(new.association_listed, false) = true) -- 54: produsul activ nu mai cere actele
    or
    (tg_op = 'UPDATE' and (
      (coalesce(new.association_listed, false) = true and coalesce(new.status, 'inactiv') = 'activ' and coalesce(old.status, 'inactiv') is distinct from coalesce(new.status, 'inactiv')) -- 54: reactivarea cere actele doar la un produs listat
      or
      (coalesce(new.association_listed, false) = true and coalesce(old.association_listed, false) is distinct from coalesce(new.association_listed, false))
      or
      (old.tenant_id is distinct from new.tenant_id and coalesce(new.association_listed, false) = true) -- 54: la fel la mutarea pe altă fermă
    ))
  ) then
    if not public.is_legal_docs_complete(new.tenant_id) then
      raise exception 'Completează documentele legale înainte de publicarea produselor.';
    end if;
  end if;

  return new;
end;
$$;

revoke execute on function public.enforce_produse_requires_legal_docs() from public, anon, authenticated;
grant execute on function public.enforce_produse_requires_legal_docs() to service_role;

commit;
