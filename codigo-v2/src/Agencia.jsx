import { useEffect, useMemo, useState } from 'react';
import { Crud, useRows } from './ui.jsx';
import { save, list } from './db.js';
import { Kpi, Progress, Tabs, Tasks, Funil, GoalsEditor, useGoals, Mensalidades, Ledger } from './parts.jsx';
import { ClientsList, ClientPage, Contratos, daysTo, PaymentsPanel } from './Clientes.jsx';
import { FinDash, ClientRanking } from './Financeiro.jsx';
import { brl, dateBR, today, COUNTRY_OPTS, countryLabel, monthLabel, monthEnd } from './config.js';

const TABS = [['visao', 'Visão geral'], ['clientes', 'Clientes'], ['contratos', 'Contratos'], ['mensalidades', 'Mensalidades'], ['onboarding', 'Onboarding'], ['tarefas', 'Tarefas'], ['comercial', 'Comercial'], ['metas', 'Metas'], ['financeiro', 'Financeiro']];

export default function Agencia({ business, tab, sub, go, onSettings, businesses }) {
  const active = TABS.some(([k]) => k === tab) ? tab : 'visao';
  const [clients, reloadClients] = useRows('clients', business.id);
  const [contracts, reloadContracts] = useRows('contracts', business.id);
  const lookups = useMemo(() => ({ clients: (clients || []).map((c) => [c.id, c.name]) }), [clients]);
  const reload = () => { reloadClients(); reloadContracts(); };
  const settings = business.settings || {};

  const openClient = sub && (clients || []).find((c) => c.id === sub);
  return (
    <div className="ws">
      <div className="ws-head">
        <div>
          <p className="eyebrow"><i className="dot" style={{ background: business.color }} /> Agência</p>
          <h1>{business.name}</h1>
        </div>
        <button className="btn ghost" onClick={onSettings}>Configurar</button>
      </div>
      <Tabs items={TABS} active={active} onPick={(k) => go(`agencia/${k}`)} />
      {active === 'visao' && <><FinDash businesses={businesses} scope={business} go={go} ranking={(ctx) => <ClientRanking {...ctx} clients={clients || []} />} /><h3 className="sec-title">Operação da agência</h3><Visao business={business} clients={clients} contracts={contracts} go={go} /></>}
      {active === 'clientes' && (openClient
        ? <ClientPage key={openClient.id} business={business} client={openClient} contracts={contracts} lookups={lookups} reload={reload} go={go} base="agencia" showOnboarding />
        : <ClientsList business={business} clients={clients} contracts={contracts} reload={reload} go={go} base="agencia" />)}
      {active === 'contratos' && <Contratos business={business} lookups={lookups} reload={reload} />}
      {active === 'mensalidades' && <Mensalidades businessId={business.id} contracts={contracts} clients={clients} />}
      {active === 'onboarding' && <OnboardingSetup business={business} onSaved={onSettings} />}
      {active === 'tarefas' && <Tasks businessId={business.id} clients={clients || []} />}
      {active === 'comercial' && <Funil businessId={business.id} />}
      {active === 'metas' && <GoalsEditor businessId={business.id} metrics={['novos_clientes', 'faturamento']} />}
      {active === 'financeiro' && <Ledger businessId={business.id} businesses={businesses} />}
    </div>
  );
}

