-- Anularea migrării 20261213120000_livrare_magazin_fara_authenticated.sql (promptul 42, §2).
-- Redă drepturile de dinainte: operatorii cu „Scrie” pe Livrări pot din nou livra cu plata aleasă de ei.
begin;
grant execute on function public.deliver_shop_order_atomic(uuid, text) to authenticated;
grant execute on function public.deliver_shop_order_atomic_partial(uuid, numeric, text, date) to authenticated;
commit;
