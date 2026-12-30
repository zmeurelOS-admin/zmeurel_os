-- 52: corectură de date a fermei Zmeurel. Pe o bază fără ferma aceea (nouă, de test) nu face nimic; unde ferma
-- există, efectul e cel dinainte. E deja aplicată în producție: nu se rulează din nou.
do $garda_ferma$
begin
  if not exists (select 1 from public.tenants where id = '99485d6b-f186-49db-a379-bb9a12d34968') then -- 52
    raise notice 'Ferma lipsește: corectura de date nu se aplică.'; -- 52
    return; -- 52
  end if; -- 52

-- 1. Corectez Gabriela: 5kg → 3kg, 200lei → 120lei
UPDATE comenzi SET cantitate_kg = 3, total = 120 
WHERE id = 'b781be35-3920-4225-aefa-66540ad35b0b';

UPDATE vanzari SET cantitate_kg = 3 
WHERE id = 'ed96e9f5-0c74-45a6-bb3f-96630f57cba2';

UPDATE miscari_stoc SET cantitate_kg = 3 
WHERE referinta_id = 'ed96e9f5-0c74-45a6-bb3f-96630f57cba2' AND tip = 'vanzare';

-- 2. Șterg comenzile test Andrei Popa
DELETE FROM comenzi WHERE client_nume_manual = 'Andrei Popa' AND demo_seed_id IS NULL;
end
$garda_ferma$;
