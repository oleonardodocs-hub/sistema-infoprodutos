import { useEffect, useMemo, useState } from 'react';
import { Crud, useRows } from './ui.jsx';
import { list, utmifyBetween } from './db.js';
import { summarize, monthlySeries } from './metrics.js';
import { Kpi, Progress, Tabs, Tasks, Funil, GoalsEditor, useGoals, Mensalidades, Ledger, Bars, Legend, MonthBills } from './parts.jsx';
import { ClientsList, ClientPage, Contratos } from './Clientes.jsx';
import { FinDash, InfoRanking } from './Financeiro.jsx';
import { InfoHero, useDateWindow } from './CommandCenter.jsx';
import { brl, brlShort, pct, dateBR, today, lastMonths, monthLabel, monthEnd, countryLabel, addMonths } from './config.js';

const thisMonth = () => today().slice(0, 7);

// Números de um negócio: mês atual, acumulado e retorno do investimento
export function useBizNumbers(business) {
  const [txs, setTxs] = useState(null);
  const [utm, setUtm] = useState([]);
  useEffect(() => {
    list('transactions', { business_id: business.id }).then(setTxs);
    if (business.auto_source) utmifyBetween('2000-01-01', today()).then(setUtm);
  }, [business.id]);
  return useMemo(() => {
    if (!txs) return null;
    const m = thisMonth();
    const mo = summarize([business], txs.filter((t) => t.due_date.startsWith(m)), utm.filter((u) => u.date.startsWith(m))).by[business.id];
    const nm = addMonths(m, 1);
    const nx = summarize([business], txs.filter((t) => t.due_date.startsWith(nm)), []).by[business.id];
    const prev = { receita: mo.receita + mo.aReceber, custo: mo.custo + mo.aPagar };
    prev.lucro = prev.receita - prev.custo;
    const next = { month: nm, receita: nx.receita + nx.aReceber, custo: nx.custo + nx.aPagar };
    next.lucro = next.receita - next.custo;
    const all = summarize([business], txs, utm).by[business.id];
    const months = lastMonths(6);
    const series = monthlySeries([business], months, txs, utm, business.id);
    const last3 = series.slice(-4, -1);
    const avgLucro = last3.length ? last3.reduce((s, x) => s + x.lucro, 0) / last3.length : 0;
    const recup = all.investimento ? Math.min(1, Math.max(0, all.lucro / all.investimento)) : 0;
    const falta = Math.max(0, all.investimento - Math.max(0, all.lucro));
    const mesesPayback = all.investimento && falta > 0 && avgLucro > 0 ? Math.ceil(falta / avgLucro) : null;
    return { mo, all, series, recup, falta, mesesPayback, txs, prev, next, month: m };
  }, [txs, utm, business]);
}

export function NegociosList({ businesses, go, onNew }) {
  const outros = businesses.filter((b) => b.kind === 'outros');
  return (
    <div className="ws">
      <div className="ws-head">
        <div><p className="eyebrow">Frentes de faturamento</p><h1>Negócios</h1><p className="muted">Cada negócio com seu faturamento, custos, investimento e metas. Tudo soma no Financeiro e no Centro de Comando.</p></div>
        <button className="btn" onClick={onNew}>+ Novo negócio</button>
      </div>
      <section className="biz-cards">
        {outros.map((b) => <BizCard key={b.id} b={b} onClick={() => go(`negocios/${b.id}`)} />)}
        <button className="biz-card empty" onClick={onNew}><b>+ Criar negócio</b><span className="muted">Totem, locação, serviço pontual, o que vier</span></button>
      </section>
    </div>
  );
}