function Visao({ business, clients, contracts, go }) {
  const month = today().slice(0, 7);
  const [get] = useGoals(business.id);
  const [txs, setTxs] = useState([]);
  const [tasks, setTasks] = useState([]);
  useEffect(() => {
    list('transactions', { business_id: business.id }).then(setTxs);
    list('tasks', { business_id: business.id }).then(setTasks);
  }, [business.id]);
  if (!clients || !contracts) return <p className="muted">Carregando…</p>;
  const ativos = clients.filter((c) => c.status === 'ativo');
  const novos = clients.filter((c) => (c.started_at || '').startsWith(month)).length;
  const mrr = contracts.filter((c) => c.status === 'ativo' && c.recurrence === 'mensal').reduce((s, c) => s + Number(c.value), 0);
  const fatMes = txs.filter((t) => t.type === 'receita' && t.status === 'pago' && t.due_date.startsWith(month)).reduce((s, t) => s + Number(t.amount), 0);
  const metaNovos = get(month, 'novos_clientes'), metaFat = get(month, 'faturamento');
  const vencendo = contracts.filter((c) => c.status === 'ativo' && c.end_date && daysTo(c.end_date) <= 45).sort((a, b) => a.end_date.localeCompare(b.end_date));
  const onb = ativos.filter((c) => (c.onboarding || []).some((x) => !x.done));
  const late = tasks.filter((t) => t.status !== 'feito' && t.due_date && t.due_date <= today()).slice(0, 6);
  const cName = (id) => clients.find((c) => c.id === id)?.name;

  return (
    <>
      <div className="kpis">
        <Kpi label="Clientes ativos" value={ativos.length} sub={`${clients.length - ativos.length} inativo(s)`} tone="rev" />
        <Kpi label="Recorrência mensal" value={brl(mrr)} sub={`Ticket médio ${brl(ativos.length ? mrr / ativos.length : 0)}`} tone="pos" />
        <Kpi label={`Novos clientes · ${monthLabel(month).split(' ')[0].toLowerCase()}`} value={metaNovos ? `${novos} de ${metaNovos}` : novos} sub={metaNovos ? `${Math.round((novos / metaNovos) * 100)}% da meta` : 'Defina a meta na aba Metas'}>
          {metaNovos > 0 && <Progress value={novos} target={metaNovos} color="var(--cyan)" />}
        </Kpi>
        <Kpi label="Faturamento do mês" value={brl(fatMes)} sub={metaFat ? `Meta ${brl(metaFat)}` : 'Recebido no mês'} tone="cost">
          {metaFat > 0 && <Progress value={fatMes} target={metaFat} color="var(--amber)" />}
        </Kpi>
      </div>
      <PaymentsPanel business={business} clients={clients} contracts={contracts} />
      <div className="cc-grid three">
        <section className="panel">
          <div className="panel-head"><h2>Contratos vencendo</h2><span className="muted small">próximos 45 dias</span></div>
          {vencendo.length === 0 ? <p className="muted pad">Nenhum contrato perto do fim.</p> : (
            <ul className="ops">{vencendo.map((c) => <li key={c.id}><span>{cName(c.client_id) || c.title}</span><b className={daysTo(c.end_date) < 0 ? 'neg' : 'warn-t'}>{dateBR(c.end_date)}</b></li>)}</ul>
          )}
        </section>
        <section className="panel">
          <div className="panel-head"><h2>Onboarding em andamento</h2></div>
          {onb.length === 0 ? <p className="muted pad">Nenhum cliente em onboarding.</p> : (
            <ul className="ops">{onb.map((c) => { const o = c.onboarding; const d = o.filter((x) => x.done).length; return (
              <li key={c.id} className="clickable" onClick={() => go(`agencia/clientes/${c.id}`)}><span>{c.name}</span><b>{d}/{o.length}</b></li>); })}</ul>
          )}
        </section>
        <section className="panel">
          <div className="panel-head"><h2>Tarefas para hoje e atrasadas</h2></div>
          {late.length === 0 ? <p className="muted pad">Tudo em dia.</p> : (
            <ul className="ops">{late.map((t) => <li key={t.id}><span>{t.title}<br /><small className="muted">{cName(t.client_id)}</small></span><b className={t.due_date < today() ? 'neg' : ''}>{dateBR(t.due_date)}</b></li>)}</ul>
          )}
        </section>
      </div>
    </>
  );
}

function OnboardingSetup({ business, onSaved }) {
  const s = business.settings || {};
  const [items, setItems] = useState(s.onboarding || ['Reunião de kickoff', 'Contrato assinado', 'Acessos recebidos (Meta, Google, site)', 'Briefing preenchido', 'Grupo de WhatsApp criado', 'Primeira entrega agendada']);
  const [tpl, setTpl] = useState(s.contract_template || '');
  const [msg, setMsg] = useState('');
  const [n, setN] = useState('');
  const persist = async () => {
    await save('businesses', { id: business.id, settings: { ...s, onboarding: items.filter((x) => x.trim()), contract_template: tpl } });
    setMsg('Salvo. Novos clientes já entram com este checklist.');
    onSaved && onSaved(true);
  };
  const mv = (i, d) => { const a = [...items]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; setItems(a); };
  return (
    <div className="cc-grid">
      <section className="panel">
        <div className="panel-head"><h2>Modelo de onboarding</h2><span className="muted small">Aplicado a cada cliente novo</span></div>
        <ul className="checklist">
          {items.map((x, i) => (
            <li key={i}>
              <span className="num-badge">{i + 1}</span>
              <input value={x} onChange={(e) => setItems(items.map((y, j) => (j === i ? e.target.value : y)))} aria-label={`Etapa ${i + 1}`} />
              <button className="icon-btn" onClick={() => mv(i, -1)} aria-label="Subir">↑</button>
              <button className="icon-btn" onClick={() => mv(i, 1)} aria-label="Descer">↓</button>
              <button className="icon-btn" onClick={() => setItems(items.filter((_, j) => j !== i))} aria-label="Remover">✕</button>
            </li>
          ))}
        </ul>
        <form className="add-row" onSubmit={(e) => { e.preventDefault(); if (n.trim()) { setItems([...items, n.trim()]); setN(''); } }}>
          <input placeholder="Nova etapa" value={n} onChange={(e) => setN(e.target.value)} /><button className="btn ghost">Adicionar</button>
        </form>
      </section>
      <section className="panel pad">
        <h2>Modelo de contrato</h2>
        <p className="muted">Link do modelo no Google Drive. Fica visível na aba Contratos.</p>
        <label className="field"><span>Link do modelo</span><input type="url" value={tpl} onChange={(e) => setTpl(e.target.value)} placeholder="https://drive.google.com/..." /></label>
        {tpl && <p><a href={tpl} target="_blank" rel="noreferrer">Abrir modelo</a></p>}
        <button className="btn" onClick={persist}>Salvar onboarding e modelo</button>
        {msg && <p className="note" style={{ marginTop: 12 }}>{msg}</p>}
      </section>
    </div>
  );
}
