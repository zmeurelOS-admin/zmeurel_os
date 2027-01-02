-- Promptul 57, §1. NEAPLICATĂ la scriere.
--
-- `stock_reservations.comanda_id` și `shop_order_id` sunt `ON DELETE SET NULL`, dar `stock_reservations_source_ref_check`
-- cere id-ul după `source_type`: ștergerea unei comenzi cu rezervare pică cu 23514 (`delete_comanda_atomic`, curățarea
-- demo-urilor, „Golește ferma”, „Șterge contul”). Rezervarea dispare odată cu comanda ei. Numele cheilor rămân.
--
-- Anulare (de rulat de mână, doar dacă e nevoie):
--   begin;
--   alter table public.stock_reservations
--     drop constraint stock_reservations_comanda_id_fkey,
--     add constraint stock_reservations_comanda_id_fkey
--       foreign key (comanda_id) references public.comenzi(id) on delete set null,
--     drop constraint stock_reservations_shop_order_id_fkey,
--     add constraint stock_reservations_shop_order_id_fkey
--       foreign key (shop_order_id) references public.shop_orders(id) on delete set null;
--   commit;

do $$
declare
  v_nume text;
  v_actiune "char";
begin
  foreach v_nume in array array['stock_reservations_comanda_id_fkey', 'stock_reservations_shop_order_id_fkey'] loop
    select confdeltype into v_actiune
    from pg_constraint
    where conrelid = 'public.stock_reservations'::regclass and conname = v_nume and contype = 'f';

    if not found then
      raise exception 'Promptul 57: cheia % nu există pe public.stock_reservations. Nu am schimbat nimic.', v_nume;
    end if;
    if v_actiune <> 'n' then
      raise exception 'Promptul 57: cheia % nu e pe SET NULL (confdeltype = %). Nu am schimbat nimic.', v_nume, v_actiune;
    end if;
  end loop;

  alter table public.stock_reservations
    drop constraint stock_reservations_comanda_id_fkey,
    add constraint stock_reservations_comanda_id_fkey
      foreign key (comanda_id) references public.comenzi(id) on delete cascade,
    drop constraint stock_reservations_shop_order_id_fkey,
    add constraint stock_reservations_shop_order_id_fkey
      foreign key (shop_order_id) references public.shop_orders(id) on delete cascade;
end
$$;
