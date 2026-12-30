-- 52: corectură de date a fermei Zmeurel. Pe o bază fără ferma aceea (nouă, de test) nu face nimic; unde ferma
-- există, efectul e cel dinainte. E deja aplicată în producție: nu se rulează din nou.
do $garda_ferma$
begin
  if not exists (select 1 from public.tenants where id = '99485d6b-f186-49db-a379-bb9a12d34968') then -- 52
    raise notice 'Ferma lipsește: corectura de date nu se aplică.'; -- 52
    return; -- 52
  end if; -- 52

UPDATE miscari_stoc
SET calitate = 'cal1',
    depozit = 'fresh',
    locatie_id = '25ee4a8a-f106-433b-9593-5940dc99cb87',  -- Maravilla 2 (are 10.5 kg)
    produs = 'Zmeură',
    cantitate_cal1 = -cantitate_kg,
    cantitate_cal2 = 0
WHERE id IN (
  '2f688926-cba3-458b-a5fa-accc75bcdcd5',
  '8b3dae31-1931-4580-8a4d-9a3438f1af94'
);
end
$garda_ferma$;
