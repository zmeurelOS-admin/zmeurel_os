-- Promptul 49: mesajul WhatsApp al fermei (anunțul către patiserii și magazine), salvat în `tenant_settings`.
-- NEAPLICATĂ la scriere. Se poate rula de mai multe ori. Nu schimbă nicio politică: `tenant_settings` rămâne a
-- proprietarului (20261217120000), iar operatorul cu Clienți primește doar textul, prin funcția de mai jos.
-- Fără ea, aplicația folosește mesajul de bază. Anulare: `drop function public.mesaj_whatsapp_pentru_clienti();`
-- (coloana rămâne, ca să nu se piardă mesajele salvate).

begin;
set local lock_timeout = '3s';

alter table public.tenant_settings add column if not exists whatsapp_b2b_message text;

-- Aceeași limită ca în formular. `null` = mesajul de bază.
alter table public.tenant_settings drop constraint if exists tenant_settings_whatsapp_b2b_message_check;
alter table public.tenant_settings add constraint tenant_settings_whatsapp_b2b_message_check
  check (char_length(whatsapp_b2b_message) <= 600);

comment on column public.tenant_settings.whatsapp_b2b_message is
  'Anunțul WhatsApp trimis din fișa clientului (patiserii, magazine). Null = mesajul de bază din aplicație.';

-- `operator_can_read` și `operator_can_write` întorc adevărat și pentru proprietar.
create or replace function public.mesaj_whatsapp_pentru_clienti()
returns text
language sql stable security definer set search_path = ''
as $f$
  select s.whatsapp_b2b_message
  from public.tenant_settings s
  where s.tenant_id = (select public.current_tenant_id())
    and ((select public.operator_can_read('clienti')) or (select public.operator_can_write('clienti')));
$f$;

revoke execute on function public.mesaj_whatsapp_pentru_clienti() from public, anon;
grant execute on function public.mesaj_whatsapp_pentru_clienti() to authenticated, service_role;

notify pgrst, 'reload schema';
commit;