function BizCard({ b, onClick }) {
  const n = useBizNumbers(b);
  const mName = (m) => monthLabel(m).split(' ')[0];
  return (
    <button className="biz-card neg-card" style={{ '--c': b.color }} onClick={onClick}>
      <div className="biz-head"><i className="dot" style={{ background: b.color }} /><b>{b.name}</b></div>
      {b.description && <span className="muted small clamp">{b.description}</span>}
      {!n ? <span className="muted small">Carregando…</span> : (
        <>
          <div className="nc-month">
            <div className="nc-row"><span>{mName(n.month)} · a receber</span><b>{brl(n.prev.receita)}</b></div>
            <div className="meter"><i style={{ width: `${n.prev.receita ? Math.min(100, (n.mo.receita / n.prev.receita) * 100) : 0}%`, background: 'var(--green)' }} /></div>
            <div className="nc-row small"><span className="pos">Recebido {brl(n.mo.receita)}</span><span className="muted">Falta {brl(Math.max(0, n.prev.receita - n.mo.receita))}</span></div>
          </div>
          <div className="biz-nums">
            <div><span>Custos {mName(n.month).toLowerCase()}</span><strong>{brlShort(n.prev.custo)}</strong></div>
            <div><span>Lucro previsto</span><strong className={n.prev.lucro >= 0 ? 'pos' : 'neg'}>{brlShort(n.prev.lucro)}</strong></div>
            <div><span>{mName(n.next.month)} previsto</span><strong>{brlShort(n.next.receita)}</strong></div>
          </div>
          {n.all.investimento > 0
            ? <span className="biz-foot">Investimento {brlShort(n.all.investimento)} · {pct(n.recup)} recuperado</span>
            : <span className="biz-foot">Sem investimento registrado</span>}
        </>
      )}
    </button>
  );
}

const ALL_TABS = [['visao', 'Visão geral', null], ['financeiro', 'Financeiro', null], ['clientes', 'Clientes', 'clientes'], ['contratos', 'Contratos', 'contratos'],
  ['mensalidades', 'Mensalidades', 'mensalidades'], ['ativos', 'Ativos', 'ativos'], ['tarefas', 'Tarefas', 'entregas'], ['comercial', 'Comercial', 'funil'], ['metas', 'Metas', null]];

export function NegocioPage({ business, tab, sub, go, onSettings, businesses }) {
  const tabs = ALL_TABS.filter(([, , mod]) => !mod || business.modules.includes(mod));
  const active = tabs.some(([k]) => k === tab) ? tab : 'visao';
  const [clients, reloadClients] = useRows('clients', business.id);
  const [contracts, reloadContracts] = useRows('contracts', business.id);
  const lookups = useMemo(() => ({ clients: (clients || []).map((c) => [c.id, c.name]), contracts: (contracts || []).map((c) => [c.id, c.title]) }), [clients, contracts]);
  const reload = () => { reloadClients(); reloadContracts(); };
  const base = `negocios/${business.id}`;
  const [ver, setVer] = useState(0);
  return (
    <div className="ws">
      <button className="link back" onClick={() => go('negocios')}>← Negócios</button>
      <div className="ws-head">
        <div>
          <p className="eyebrow"><i className="dot" style={{ background: business.color }} /> Negócio</p>
          <h1>{business.name}</h1>
          {business.description && <p className="muted">{business.description}</p>}
        </div>
        <button className="btn ghost" onClick={onSettings}>Configurar negócio</button>
      </div>
      <Tabs items={tabs.map(([k, l]) => [k, l])} active={active} onPick={(k) => go(`${base}/${k}`)} />
      {active === 'visao' && <><MonthBills business={business} onChanged={() => setVer((v) => v + 1)} /><Visao key={ver} business={business} go={(t) => go(`${base}/${t}`)} /></>}
      {active === 'financeiro' && <Ledger businessId={business.id} businesses={businesses} auto={business.auto_source} />}
      {active === 'clientes' && (sub && (clients || []).find((c) => c.id === sub)
        ? <ClientPage key={sub} business={business} client={clients.find((c) => c.id === sub)} contracts={contracts} lookups={lookups} reload={reload} go={go} base={base} />
        : <ClientsList business={business} clients={clients} contracts={contracts} reload={reload} go={go} base={base} />)}
      {active === 'contratos' && <Contratos business={business} lookups={lookups} reload={reload} />}
      {active === 'mensalidades' && <Mensalidades businessId={business.id} contracts={contracts} clients={clients} />}
      {active === 'ativos' && <Ativos business={business} lookups={lookups} reload={reload} />}
      {active === 'tarefas' && <Tasks businessId={business.id} clients={clients || []} />}
      {active === 'comercial' && <Funil businessId={business.id} />}
      {active === 'metas' && <GoalsEditor businessId={business.id} metrics={business.modules.includes('clientes') ? ['faturamento', 'lucro', 'novos_clientes'] : ['faturamento', 'lucro']} />}
    </div>
  );
}

