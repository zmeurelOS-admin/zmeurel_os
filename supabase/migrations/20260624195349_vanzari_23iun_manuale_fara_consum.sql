-- 52: corectură de date a fermei Zmeurel. Pe o bază fără ferma aceea (nouă, de test) nu face nimic; unde ferma
-- există, efectul e cel dinainte. E deja aplicată în producție: nu se rulează din nou.
do $garda_ferma$
begin
  if not exists (select 1 from public.tenants where id = '99485d6b-f186-49db-a379-bb9a12d34968') then -- 52
    raise notice 'Ferma lipsește: corectura de date nu se aplică.'; -- 52
    return; -- 52
  end if; -- 52

-- Vânzări 23 iun — comenzi manuale noi
INSERT INTO miscari_stoc (id, tenant_id, locatie_id, produs, calitate, depozit, tip_miscare, cantitate_kg, referinta_id, data, tip, cantitate_cal1, cantitate_cal2, observatii, created_at)
VALUES (gen_random_uuid(), '99485d6b-f186-49db-a379-bb9a12d34968', '5e5a6ed8-bbfb-4783-af87-bdf8f182dcc8', 'Zmeură', 'cal1', 'fresh', 'vanzare', 5, 'f6146baf-9aa9-4321-8b62-1f7109812947', '2026-06-23', 'vanzare', -5, 0, 'Consum stoc prin livrare comanda', '2026-06-23 18:00:00+00');

INSERT INTO miscari_stoc (id, tenant_id, locatie_id, produs, calitate, depozit, tip_miscare, cantitate_kg, referinta_id, data, tip, cantitate_cal1, cantitate_cal2, observatii, created_at)
VALUES (gen_random_uuid(), '99485d6b-f186-49db-a379-bb9a12d34968', '5e5a6ed8-bbfb-4783-af87-bdf8f182dcc8', 'Zmeură', 'cal1', 'fresh', 'vanzare', 2, 'acf783b6-6b4c-46ca-a55c-d91abd86e2c5', '2026-06-23', 'vanzare', -2, 0, 'Consum stoc prin livrare comanda', '2026-06-23 18:00:00+00');

INSERT INTO miscari_stoc (id, tenant_id, locatie_id, produs, calitate, depozit, tip_miscare, cantitate_kg, referinta_id, data, tip, cantitate_cal1, cantitate_cal2, observatii, created_at)
VALUES (gen_random_uuid(), '99485d6b-f186-49db-a379-bb9a12d34968', '5e5a6ed8-bbfb-4783-af87-bdf8f182dcc8', 'Zmeură', 'cal1', 'fresh', 'vanzare', 5, '59c8df98-790e-4923-8eba-c3f0cc3e9064', '2026-06-23', 'vanzare', -5, 0, 'Consum stoc prin livrare comanda', '2026-06-23 18:00:00+00');

INSERT INTO miscari_stoc (id, tenant_id, locatie_id, produs, calitate, depozit, tip_miscare, cantitate_kg, referinta_id, data, tip, cantitate_cal1, cantitate_cal2, observatii, created_at)
VALUES (gen_random_uuid(), '99485d6b-f186-49db-a379-bb9a12d34968', '5e5a6ed8-bbfb-4783-af87-bdf8f182dcc8', 'Zmeură', 'cal1', 'fresh', 'vanzare', 1, 'a1b6f56f-2535-434a-9e5a-7834c476fa62', '2026-06-23', 'vanzare', -1, 0, 'Consum stoc prin livrare comanda', '2026-06-23 18:00:00+00');

INSERT INTO miscari_stoc (id, tenant_id, locatie_id, produs, calitate, depozit, tip_miscare, cantitate_kg, referinta_id, data, tip, cantitate_cal1, cantitate_cal2, observatii, created_at)
VALUES (gen_random_uuid(), '99485d6b-f186-49db-a379-bb9a12d34968', '5e5a6ed8-bbfb-4783-af87-bdf8f182dcc8', 'Zmeură', 'cal1', 'fresh', 'vanzare', 1, 'a1eaaa76-4a24-49e1-ad79-e63e4e43a27d', '2026-06-23', 'vanzare', -1, 0, 'Cadou gratuit', '2026-06-23 18:00:00+00');
end
$garda_ferma$;
