-- Anularea promptului 50. Întâi se publică aplicația fără el. Tabelele rămân, ca să nu se piardă ce s-a strâns.
begin;
set local lock_timeout = '3s';
drop function if exists public.lansare_palnie(date, date, boolean);
drop function if exists public.lansare_conturi(date, date, boolean);
drop function if exists public.lansare_erori(date, date);
drop function if exists public.lansare_formulare(date, date, boolean, boolean);
drop function if exists public.lansare_feedback(boolean);
drop function if exists public.lansare_fapte(date, date, boolean);
drop function if exists public.lansare_conturi_baza(boolean);
drop function if exists public.curata_masurarea();
drop function if exists public.intreaba_feedback();
drop function if exists public.noteaza_eroare_client(jsonb, uuid, uuid);
drop function if exists public.noteaza_sursa_inscriere(jsonb);
drop function if exists public.noteaza_eveniment_vizitator(uuid, text, jsonb);
drop function if exists public.email_cont_ascuns(text);
alter table public.tenants alter column localitate set default 'Suceava';
notify pgrst, 'reload schema';
commit;
