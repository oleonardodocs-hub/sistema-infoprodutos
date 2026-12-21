import { useEffect, useMemo, useState } from 'react';
import { Crud, useRows } from './ui.jsx';
import { save, list } from './db.js';
import { Kpi, Progress, Tabs, Tasks, Funil, GoalsEditor, useGoals, Mensalidades, Ledger } from './parts.jsx';
import { brl, dateBR, today, COUNTRY_OPTS, countryLabel, monthLabel, monthEnd } from './config.js';

const TABS = [['visao', 'Visão geral'], ['clientes', 'Clientes'], ['contratos', 'Contratos'], ['mensalidades', 'Mensalidades'], ['onboarding', 'Onboarding'], ['tarefas', 'Tarefas'], ['comercial', 'Comercial'], ['metas', 'Metas'], ['financeiro', 'Financeiro']];

export const clientFields = [
  { key: 'name', label: 'Nome / empresa', required: true }, { key: 'contact', label: 'Responsável' },
  { key: 'phone', label: 'Telefone' }, { key: 'email', label: 'E-mail', type: 'email' },
  { key: 'document', label: 'CPF / CNPJ' }, { key: 'country', label: 'País', type: 'select', required: true, options: COUNTRY_OPTS },
  { key: 'started_at', label: 'Entrou em', type: 'date' }, { key: 'status', label: 'Status', type: 'select', required: true, options: [['ativo', 'Ativo'], ['inativo', 'Inativo']] },
  { key: 'notes', label: 'Observações', type: 'textarea', full: true },
];

