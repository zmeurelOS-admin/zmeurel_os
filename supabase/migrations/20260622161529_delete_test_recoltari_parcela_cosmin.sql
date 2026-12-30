-- 52: corectură de date a fermei Zmeurel. Pe o bază fără ferma aceea (nouă, de test) nu face nimic; unde ferma
-- există, efectul e cel dinainte. E deja aplicată în producție: nu se rulează din nou.
do $garda_ferma$
begin
  if not exists (select 1 from public.tenants where id = '99485d6b-f186-49db-a379-bb9a12d34968') then -- 52
    raise notice 'Ferma lipsește: corectura de date nu se aplică.'; -- 52
    return; -- 52
  end if; -- 52

-- Șterg recoltările test
DELETE FROM recoltari WHERE id IN (
  '801e5bfb-0577-46c7-877d-0bb878f0bdd6',
  '7adb4899-b2ab-4128-844d-21bf05a28346'
);

-- Șterg comanda test Cosmin (fără vânzare linkată, deci nu atinge stocul)
DELETE FROM comenzi WHERE id = '44d5ca62-d4d6-4966-9d6a-da536f473251';

-- Șterg parcela test
DELETE FROM parcele WHERE nume_parcela = 'PARCELA_REPORTS_SUITE';
end
$garda_ferma$;
