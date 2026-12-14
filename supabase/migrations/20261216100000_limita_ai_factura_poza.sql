-- Promptul 45: limită AI mai mică pentru „Factura din poză” (`factura_poza`): 5 cereri în 10 minute pe om și
-- 20 pe oră pe fermă. Restul rămân la 20 în 10 minute pe om și 100 pe oră pe fermă.
--
-- NEAPLICATĂ la scriere. Fără ea totul merge, doar că pozele au limita de la text.
--
-- Corpul e cel din producție (`md5(prosrc) = c9e41aa4d4f00e0052284e84aac7071d`, citit la 14.12.2026), cu liniile
-- adăugate marcate `-- 45:`. Testul `src/lib/security/__tests__/migrari-financiare.test.ts` scoate liniile marcate
-- și compară restul cu producția.
--
-- Anulare: se rulează din nou funcția de mai jos fără liniile marcate `-- 45:`.
--
-- Varianta cu 7 parametri (doar `service_role`) rămâne neatinsă.

begin;

create or replace function public.check_and_log_ai_usage(p_user_id uuid, p_tenant_id uuid, p_feature text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
DECLARE
  -- Limite hardcodate — nu acceptăm parametri din exterior
  v_user_limit              integer := 20;
  v_user_window_minutes     integer := 10;
  v_tenant_limit            integer := 100;
  v_tenant_window_minutes   integer := 60;
  v_user_count              integer;
  v_tenant_count            integer;
  v_user_window_start       timestamptz;
  v_tenant_window_start     timestamptz;
BEGIN
  -- Verificare autentificare: caller trebuie să fie userul pentru care înregistrează
  IF auth.uid() IS NULL OR auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  -- 45: o poză costă de câteva ori mai mult decât un mesaj, deci are limita ei.
  IF p_feature = 'factura_poza' THEN -- 45:
    v_user_limit   := 5;             -- 45:
    v_tenant_limit := 20;            -- 45:
  END IF;                            -- 45:
  v_user_window_start   := now() - (v_user_window_minutes   || ' minutes')::interval;
  v_tenant_window_start := now() - (v_tenant_window_minutes || ' minutes')::interval;

  -- Lock per (user, feature) pentru a preveni race conditions
  PERFORM pg_advisory_xact_lock(
    hashtext(p_user_id::text || ':' || p_feature)
  );

  SELECT COUNT(*)
    INTO v_user_count
    FROM public.ai_usage_log
   WHERE user_id   = p_user_id
     AND feature   = p_feature
     AND created_at >= v_user_window_start;

  IF v_user_count >= v_user_limit THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason',  'user_limit',
      'retry_after_seconds',
        GREATEST(1,
          EXTRACT(EPOCH FROM (
            (SELECT MIN(created_at) FROM public.ai_usage_log
              WHERE user_id = p_user_id AND feature = p_feature
                AND created_at >= v_user_window_start)
            + (v_user_window_minutes || ' minutes')::interval
            - now()
          ))::integer
        )
    );
  END IF;

  SELECT COUNT(*)
    INTO v_tenant_count
    FROM public.ai_usage_log
   WHERE tenant_id = p_tenant_id
     AND feature   = p_feature
     AND created_at >= v_tenant_window_start;

  IF v_tenant_count >= v_tenant_limit THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason',  'tenant_limit',
      'retry_after_seconds',
        GREATEST(1,
          EXTRACT(EPOCH FROM (
            (SELECT MIN(created_at) FROM public.ai_usage_log
              WHERE tenant_id = p_tenant_id AND feature = p_feature
                AND created_at >= v_tenant_window_start)
            + (v_tenant_window_minutes || ' minutes')::interval
            - now()
          ))::integer
        )
    );
  END IF;

  INSERT INTO public.ai_usage_log (tenant_id, user_id, feature)
    VALUES (p_tenant_id, p_user_id, p_feature);

  RETURN jsonb_build_object('allowed', true);
END;
$function$;

revoke execute on function public.check_and_log_ai_usage(uuid, uuid, text) from public, anon;
grant execute on function public.check_and_log_ai_usage(uuid, uuid, text) to authenticated, service_role;

commit;

notify pgrst, 'reload schema';