export function contractFields(settings) {
  return [
    { key: 'title', label: 'Serviço contratado', required: true }, { key: 'client_id', label: 'Cliente', type: 'select', lookup: 'clients' },
    { key: 'value', label: 'Valor (R$)', type: 'money', required: true },
    { key: 'recurrence', label: 'Cobrança', type: 'select', required: true, options: [['mensal', 'Mensal'], ['anual', 'Anual'], ['unico', 'Único']] },
    { key: 'months', label: 'Duração (meses)', type: 'number', onSet: (v, s) => ({ end_date: endFrom(s.start_date, v) }) },
    { key: 'due_day', label: 'Dia do vencimento', type: 'number' },
    { key: 'start_date', label: 'Início', type: 'date', onSet: (v, s) => ({ end_date: endFrom(v, s.months) || s.end_date }) },
    { key: 'end_date', label: 'Término / renovação', type: 'date' },
    { key: 'status', label: 'Status', type: 'select', required: true, options: [['ativo', 'Ativo'], ['pausado', 'Pausado'], ['encerrado', 'Encerrado']] },
    { key: 'doc_url', label: 'Contrato assinado (link do Drive)', type: 'url', full: true, placeholder: settings?.contract_template ? 'Use o modelo da aba Onboarding como base' : '' },
    { key: 'notes', label: 'Observações', type: 'textarea', full: true },
  ];
}
function endFrom(start, months) {
  if (!start || !months) return undefined;
  const d = new Date(start + 'T00:00:00Z');
  d.setUTCMonth(d.getUTCMonth() + Number(months));
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
const daysTo = (d) => Math.round((new Date(d + 'T00:00:00Z') - new Date(today() + 'T00:00:00Z')) / 864e5);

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
      {active === 'visao' && <Visao business={business} clients={clients} contracts={contracts} go={go} />}
      {active === 'clientes' && (openClient
        ? <ClientPage business={business} client={openClient} contracts={contracts} lookups={lookups} reload={reload} go={go} />
        : <Crud table="clients" item="cliente" title="Clientes" businessId={business.id} fields={clientFields} lookups={lookups} onChanged={reload}
          defaults={{ status: 'ativo', country: 'Brazil', started_at: today() }} newLabel="+ Cliente"
          beforeSave={(r) => (r.id ? r : { ...r, onboarding: (settings.onboarding || []).map((t) => ({ t, done: false })) })}
          onRowClick={(r) => go(`agencia/clientes/${r.id}`)}
          columns={[
            { key: 'name', label: 'Cliente', render: (r) => <><b>{r.name}</b><br /><span className="muted small">{r.contact}</span></> },
            { key: 'country', label: 'País', render: (r) => countryLabel(r.country) },
            { key: 'started_at', label: 'Cliente desde', type: 'date' },
            { key: 'mrr', label: 'Mensal', render: (r) => brl((contracts || []).filter((c) => c.client_id === r.id && c.status === 'ativo' && c.recurrence === 'mensal').reduce((s, c) => s + Number(c.value), 0)) },
            { key: 'onboarding', label: 'Onboarding', render: (r) => { const o = r.onboarding || []; const d = o.filter((x) => x.done).length; return o.length ? <span className={'pill ' + (d === o.length ? 'ok' : 'warn')}>{d}/{o.length}</span> : <span className="muted">—</span>; } },
            { key: 'status', label: 'Status', render: (r) => <span className={'pill ' + (r.status === 'ativo' ? 'ok' : '')}>{r.status === 'ativo' ? 'Ativo' : 'Inativo'}</span> },
          ]} />)}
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

export function Contratos({ business, lookups, reload, clientId }) {
  const settings = business.settings || {};
  return (
    <>
      {!clientId && settings.contract_template && <p className="note">Modelo de contrato: <a href={settings.contract_template} target="_blank" rel="noreferrer">abrir modelo</a></p>}
      <Crud table="contracts" item="contrato" title="Contratos" businessId={business.id} fields={contractFields(settings)} lookups={lookups} onChanged={reload}
        defaults={{ recurrence: 'mensal', status: 'ativo', due_day: 10, start_date: today(), months: 12, end_date: endFrom(today(), 12), client_id: clientId || '' }}
        filterRows={clientId ? (rows) => rows.filter((r) => r.client_id === clientId) : undefined}
        columns={[
          { key: 'title', label: 'Contrato', render: (r, l) => <><b>{r.title}</b><br /><span className="muted small">{(l.clients.find(([id]) => id === r.client_id) || [])[1]}</span></> },
          { key: 'months', label: 'Duração', render: (r) => (r.months ? `${r.months} meses` : '') },
          { key: 'end_date', label: 'Término', render: (r) => { if (!r.end_date) return ''; const d = daysTo(r.end_date); return <span className={d < 0 ? 'neg' : d <= 45 ? 'warn-t' : ''}>{dateBR(r.end_date)}{d >= 0 && d <= 45 ? ` (${d}d)` : d < 0 ? ' (vencido)' : ''}</span>; } },
          { key: 'status', label: 'Status', render: (r) => <span className={'pill ' + (r.status === 'ativo' ? 'ok' : r.status === 'pausado' ? 'warn' : '')}>{{ ativo: 'Ativo', pausado: 'Pausado', encerrado: 'Encerrado' }[r.status]}</span> },
          { key: 'doc_url', label: 'Documento', type: 'url' },
          { key: 'value', label: 'Valor', type: 'money' },
        ]} />
    </>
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

function ClientPage({ business, client, contracts, lookups, reload, go }) {
  const [c, setC] = useState(client);
  const [newItem, setNewItem] = useState('');
  useEffect(() => setC(client), [client]);
  const onb = c.onboarding || [];
  const setOnb = async (next) => { setC({ ...c, onboarding: next }); await save('clients', { id: c.id, onboarding: next }); reload(); };
  const done = onb.filter((x) => x.done).length;
  const mrr = (contracts || []).filter((k) => k.client_id === c.id && k.status === 'ativo' && k.recurrence === 'mensal').reduce((s, k) => s + Number(k.value), 0);
  const template = business.settings?.onboarding || [];
  return (
    <>
      <button className="link back" onClick={() => go('agencia/clientes')}>← Clientes</button>
      <div className="client-head panel">
        <div>
          <h2 className="big">{c.name}</h2>
          <p className="muted">{[c.contact, c.phone, c.email, countryLabel(c.country)].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="client-stats">
          <div><span>Cliente desde</span><b>{dateBR(c.started_at) || '—'}</b></div>
          <div><span>Mensal</span><b>{brl(mrr)}</b></div>
          <div><span>Status</span><b className={c.status === 'ativo' ? 'pos' : ''}>{c.status === 'ativo' ? 'Ativo' : 'Inativo'}</b></div>
        </div>
      </div>

      <div className="cc-grid">
        <Contratos business={business} lookups={lookups} reload={reload} clientId={c.id} />
        <section className="panel">
          <div className="panel-head"><h2>Onboarding</h2><span className="muted small">{done}/{onb.length}</span></div>
          {onb.length > 0 && <div className="mx"><Progress value={done} target={onb.length} color="var(--green)" /></div>}
          <ul className="checklist">
            {onb.map((x, i) => (
              <li key={i}>
                <label><input type="checkbox" checked={x.done} onChange={() => setOnb(onb.map((y, j) => (j === i ? { ...y, done: !y.done } : y)))} /><span className={x.done ? 'done' : ''}>{x.t}</span></label>
                <button className="icon-btn" onClick={() => setOnb(onb.filter((_, j) => j !== i))} aria-label="Remover">✕</button>
              </li>
            ))}
          </ul>
          <form className="add-row" onSubmit={(e) => { e.preventDefault(); if (newItem.trim()) { setOnb([...onb, { t: newItem.trim(), done: false }]); setNewItem(''); } }}>
            <input placeholder="Adicionar etapa" value={newItem} onChange={(e) => setNewItem(e.target.value)} />
            <button className="btn ghost">Adicionar</button>
          </form>
          {onb.length === 0 && template.length > 0 && <div className="mx pb"><button className="btn" onClick={() => setOnb(template.map((t) => ({ t, done: false })))}>Aplicar modelo de onboarding</button></div>}
        </section>
      </div>
      <Tasks businessId={business.id} clientId={c.id} title="Tarefas do cliente" />
      <Ledger businessId={business.id} clientId={c.id} preset={{ month: '' }} title="Financeiro do cliente" hideKpis />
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
