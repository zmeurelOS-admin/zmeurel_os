-- Anularea migrării 20261213200000_operator_drum_minim.sql (promptul 46).
-- Se rulează DUPĂ anulare-46-citire.sql: politicile planului folosesc parcela_e_a_fermei.

begin;
set local lock_timeout = '3s';

drop function if exists public.clienti_pentru_comenzi();
drop function if exists public.culegatori_pentru_module();
drop function if exists public.parcele_pentru_module();
drop function if exists public.tratamente_vechi();
drop function if exists public.parcela_e_a_fermei(uuid);

notify pgrst, 'reload schema';
commit;
