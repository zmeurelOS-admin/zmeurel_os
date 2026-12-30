-- 52: corectură de date a fermei Zmeurel. Pe o bază fără ferma aceea (nouă, de test) nu face nimic; unde ferma
-- există, efectul e cel dinainte. E deja aplicată în producție: nu se rulează din nou.
do $garda_ferma$
begin
  if not exists (select 1 from public.tenants where id = '99485d6b-f186-49db-a379-bb9a12d34968') then -- 52
    raise notice 'Ferma lipsește: corectura de date nu se aplică.'; -- 52
    return; -- 52
  end if; -- 52

-- Șterg mișcarea duplicat de 0.5 kg pe recoltarea de 9 kg
DELETE FROM miscari_stoc WHERE id = '3107844b-f998-4b66-9cfa-9e301e627bf7';

-- Corectez 9.5 → 9 pe recoltarea de 9 kg
UPDATE miscari_stoc SET cantitate_kg = 9 WHERE id = '7fb4123e-5e7e-4951-8b47-8901353c0b98';

-- Corectez 9 → 8 pe recoltarea de 8 kg
UPDATE miscari_stoc SET cantitate_kg = 8 WHERE id = 'dff30352-0329-4cba-9a8b-b1b0a0c58ce3';
end
$garda_ferma$;