function Visao({ business, go, compact }) {
  const n = useBizNumbers(business);
  const [get] = useGoals(business.id);
  if (!n) return <p className="muted">Carregando…</p>;
  const m = thisMonth();
  const meta = get(m, 'faturamento'), metaL = get(m, 'lucro');
  const fixos = n.txs.filter((t) => t.type === 'despesa' && t.nature === 'fixo' && t.due_date.startsWith(m));
  const invest = n.txs.filter((t) => t.type === 'despesa' && t.nature === 'investimento').sort((a, b) => b.due_date.localeCompare(a.due_date));
  return (
    <>
      {!compact && <div className="kpis">
        <Kpi label={`Recebido · ${monthLabel(m).split(' ')[0]}`} value={brl(n.mo.receita)} sub={`de ${brl(n.prev.receita)} previsto${meta ? ` · meta ${brl(meta)}` : ''}`} tone="rev">
          <Progress value={n.mo.receita} target={meta || n.prev.receita || 1} color="var(--green)" />
        </Kpi>
        <Kpi label={`Custos · ${monthLabel(m).split(' ')[0]}`} value={brl(n.prev.custo)} sub={`${brl(n.mo.custo)} já pago`} tone="cost" />
        <Kpi label="Lucro previsto do mês" value={brl(n.prev.lucro)} sub={`Realizado até agora ${brl(n.mo.lucro)}`} tone={n.prev.lucro >= 0 ? 'pos' : 'neg'}>
          {metaL > 0 && <Progress value={Math.max(0, n.prev.lucro)} target={metaL} color="var(--green)" />}
        </Kpi>
        <Kpi label="Investimento total" value={brl(n.all.investimento)} sub={n.all.investimento ? `${pct(n.recup)} recuperado` : 'Equipamento, implantação'} tone="warn">
          {n.all.investimento > 0 && <Progress value={n.recup} target={1} color="var(--amber)" />}
        </Kpi>
      </div>}
      <div className={compact ? 'cc-grid one' : 'cc-grid'}>
        {!compact && <section className="panel">
          <div className="panel-head"><h2>Últimos 6 meses</h2><Legend /></div>
          <Bars data={n.series} />
        </section>}
        <section className="panel">
          <div className="panel-head"><h2>Retorno do investimento</h2></div>
          <ul className="ops">
            <li><span>Investido</span><b>{brl(n.all.investimento)}</b></li>
            <li><span>Lucro acumulado</span><b className={n.all.lucro >= 0 ? 'pos' : 'neg'}>{brl(n.all.lucro)}</b></li>
            <li><span>Falta recuperar</span><b>{brl(n.falta)}</b></li>
            <li><span>Previsão de retorno</span><b>{!n.all.investimento ? '—' : n.falta === 0 ? 'Recuperado' : n.mesesPayback ? `~${n.mesesPayback} meses` : 'Sem lucro médio'}</b></li>
          </ul>
          <p className="muted small mx pb">Lucro = faturamento menos custos fixos e operacionais. Investimento fica separado.</p>
        </section>
      </div>
      <div className="cc-grid two">
        <section className="panel">
          <div className="panel-head"><h2>Custos fixos do mês</h2><button className="link" onClick={() => go('financeiro')}>Abrir financeiro</button></div>
          {fixos.length === 0 ? <p className="muted pad">Nenhum custo fixo lançado neste mês.</p> : (
            <ul className="ops">{fixos.map((t) => <li key={t.id}><span>{t.description}</span><b>{brl(t.amount)}</b></li>)}</ul>
          )}
        </section>
        <section className="panel">
          <div className="panel-head"><h2>Investimentos</h2></div>
          {invest.length === 0 ? <p className="muted pad">Lance como despesa com natureza "Investimento".</p> : (
            <ul className="ops">{invest.map((t) => <li key={t.id}><span>{t.description}<br /><small className="muted">{dateBR(t.due_date)}</small></span><b>{brl(t.amount)}</b></li>)}</ul>
          )}
        </section>
      </div>
    </>
  );
}

