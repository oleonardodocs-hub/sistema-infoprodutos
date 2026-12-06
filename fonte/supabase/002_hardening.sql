-- Aplicado em 06/12: verificação do dono fora da API pública e função automática protegida.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;
create or replace function private.is_owner() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.allowed_users where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
revoke all on function private.is_owner() from public, anon;
grant execute on function private.is_owner() to authenticated;
drop policy if exists "dono le" on public.ads_campaign_daily;
drop policy if exists "dono le" on public.daily_summary;
drop policy if exists "dono le" on public.sales_hourly;
drop policy if exists "dono le" on public.sales_breakdown;
drop policy if exists "dono le" on public.sync_runs;
create policy "dono le" on public.ads_campaign_daily for select to authenticated using ((select private.is_owner()));
create policy "dono le" on public.daily_summary      for select to authenticated using ((select private.is_owner()));
create policy "dono le" on public.sales_hourly       for select to authenticated using ((select private.is_owner()));
create policy "dono le" on public.sales_breakdown    for select to authenticated using ((select private.is_owner()));
create policy "dono le" on public.sync_runs          for select to authenticated using ((select private.is_owner()));
drop function if exists public.is_owner();
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
