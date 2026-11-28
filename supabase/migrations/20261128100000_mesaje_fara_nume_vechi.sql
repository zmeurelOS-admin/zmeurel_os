-- Promptul 36, §B4: mesajele a două funcții de trigger nu mai spun „Zmeurel” (platforma e Caietul Fermei).
--
-- NEAPLICATĂ: o rulează Andrei, după verificare.
--
-- Doar textul mesajului se schimbă. Restul e identic cu definiția de acum din producție (migrările
-- 20260405007_restrict_tenant_association_approval.sql și 20260406003_farmer_legal_docs_and_publication_guard.sql,
-- neredefinite după aceea): aceeași semnătură (fără argumente, `returns trigger`), `language plpgsql`,
-- `security definer`, `set search_path = public`, același corp. Triggerele nu se ating (`create or replace` păstrează
-- funcția, deci și legătura cu triggerele `tenants_association_approval_superadmin_guard` și
-- `produse_legal_docs_guard`).
--
-- Aplicația: `src/lib/supabase/queries/produse.ts` recunoaște eroarea după începutul mesajului („Completează
-- documentele legale înainte de publicarea produselor”), deci merge și înainte, și după această migrare.
--
-- La final, drepturile ca înainte (migrarea 20261121090000_revoke_trigger_functions.sql): niciun rol al aplicației nu
-- le poate apela direct; doar service_role.

create or replace function public.enforce_tenant_association_approval_superadmin_only()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.is_association_approved is not distinct from new.is_association_approved then
    return new;
  end if;
  if public.is_superadmin() then
    return new;
  end if;
  raise exception 'Doar administratorul platformei (superadmin) poate modifica aprobarea pentru asociație.';
end;
$$;

create or replace function public.enforce_produse_requires_legal_docs()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (
    (tg_op = 'INSERT' and (coalesce(new.status, 'inactiv') = 'activ' or coalesce(new.association_listed, false) = true))
    or
    (tg_op = 'UPDATE' and (
      (coalesce(new.status, 'inactiv') = 'activ' and coalesce(old.status, 'inactiv') is distinct from coalesce(new.status, 'inactiv'))
      or
      (coalesce(new.association_listed, false) = true and coalesce(old.association_listed, false) is distinct from coalesce(new.association_listed, false))
      or
      (old.tenant_id is distinct from new.tenant_id and (coalesce(new.status, 'inactiv') = 'activ' or coalesce(new.association_listed, false) = true))
    ))
  ) then
    if not public.is_legal_docs_complete(new.tenant_id) then
      raise exception 'Completează documentele legale înainte de publicarea produselor.';
    end if;
  end if;

  return new;
end;
$$;

revoke execute on function public.enforce_tenant_association_approval_superadmin_only() from public, anon, authenticated;
grant execute on function public.enforce_tenant_association_approval_superadmin_only() to service_role;

revoke execute on function public.enforce_produse_requires_legal_docs() from public, anon, authenticated;
grant execute on function public.enforce_produse_requires_legal_docs() to service_role;

notify pgrst, 'reload schema';
