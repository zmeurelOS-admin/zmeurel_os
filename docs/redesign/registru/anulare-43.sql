-- Anularea migrării 20261214100000_registru_incasari_plati.sql (promptul 43). O rulează Andrei, doar la nevoie.
--
-- Scoate triggerele, funcțiile și tabelul `vanzari_incasari`. Se pierd metoda și documentul notate pe vânzări; sumele și
-- zilele de pe `vanzari` rămân cum sunt. Rândurile scrise în `vanzari_butasi_plati` rămân (sunt plăți reale).
-- Coloanele noi (document, metodă, denumire, adresă) rămân: aplicația le folosește dacă există și nu încurcă nimic.
begin;

drop trigger if exists vanzari_jurnal_incasari on public.vanzari;
drop trigger if exists vanzari_butasi_jurnal on public.vanzari_butasi;
drop trigger if exists vanzari_butasi_plati_inainte on public.vanzari_butasi_plati;

drop function if exists public.noteaza_incasare(text, uuid, uuid, date, text, text, text);
drop function if exists public.vanzari_jurnal_incasari();
drop function if exists public.vanzari_butasi_jurnal();
drop function if exists public.vanzari_butasi_plati_inainte();
drop function if exists public.jurnal_istoric_vanzare(public.vanzari);
drop function if exists public.jurnal_istoric_butasi(public.vanzari_butasi);
drop function if exists public.vanzare_suma_primita(public.vanzari);
drop function if exists public.vanzare_incasata(text);
drop function if exists public.metoda_din_antet();

drop table if exists public.vanzari_incasari;

notify pgrst, 'reload schema';
commit;

-- Coloanele, doar dacă vrei să le scoți și pe ele (se pierd documentele notate):
-- alter table public.cheltuieli_diverse drop column document_tip, drop column document_nr;
-- alter table public.investitii drop column metoda_plata, drop column document_tip, drop column document_nr;
-- alter table public.vanzari_butasi_plati drop column metoda, drop column document_tip, drop column document_nr, drop column origine;
-- alter table public.farmer_legal_docs drop column registru_denumire, drop column adresa_sediu;
