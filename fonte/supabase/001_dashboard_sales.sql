-- =====================================================================
-- Sistema de Infoprodutos · Dashboard Sales (dados da UTMify)
-- Rodar UMA vez no SQL Editor do Supabase (ou pelo conector do Claude).
-- Pode ser rodado de novo sem perder dados (usa "if not exists").
-- =====================================================================

-- ---------- 1. Quem pode ver os dados ----------
-- Só os e-mails desta lista enxergam qualquer tabela.
create table if not exists public.allowed_users (
  email text primary key
);

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.allowed_users
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- ---------- 2. Tabelas ----------
-- Uma linha por campanha por dia (valores em reais, já convertidos de centavos).
create table if not exists public.ads_campaign_daily (
  date              date        not null,
  campaign_id       text        not null,
  account_id        text,
  account_name      text,
  campaign_name     text,
  product_code      text,        -- ex.: P01, tirado do nome da campanha ou da conta
  country_flag      text,        -- ex.: 🇮🇹, tirado do nome
  status            text,
  daily_budget      numeric(14,2),
  spend             numeric(14,2) not null default 0,
  impressions       integer       not null default 0,
  frequency         numeric(8,4),
  clicks            integer       not null default 0,
  lpv               integer       not null default 0,
  checkouts         integer       not null default 0,
  orders_total      integer       not null default 0,
  orders_approved   integer       not null default 0,
  orders_individual integer       not null default 0, -- inclui order bumps
  revenue           numeric(14,2) not null default 0,
  profit            numeric(14,2) not null default 0,
  products          jsonb,        -- vendas aprovadas por produto da Hotmart
  updated_at        timestamptz   not null default now(),
  primary key (date, campaign_id)
);
create index if not exists ads_campaign_daily_code on public.ads_campaign_daily (product_code, date);

-- Resumo do dashboard da UTMify por dia.
create table if not exists public.daily_summary (
  date             date primary key,
  spend            numeric(14,2) not null default 0,
  revenue          numeric(14,2) not null default 0,
  profit           numeric(14,2) not null default 0,
  orders_total     integer not null default 0,
  orders_approved  integer not null default 0,
  orders_refunded  integer not null default 0,
  clicks           integer not null default 0,
  lpv              integer not null default 0,
  checkouts        integer not null default 0,
  updated_at       timestamptz not null default now()
);

-- Faturamento, investimento e lucro acumulados por hora, em cada dia.
create table if not exists public.sales_hourly (
  date        date     not null,
  hour        smallint not null check (hour between 0 and 23),
  investment  numeric(14,2) not null default 0,
  revenue     numeric(14,2) not null default 0,
  profit      numeric(14,2) not null default 0,
  primary key (date, hour)
);

-- Vendas por hora, país, produto e posicionamento (utm_term), em cada dia.
create table if not exists public.sales_breakdown (
  date       date not null,
  dimension  text not null check (dimension in ('hour', 'country', 'product', 'utm_term')),
  key        text not null,
  orders     integer not null default 0,
  revenue    numeric(14,2),
  primary key (date, dimension, key)
);

-- Registro de cada atualização automática.
create table if not exists public.sync_runs (
  id            bigint generated always as identity primary key,
  ran_at        timestamptz not null default now(),
  date          date,
  status        text not null check (status in ('ok', 'erro')),
  campaigns     integer,
  message       text
);

-- ---------- 3. Segurança (RLS) ----------
-- Tudo trancado por padrão. Leitura só para o dono logado. Escrita só pela função de importação.
alter table public.allowed_users       enable row level security;
alter table public.ads_campaign_daily  enable row level security;
alter table public.daily_summary       enable row level security;
alter table public.sales_hourly        enable row level security;
alter table public.sales_breakdown     enable row level security;
alter table public.sync_runs           enable row level security;

revoke all on public.allowed_users, public.ads_campaign_daily, public.daily_summary,
              public.sales_hourly, public.sales_breakdown, public.sync_runs from anon;
revoke insert, update, delete, truncate on public.allowed_users, public.ads_campaign_daily, public.daily_summary,
              public.sales_hourly, public.sales_breakdown, public.sync_runs from authenticated;
