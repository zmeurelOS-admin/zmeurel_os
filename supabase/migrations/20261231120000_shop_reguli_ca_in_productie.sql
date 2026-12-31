-- Promptul 53, §7: `shop_products` și `shop_notify_requests` primesc și în repo regulile din producție (31.12.2026).
-- NEAPLICATĂ la scriere. În producție nu schimbă nimic: regulile de șters lipsesc deja, iar cea bună există.
-- Pe o bază făcută doar din migrări, orice cont putea schimba produsele magazinului și citi cererile clienților.

begin;
set local lock_timeout = '3s';

drop policy if exists "authenticated can all shop_products" on public.shop_products;
drop policy if exists "authenticated can select shop_notify_requests" on public.shop_notify_requests;
drop policy if exists "authenticated can update shop_notify_requests" on public.shop_notify_requests;

do $do$
begin
  -- Varianta din repo primește orice (`true`); cea din producție verifică telefonul și produsul și rămâne neatinsă.
  if exists (
    select 1 from pg_catalog.pg_policies p
     where p.schemaname = 'public' and p.tablename = 'shop_notify_requests'
       and p.policyname = 'anon can insert shop_notify_requests' and p.with_check = 'true'
  ) then
    alter policy "anon can insert shop_notify_requests" on public.shop_notify_requests
      with check (
        customer_phone is not null
        and length(trim(both from customer_phone)) >= 9
        and product_id is not null
        and exists (
          select 1 from public.shop_products
           where shop_products.id = shop_notify_requests.product_id and shop_products.available = true
        )
      );
  end if;
end;
$do$;

-- Vizitatorul fără cont: doar citește produsele și doar trimite o cerere (așa e în producție).
revoke all on public.shop_products from anon;
grant select on public.shop_products to anon;
revoke all on public.shop_notify_requests from anon;
grant insert on public.shop_notify_requests to anon;

commit;
