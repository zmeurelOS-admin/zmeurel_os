-- Anularea migrării 20261217100000_operator_drum_minim_rest.sql (promptul 48).
-- Se rulează DUPĂ celelalte două anulări.

begin;
set local lock_timeout = '3s';
drop function if exists public.recoltari_pentru_module();
drop function if exists public.aplicari_pentru_module();
drop function if exists public.setari_pentru_module();
drop function if exists public.produse_pentru_comenzi();
notify pgrst, 'reload schema';
commit;
