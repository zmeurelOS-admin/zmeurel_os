-- 52: corectură de date a fermei Zmeurel. Pe o bază fără ferma aceea (nouă, de test) nu face nimic; unde ferma
-- există, efectul e cel dinainte. E deja aplicată în producție: nu se rulează din nou.
do $garda_ferma$
begin
  if not exists (select 1 from public.tenants where id = '99485d6b-f186-49db-a379-bb9a12d34968') then -- 52
    raise notice 'Ferma lipsește: corectura de date nu se aplică.'; -- 52
    return; -- 52
  end if; -- 52

-- Recoltare suplimentară REC5234 — 1.5 kg pe 23 iunie
INSERT INTO miscari_stoc (
  id, tenant_id, locatie_id, produs, calitate, depozit,
  tip_miscare, cantitate_kg, referinta_id, data,
  tip, cantitate_cal1, cantitate_cal2,
  observatii, created_at
) VALUES (
  gen_random_uuid(),
  '99485d6b-f186-49db-a379-bb9a12d34968',
  '5e5a6ed8-bbfb-4783-af87-bdf8f182dcc8',
  'Zmeură', 'cal1', 'fresh',
  'recoltare', 1.5,
  '7c5e0bdb-1181-4035-a2f8-6a9973b48cc7',
  '2026-06-23',
  'recoltare', 1.5, 0,
  'Recoltare suplimentară REC5234',
  '2026-06-23 17:00:00+00'
);
end
$garda_ferma$;