function Ativos({ business, lookups, reload }) {
  const ST = [['estoque', 'Em estoque'], ['ativo', 'Instalado'], ['manutencao', 'Manutenção'], ['retirado', 'Retirado']];
  return <Crud table="assets" item="ativo" title="Ativos" businessId={business.id} lookups={lookups} onChanged={reload} defaults={{ status: 'ativo' }} newLabel="+ Ativo"
    fields={[
      { key: 'name', label: 'Identificação (ex.: Totem 01)', required: true }, { key: 'serial', label: 'Nº de série' },
      { key: 'client_id', label: 'Cliente', type: 'select', lookup: 'clients' }, { key: 'contract_id', label: 'Contrato', type: 'select', lookup: 'contracts' },
      { key: 'location', label: 'Local de instalação', full: true }, { key: 'monthly_value', label: 'Mensalidade (R$)', type: 'money' },
      { key: 'installed_at', label: 'Instalado em', type: 'date' }, { key: 'status', label: 'Status', type: 'select', required: true, options: ST },
      { key: 'notes', label: 'Observações', type: 'textarea', full: true },
    ]}
    columns={[
      { key: 'name', label: 'Ativo', render: (r) => <><b>{r.name}</b><br /><span className="muted small">{r.serial}</span></> },
      { key: 'client_id', label: 'Cliente', type: 'select', lookup: 'clients' }, { key: 'location', label: 'Local' },
      { key: 'installed_at', label: 'Instalação', type: 'date' },
      { key: 'status', label: 'Status', render: (r) => <span className={'pill ' + (r.status === 'ativo' ? 'ok' : r.status === 'manutencao' ? 'warn' : '')}>{ST.find(([k]) => k === r.status)?.[1]}</span> },
      { key: 'monthly_value', label: 'Mensalidade', type: 'money' },
    ]} />;
}

export function InfoprodutoPage({ business, tab, go, onSettings, businesses, theme }) {
  const win = useDateWindow('7');
  const TABS = [['visao', 'Visão geral'], ['produtos', 'Produtos'], ['financeiro', 'Financeiro'], ['metas', 'Metas']];
  const active = TABS.some(([k]) => k === tab) ? tab : 'visao';
  const n = useBizNumbers(business);
  const [get] = useGoals(business.id);
  const m = thisMonth();
  return (
    <div className="ws">
      <div className="ws-head">
        <div><p className="eyebrow"><i className="dot" style={{ background: business.color }} /> Infoproduto</p><h1>{business.name}</h1></div>
        <button className="btn ghost" onClick={onSettings}>Configurar</button>
      </div>
      <Tabs items={TABS} active={active} onPick={(k) => go(`infoproduto/${k}`)} />
      {active === 'visao' && (!n ? <p className="muted">Carregando…</p> : (
        <>
          {!business.auto_source && <p className="note">Ative "Receber vendas da UTMify" em Configurar para os números entrarem sozinhos.</p>}
          {win.bar}
          <InfoHero business={business} theme={theme} win={win} />
          <InfoRanking from={win.from} to={win.to} />
          <h2 className="sec-title">Análise mensal</h2>
          <FinDash businesses={businesses} scope={business} go={go}
            extraKpis={<div className="kpis small">
              <Kpi label="Investimento em anúncios · mês" value={brl(n.mo.ads)} sub="UTMify" tone="cost" />
              <Kpi label="ROAS do mês" value={n.mo.ads ? (n.mo.receita / n.mo.ads).toFixed(2).replace('.', ',') : '—'} sub="faturamento ÷ anúncios" tone="rev" />
              <Kpi label="Meta de faturamento" value={get(m, 'faturamento') ? brl(get(m, 'faturamento')) : '—'} sub={get(m, 'faturamento') ? `${pct(n.mo.receita / get(m, 'faturamento'))} atingido` : 'Defina na aba Metas'} tone="pos">
                {get(m, 'faturamento') > 0 && <Progress value={n.mo.receita} target={get(m, 'faturamento')} color="var(--green)" />}
              </Kpi>
            </div>}
          />
        </>
      ))}
      {active === 'produtos' && (
        <section className="panel pad">
          <h2>Produtos</h2>
          <p className="muted">Os produtos, BMs e o Dashboard Sales continuam no sistema atual enquanto redesenhamos este módulo.</p>
          <a className="btn" href="../#produtos" target="_blank" rel="noreferrer">Abrir produtos no sistema atual</a>
        </section>
      )}
      {active === 'financeiro' && <Ledger businessId={business.id} businesses={businesses} auto={business.auto_source} />}
      {active === 'metas' && <GoalsEditor businessId={business.id} metrics={['faturamento', 'lucro']} />}
    </div>
  );
}
