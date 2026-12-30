-- 52: corectură de date a fermei Zmeurel. Pe o bază fără ferma aceea (nouă, de test) nu face nimic; unde ferma
-- există, efectul e cel dinainte. E deja aplicată în producție: nu se rulează din nou.
do $garda_ferma$
begin
  if not exists (select 1 from public.tenants where id = '99485d6b-f186-49db-a379-bb9a12d34968') then -- 52
    raise notice 'Ferma lipsește: corectura de date nu se aplică.'; -- 52
    return; -- 52
  end if; -- 52

-- Șterge recoltarea + mișcarea de stoc asociată
DELETE FROM miscari_stoc WHERE referinta_id = 'e19abb44-5f15-40ff-a3bc-d2317eec58e7';
DELETE FROM recoltari WHERE id = 'e19abb44-5f15-40ff-a3bc-d2317eec58e7';
end
$garda_ferma$;
