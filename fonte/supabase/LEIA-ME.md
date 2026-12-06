# Supabase · Dashboard Sales

## O que existe no banco
| Tabela | Conteúdo |
|---|---|
| `ads_campaign_daily` | Uma linha por campanha por dia: investimento, impressões, cliques, visualizações, checkouts, vendas, faturamento, lucro, orçamento, código do produto (P01) e bandeira do país |
| `daily_summary` | Resumo do dia do dashboard da UTMify |
| `sales_hourly` | Faturamento, investimento e lucro acumulados por hora, em cada dia |
| `sales_breakdown` | Vendas por hora, país, produto e posicionamento (utm_term), em cada dia |
| `sync_runs` | Registro de cada atualização (ok ou erro) |
| `allowed_users` | E-mails autorizados a ver os dados |

## Segurança
- RLS ligado em todas as tabelas.
- Visitante sem login (chave pública): **não lê nada**.
- Usuário logado que não está em `allowed_users`: **lê zero linhas**.
- Dono logado: **só lê**. Não grava, não importa, não vê a lista de autorizados.
- Gravação: só pela função `ingest_utmify_day`, que o site **não consegue chamar** (somente o servidor, usado pela tarefa automática).
- O site usa apenas a **URL do projeto** e a **chave pública (publishable/anon)**, que são feitas para ficar no navegador. A chave **secreta (service_role / secret)** nunca vai para o site, o GitHub ou o chat.

## Testes feitos (Postgres 16 local, com dados reais da UTMify)
- Migração roda 2 vezes sem erro e sem perder dados.
- Importação de um dia grava campanhas, resumo, horas e quebras; rodar de novo atualiza sem duplicar.
- Código do produto: `[🇮🇹 P01-V3]` → P01; `BIT-$16 🇮🇹 Produto 04` (conta `PRODUTO 04`) → P04; `🇪🇦 P04` → P04.
- Erro na importação fica registrado em `sync_runs` sem gravar dados pela metade.
- Acesso testado como visitante, como estranho logado e como dono.

## Tarefa automática (a cada hora)
Para hoje e ontem (fuso -03:00):
1. UTMify `get_dashboard_summary` do dia.
2. UTMify `get_meta_ad_objects`, nível campanha, do dia.
3. Supabase: `select public.ingest_utmify_day('<data>', '<resumo>'::jsonb, '<campanhas>'::jsonb);`
