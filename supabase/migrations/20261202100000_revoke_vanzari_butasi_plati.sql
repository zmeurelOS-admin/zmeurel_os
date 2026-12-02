-- Promptul 38, §3 (din raportul 37): `vanzari_butasi_plati` primise INSERT / UPDATE / DELETE pentru `authenticated`
-- din privilegiile implicite. RLS le bloca deja (există doar politica de select a proprietarului), iar plățile se scriu
-- doar prin RPC-ul `adauga_plata_butasi` (SECURITY DEFINER, doar proprietarul). Scoatem și privilegiile, ca tabelul
-- să rămână doar de citit pentru aplicație, indiferent de politici.
--
-- NU se aplică din aplicație: o aplică Andrei, din editorul SQL Supabase.

revoke insert, update, delete on public.vanzari_butasi_plati from authenticated;