grant select on public.ads_campaign_daily, public.daily_summary, public.sales_hourly,
                public.sales_breakdown, public.sync_runs to authenticated;

drop policy if exists "dono le" on public.ads_campaign_daily;
drop policy if exists "dono le" on public.daily_summary;
drop policy if exists "dono le" on public.sales_hourly;
drop policy if exists "dono le" on public.sales_breakdown;
drop policy if exists "dono le" on public.sync_runs;
create policy "dono le" on public.ads_campaign_daily for select to authenticated using (public.is_owner());
create policy "dono le" on public.daily_summary      for select to authenticated using (public.is_owner());
create policy "dono le" on public.sales_hourly       for select to authenticated using (public.is_owner());
create policy "dono le" on public.sales_breakdown    for select to authenticated using (public.is_owner());
create policy "dono le" on public.sync_runs          for select to authenticated using (public.is_owner());
-- allowed_users não tem política: ninguém lê nem altera pelo site.

-- ---------- 4. Importação de um dia (usada pela tarefa automática) ----------
-- Recebe as respostas da UTMify como vieram (centavos) e grava em reais.
create or replace function public.ingest_utmify_day(p_date date, p_summary jsonb, p_campaigns jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  c jsonb;
  n integer := 0;
  code text;
  i integer;
begin
  -- campanhas
  for c in select * from jsonb_array_elements(coalesce(p_campaigns -> 'results', p_campaigns, '[]'::jsonb)) loop
    code := coalesce(
      (regexp_match(c ->> 'name', '(?:^|[^A-Za-z])P\s?0*(\d{1,3})(?:\D|$)'))[1],
      (regexp_match(coalesce(c ->> 'ca', ''), '(?i)PRODUTO\s*0*(\d{1,3})'))[1]
    );
    insert into public.ads_campaign_daily as t (
      date, campaign_id, account_id, account_name, campaign_name, product_code, country_flag, status,
      daily_budget, spend, impressions, frequency, clicks, lpv, checkouts,
      orders_total, orders_approved, orders_individual, revenue, profit, products, updated_at
    ) values (
      p_date, c ->> 'id', c ->> 'accountId', c ->> 'ca', c ->> 'name',
      case when code is null then null else 'P' || lpad(code, 2, '0') end,
      substring(coalesce(c ->> 'name', '') || ' ' || coalesce(c ->> 'ca', '') from '[\U0001F1E6-\U0001F1FF]{2}'),
      c ->> 'effectiveStatus',
      round((c ->> 'dailyBudget')::numeric / 100, 2),
      round(coalesce((c ->> 'spend')::numeric, 0) / 100, 2),
      coalesce((c ->> 'impressions')::numeric, 0)::int,
      (c ->> 'frequency')::numeric,
      coalesce((c ->> 'inlineLinkClicks')::numeric, 0)::int,
      coalesce((c ->> 'landingPageViews')::numeric, 0)::int,
      coalesce((c ->> 'initiateCheckout')::numeric, 0)::int,
      coalesce((c ->> 'totalOrdersCount')::numeric, 0)::int,
      coalesce((c ->> 'approvedOrdersCount')::numeric, 0)::int,
      coalesce((c ->> 'individualApprovedOrdersCount')::numeric, 0)::int,
      round(coalesce((c ->> 'revenue')::numeric, 0) / 100, 2),
      round(coalesce((c ->> 'profit')::numeric, 0) / 100, 2),
      c -> 'approvedOrdersByProductId',
      now()
    )
    on conflict (date, campaign_id) do update set
      account_id = excluded.account_id, account_name = excluded.account_name, campaign_name = excluded.campaign_name,
      product_code = excluded.product_code, country_flag = excluded.country_flag, status = excluded.status,
      daily_budget = excluded.daily_budget, spend = excluded.spend, impressions = excluded.impressions,
      frequency = excluded.frequency, clicks = excluded.clicks, lpv = excluded.lpv, checkouts = excluded.checkouts,
      orders_total = excluded.orders_total, orders_approved = excluded.orders_approved,
      orders_individual = excluded.orders_individual, revenue = excluded.revenue, profit = excluded.profit,
      products = excluded.products, updated_at = now();
    n := n + 1;
  end loop;

  -- resumo do dia
  insert into public.daily_summary as t (date, spend, revenue, profit, orders_total, orders_approved, orders_refunded, clicks, lpv, checkouts, updated_at)
  values (
    p_date,
    round(coalesce((p_summary #>> '{ads,spent}')::numeric, 0) / 100, 2),
    round(coalesce((p_summary #>> '{comissions,net}')::numeric, 0) / 100, 2),
    round(coalesce((p_summary #>> '{analytics,profit}')::numeric, 0) / 100, 2),
    coalesce((p_summary #>> '{ordersCount,total}')::int, 0),
    coalesce((p_summary #>> '{ordersCount,approved}')::int, 0),
    coalesce((p_summary #>> '{ordersCount,refunded}')::int, 0),
    coalesce((p_summary #>> '{ads,clicks}')::int, 0),
    coalesce((p_summary #>> '{ads,pageViews}')::int, 0),
    coalesce((p_summary #>> '{ads,initiateCheckouts}')::int, 0),
    now()
  )
  on conflict (date) do update set
    spend = excluded.spend, revenue = excluded.revenue, profit = excluded.profit,
    orders_total = excluded.orders_total, orders_approved = excluded.orders_approved,
    orders_refunded = excluded.orders_refunded, clicks = excluded.clicks, lpv = excluded.lpv,
    checkouts = excluded.checkouts, updated_at = now();

  -- acumulado por hora
  for i in 0..23 loop
    insert into public.sales_hourly (date, hour, investment, revenue, profit)
    values (
      p_date, i,
      round(coalesce((select (e ->> 'cents')::numeric from jsonb_array_elements(p_summary #> '{hourlyCumulative,investmentByHourCumulative}') e where (e ->> 'hour')::int = i), 0) / 100, 2),
      round(coalesce((select (e ->> 'cents')::numeric from jsonb_array_elements(p_summary #> '{hourlyCumulative,revenueByHourNetCumulative}') e where (e ->> 'hour')::int = i), 0) / 100, 2),
      round(coalesce((select (e ->> 'cents')::numeric from jsonb_array_elements(p_summary #> '{hourlyCumulative,profitByHourNetCumulative}') e where (e ->> 'hour')::int = i), 0) / 100, 2)
    )
    on conflict (date, hour) do update set investment = excluded.investment, revenue = excluded.revenue, profit = excluded.profit;
  end loop;

  -- vendas por hora, país, produto e posicionamento
  delete from public.sales_breakdown where date = p_date;
  insert into public.sales_breakdown (date, dimension, key, orders, revenue)
  select p_date, 'hour', lpad(e ->> 'hour', 2, '0'), (e ->> 'count')::int, null::numeric
    from jsonb_array_elements(coalesce(p_summary #> '{ordersCount,byHour}', '[]')) e
  union all
  select p_date, 'country', coalesce(e ->> 'country', 'Desconhecido'), (e ->> 'count')::int, null::numeric
    from jsonb_array_elements(coalesce(p_summary #> '{ordersCount,byCustomerCountry}', '[]')) e
  union all
  select p_date, 'product', e ->> 'productName', (e ->> 'count')::int, round(coalesce((e ->> 'revenue')::numeric, 0) / 100, 2)
    from jsonb_array_elements(coalesce(p_summary #> '{ordersCount,byProductName}', '[]')) e
  union all
  select p_date, 'utm_term', coalesce(e ->> 'utmTerm', 'Sem termo'), (e ->> 'count')::int, null::numeric
    from jsonb_array_elements(coalesce(p_summary #> '{ordersCount,byUtmTerm}', '[]')) e
  on conflict (date, dimension, key) do update set orders = excluded.orders, revenue = excluded.revenue;

  insert into public.sync_runs (date, status, campaigns, message) values (p_date, 'ok', n, null);
  return n;
exception when others then
  insert into public.sync_runs (date, status, campaigns, message) values (p_date, 'erro', null, sqlerrm);
  return -1;
end;
$$;

-- Só o servidor (tarefa automática) pode importar. O site não consegue chamar.
revoke all on function public.ingest_utmify_day(date, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.is_owner() from public, anon;
grant execute on function public.is_owner() to authenticated;
