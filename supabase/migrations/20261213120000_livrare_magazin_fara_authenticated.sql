-- Promptul 42, §2: livrările vechi ale magazinului nu se mai pot chema cu sesiunea unui utilizator.
--
-- NEAPLICATĂ la scriere. O aplică Andrei, în editorul SQL Supabase. Se poate rula de mai multe ori.
--
-- `deliver_shop_order_atomic` și `deliver_shop_order_atomic_partial` livrează o comandă din magazin cu starea plății
-- aleasă de cine le cheamă (implicit „platit”) și îi lăsau să treacă și pe operatorii cu „Scrie” pe Livrări. Regula din
-- promptul 39: banii îi notează doar proprietarul, iar „la ușă” se livrează prin `set_shop_order_delivered`.
--
-- Nu le cheamă nimic: nici aplicația fermierului, nici magazinul, livratorul, cronurile, `supabase/functions` sau vreo
-- funcție ori vedere din bază (căutat pe 12.12.2026). Corpurile nu se schimbă și nu se șterge nimic; `service_role` își
-- păstrează dreptul, dar corpurile cer `auth.uid()`, deci practic ies din folosință.
--
-- Anulare: `docs/redesign/rls/anulare-magazin.sql`.

begin;

revoke execute on function public.deliver_shop_order_atomic(uuid, text) from public, anon, authenticated;
revoke execute on function public.deliver_shop_order_atomic_partial(uuid, numeric, text, date) from public, anon, authenticated;

do $$
begin
  if has_function_privilege('authenticated', 'public.deliver_shop_order_atomic(uuid, text)', 'execute')
    or has_function_privilege('anon', 'public.deliver_shop_order_atomic(uuid, text)', 'execute')
    or has_function_privilege('authenticated', 'public.deliver_shop_order_atomic_partial(uuid, numeric, text, date)', 'execute')
    or has_function_privilege('anon', 'public.deliver_shop_order_atomic_partial(uuid, numeric, text, date)', 'execute') then
    raise exception 'Funcțiile magazinului se pot chema în continuare cu sesiunea unui utilizator.';
  end if;
end;
$$;

commit;
