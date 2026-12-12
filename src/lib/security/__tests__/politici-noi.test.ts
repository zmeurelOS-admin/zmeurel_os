// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { apeluriNeinvelite, politiciDinSql } from '../../../../scripts/rls-reguli.mjs'

/**
 * Regula din CLAUDE.md („Database Migrations”): într-o politică RLS, funcțiile care depind doar de sesiune se scriu
 * `(select f())`. Se verifică toate migrările de la promptul 42 încolo; cele vechi au fost aduse la regulă de el.
 */
const DOSAR = join(process.cwd(), 'supabase/migrations')
const DE_LA = '20261213100000'

const abateri = (sql: string) => politiciDinSql(sql).flatMap((politica) => apeluriNeinvelite(politica))

describe('politicile noi învelesc funcțiile de sesiune', () => {
  const migrari = readdirSync(DOSAR).filter((f) => f.endsWith('.sql') && f.slice(0, 14) >= DE_LA)

  it('citește migrările promptului 42', () => {
    expect(migrari).toContain('20261213100000_rls_inveleste_public.sql')
  })

  it.each(migrari)('%s', (fisier) => {
    expect(abateri(readFileSync(join(DOSAR, fisier), 'utf8'))).toEqual([])
  })

  it.each([
    ['create policy p on public.x for select using (tenant_id = current_tenant_id());', 'current_tenant_id'],
    ['CREATE POLICY p ON public.x FOR SELECT USING (user_id = auth.uid());', 'auth.uid'],
    ['alter policy "a; b" on public.x using ((select public.current_tenant_id()) = tenant_id and public.is_superadmin());', 'is_superadmin'],
    ["create policy p on public.x for insert with check (operator_can_write('comenzi'));", 'operator_can_write'],
    ["create policy p on public.x for select using (\n  public.operator_can_read( 'tratamente' )\n);", 'operator_can_read'],
    ['create policy p on public.x for select using (public.is_superadmin((select auth.uid())));', 'is_superadmin'],
    ['create policy p on public.x for select using (exists (select 1 from public.profiles where id = auth.uid()));', 'auth.uid'],
  ])('prinde: %s', (sql, functia) => {
    expect(abateri(sql)).toEqual([functia])
  })

  it('lasă în pace ce e scris bine și ce nu e politică', () => {
    expect(
      abateri(`
        -- create policy p on public.x using (current_tenant_id());
        create policy p on public.x for select using (
          tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('tratamente')) and public.is_tenant_owner(tenant_id)
        );
        create policy q on public.x for all using ((select public.is_superadmin((select auth.uid()))));
        create function public.f() returns uuid language sql as $$ select auth.uid() $$;
      `),
    ).toEqual([])
  })
})
