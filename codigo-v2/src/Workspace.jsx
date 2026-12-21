import { useEffect, useMemo, useState } from 'react';
import { Crud, useRows, Modal } from './ui.jsx';
import { save, remove } from './db.js';
import { MODULES, STAGES, CATEGORIES, brl, dateBR, today } from './config.js';

const ORDER = ['financeiro', 'mensalidades', 'clientes', 'contratos', 'funil', 'entregas', 'ativos', 'produtos'];

export default function Workspace({ business, mod, go, onEdit }) {
  const mods = ORDER.filter((k) => business.modules.includes(k));
  const active = mods.includes(mod) ? mod : mods[0];
  const [clients, reloadClients] = useRows('clients', business.id);
  const [contracts, reloadContracts] = useRows('contracts', business.id);
  const [assets, reloadAssets] = useRows('assets', business.id);

  const lookups = useMemo(() => ({
    clients: (clients || []).map((c) => [c.id, c.name]),
    contracts: (contracts || []).map((c) => [c.id, c.title]),
    assets: (assets || []).map((a) => [a.id, a.name]),
  }), [clients, contracts, assets]);
  const reloadAll = () => { reloadClients(); reloadContracts(); reloadAssets(); };
  const p = { businessId: business.id, lookups, onChanged: reloadAll };

  return (
    <div className="ws">
      <div className="ws-head">
        <div>
          <p className="eyebrow"><i className="dot" style={{ background: business.color }} /> Gestão do negócio</p>
          <h1>{business.name}</h1>
          {business.description && <p className="muted">{business.description}</p>}
        </div>
        <button className="btn ghost" onClick={onEdit}>Configurar negócio</button>
      </div>
      <nav className="tabs sub">
        {mods.map((k) => <button key={k} className={k === active ? 'on' : ''} onClick={() => go(`n/${business.id}/${k}`)}>{MODULES[k].label}</button>)}
      </nav>
      {active === 'financeiro' && <Financeiro {...p} auto={business.auto_source} />}
      {active === 'clientes' && <Clientes {...p} />}
      {active === 'contratos' && <Contratos {...p} />}
      {active === 'mensalidades' && <Mensalidades business={business} contracts={contracts} clients={clients} />}
      {active === 'funil' && <Funil businessId={business.id} />}
      {active === 'entregas' && <Entregas {...p} />}
      {active === 'ativos' && <Ativos {...p} />}
      {active === 'produtos' && <Produtos />}
    </div>
  );
}

function Financeiro({ businessId, lookups, onChanged, auto }) {
  const [f, setF] = useState({ type: '', status: '', month: today().slice(0, 7) });
  const fields = [
    { key: 'type', label: 'Tipo', type: 'select', required: true, options: [['receita', 'Receita'], ['despesa', 'Despesa']] },
    { key: 'description', label: 'Descrição', required: true },
    { key: 'amount', label: 'Valor (R$)', type: 'money', required: true },
    { key: 'category', label: 'Categoria', suggest: [...CATEGORIES.receita, ...CATEGORIES.despesa] },
    { key: 'due_date', label: 'Vencimento', type: 'date', required: true },
    { key: 'status', label: 'Status', type: 'select', required: true, options: [['previsto', 'Previsto'], ['pago', 'Pago / recebido']], onSet: (v, s) => ({ paid_at: v === 'pago' ? s.paid_at || today() : null }) },
    { key: 'paid_at', label: 'Data do pagamento', type: 'date', show: (r) => r.status === 'pago' },
    { key: 'recurrence', label: 'Recorrência', type: 'select', required: true, options: [['unica', 'Única'], ['mensal', 'Mensal (custo ou receita fixa)']] },
    { key: 'client_id', label: 'Cliente', type: 'select', lookup: 'clients', show: () => lookups.clients.length },
    { key: 'contract_id', label: 'Contrato', type: 'select', lookup: 'contracts', show: () => lookups.contracts.length },
  ];
  const columns = [
    { key: 'due_date', label: 'Vencimento', type: 'date' },
    { key: 'description', label: 'Descrição', render: (r) => <><b>{r.description}</b>{r.recurrence === 'mensal' && <span className="tag">fixo</span>}<br /><span className="muted small">{r.category}</span></> },
    { key: 'type', label: 'Tipo', render: (r) => <span className={'pill ' + (r.type === 'receita' ? 'pos' : 'neg')}>{r.type === 'receita' ? 'Receita' : 'Despesa'}</span> },
    { key: 'status', label: 'Status', render: (r) => r.status === 'pago' ? <span className="pill ok">Pago {dateBR(r.paid_at)}</span> : <span className={'pill ' + (r.due_date < today() ? 'neg' : 'warn')}>{r.due_date < today() ? 'Vencido' : 'Previsto'}</span> },
    { key: 'amount', label: 'Valor', type: 'money' },
  ];
  const filterRows = (rows) => rows
    .filter((r) => (!f.type || r.type === f.type) && (!f.status || r.status === f.status) && (!f.month || r.due_date.startsWith(f.month)))
    .sort((a, b) => a.due_date.localeCompare(b.due_date));

  // Copia os lançamentos fixos do mês anterior para o mês filtrado (manual, sob demanda)
  const [rowsAll, reloadAll] = useRows('transactions', businessId);
  const [copyMsg, setCopyMsg] = useState('');
  const copyFixed = async () => {
    if (!f.month) return;
    const [y, m] = f.month.split('-').map(Number);
    const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
    const fixed = (rowsAll || []).filter((r) => r.recurrence === 'mensal' && r.due_date.startsWith(prev));
    const exists = (rowsAll || []).filter((r) => r.due_date.startsWith(f.month)).map((r) => r.description + r.amount);
    let n = 0;
    for (const r of fixed) {
      if (exists.includes(r.description + r.amount)) continue;
      const day = Math.min(Number(r.due_date.slice(8)), new Date(Date.UTC(y, m, 0)).getUTCDate());
      await save('transactions', { business_id: businessId, type: r.type, category: r.category, description: r.description, amount: r.amount, due_date: `${f.month}-${String(day).padStart(2, '0')}`, status: 'previsto', recurrence: 'mensal', client_id: r.client_id, contract_id: r.contract_id, asset_id: r.asset_id });
      n++;
    }
    setCopyMsg(n ? `${n} lançamento(s) fixo(s) criado(s).` : 'Nenhum lançamento fixo novo para copiar.');
    reloadAll();
  };

  const list = rowsAll ? filterRows(rowsAll) : [];
  const tot = (t, s) => list.filter((r) => r.type === t && (!s || r.status === s)).reduce((a, r) => a + Number(r.amount), 0);

  return (
    <>
      {auto && <p className="note">Faturamento e investimento em anúncios deste negócio entram automaticamente pela UTMify no Centro de Comando. Aqui você lança os demais custos e receitas.</p>}
      <div className="kpis small">
        <div className="kpi rev"><span className="kpi-label">Receitas</span><strong className="kpi-value">{brl(tot('receita'))}</strong><span className="kpi-sub">{brl(tot('receita', 'pago'))} recebido</span></div>
        <div className="kpi cost"><span className="kpi-label">Despesas</span><strong className="kpi-value">{brl(tot('despesa'))}</strong><span className="kpi-sub">{brl(tot('despesa', 'pago'))} pago</span></div>
        <div className={'kpi ' + (tot('receita') - tot('despesa') >= 0 ? 'pos' : 'neg')}><span className="kpi-label">Resultado</span><strong className="kpi-value">{brl(tot('receita') - tot('despesa'))}</strong><span className="kpi-sub">Do filtro atual</span></div>
      </div>
      {copyMsg && <p className="note">{copyMsg}</p>}
      <Crud key={rowsAll?.length} table="transactions" title="Lançamentos" businessId={businessId} fields={fields} columns={columns} lookups={lookups}
        onChanged={() => { reloadAll(); onChanged(); }}
        defaults={{ type: 'despesa', status: 'previsto', recurrence: 'unica', due_date: today() }} filterRows={filterRows}
        rowActions={(r, refresh) => r.status === 'previsto' && <button className="link green" onClick={async () => { await save('transactions', { id: r.id, status: 'pago', paid_at: today() }); refresh(); reloadAll(); }}>{r.type === 'receita' ? 'Recebido' : 'Pago'}</button>}
        toolbar={<>
          <input type="month" value={f.month} onChange={(e) => setF({ ...f, month: e.target.value })} aria-label="Mês" />
          <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} aria-label="Tipo"><option value="">Tudo</option><option value="receita">Receitas</option><option value="despesa">Despesas</option></select>
          <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} aria-label="Status"><option value="">Todos</option><option value="previsto">Previstos</option><option value="pago">Pagos</option></select>
          <button className="btn ghost" onClick={copyFixed} title="Cria no mês filtrado os lançamentos fixos do mês anterior">Copiar fixos do mês anterior</button>
        </>} />
    </>
  );
}

function Clientes(p) {
  return <Crud {...p} table="clients" title="Clientes" defaults={{ status: 'ativo' }}
    fields={[
      { key: 'name', label: 'Nome / empresa', required: true }, { key: 'contact', label: 'Responsável' },
      { key: 'phone', label: 'Telefone' }, { key: 'email', label: 'E-mail', type: 'email' },
      { key: 'document', label: 'CPF / CNPJ' }, { key: 'status', label: 'Status', type: 'select', required: true, options: [['ativo', 'Ativo'], ['inativo', 'Inativo']] },
      { key: 'notes', label: 'Observações', type: 'textarea', full: true },
    ]}
    columns={[
      { key: 'name', label: 'Cliente', render: (r) => <><b>{r.name}</b><br /><span className="muted small">{r.contact}</span></> },
      { key: 'phone', label: 'Telefone' }, { key: 'email', label: 'E-mail' },
      { key: 'status', label: 'Status', render: (r) => <span className={'pill ' + (r.status === 'ativo' ? 'ok' : '')}>{r.status === 'ativo' ? 'Ativo' : 'Inativo'}</span> },
    ]} />;
}

const REC = [['mensal', 'Mensal'], ['anual', 'Anual'], ['unico', 'Único']];
function Contratos(p) {
  return <Crud {...p} table="contracts" title="Contratos" defaults={{ recurrence: 'mensal', status: 'ativo', due_day: 10, start_date: today() }}
    fields={[
      { key: 'title', label: 'Contrato / serviço', required: true }, { key: 'client_id', label: 'Cliente', type: 'select', lookup: 'clients' },
      { key: 'value', label: 'Valor (R$)', type: 'money', required: true }, { key: 'recurrence', label: 'Cobrança', type: 'select', required: true, options: REC },
      { key: 'due_day', label: 'Dia do vencimento', type: 'number' }, { key: 'status', label: 'Status', type: 'select', required: true, options: [['ativo', 'Ativo'], ['pausado', 'Pausado'], ['encerrado', 'Encerrado']] },
      { key: 'start_date', label: 'Início', type: 'date' }, { key: 'end_date', label: 'Fim / renovação', type: 'date' },
      { key: 'doc_url', label: 'Link do contrato (Drive)', type: 'url', full: true }, { key: 'notes', label: 'Observações', type: 'textarea', full: true },
    ]}
    columns={[
      { key: 'title', label: 'Contrato', render: (r, l) => <><b>{r.title}</b><br /><span className="muted small">{(l.clients.find(([id]) => id === r.client_id) || [])[1]}</span></> },
      { key: 'recurrence', label: 'Cobrança', type: 'select', options: REC },
      { key: 'end_date', label: 'Renovação', render: (r) => r.end_date ? <span className={r.end_date < today() ? 'neg' : ''}>{dateBR(r.end_date)}</span> : '' },
      { key: 'status', label: 'Status', render: (r) => <span className={'pill ' + (r.status === 'ativo' ? 'ok' : r.status === 'pausado' ? 'warn' : '')}>{{ ativo: 'Ativo', pausado: 'Pausado', encerrado: 'Encerrado' }[r.status]}</span> },
      { key: 'doc_url', label: 'Documento', type: 'url' }, { key: 'value', label: 'Valor', type: 'money' },
    ]} />;
}

function Mensalidades({ business, contracts, clients }) {
  const [month, setMonth] = useState(today().slice(0, 7));
  const [txs, reload] = useRows('transactions', business.id);
  const [msg, setMsg] = useState('');
  const recurring = (contracts || []).filter((c) => c.recurrence === 'mensal' && c.status === 'ativo');
  const cname = (id) => (clients || []).find((c) => c.id === id)?.name || '';
  const charge = (c) => (txs || []).find((t) => t.contract_id === c.id && t.type === 'receita' && t.due_date.startsWith(month));
  const dueOf = (c) => {
    const [y, m] = month.split('-').map(Number);
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return `${month}-${String(Math.min(c.due_day || 10, last)).padStart(2, '0')}`;
  };
  const launch = async (list) => {
    for (const c of list) await save('transactions', { business_id: business.id, type: 'receita', category: 'Mensalidade', description: `Mensalidade · ${c.title}`, amount: c.value, due_date: dueOf(c), status: 'previsto', recurrence: 'unica', client_id: c.client_id, contract_id: c.id });
    setMsg(`${list.length} cobrança(s) lançada(s) no financeiro.`);
    reload();
  };
  const pending = recurring.filter((c) => !charge(c));
  const total = recurring.reduce((s, c) => s + Number(c.value), 0);
  const received = recurring.reduce((s, c) => s + (charge(c)?.status === 'pago' ? Number(c.value) : 0), 0);

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Mensalidades</h2>
        <div className="row-gap">
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Mês" />
          {pending.length > 0 && <button className="btn" onClick={() => launch(pending)}>Lançar {pending.length} cobrança(s) do mês</button>}
        </div>
      </div>
      <div className="kpis small inner">
        <div className="kpi"><span className="kpi-label">Recorrência do mês</span><strong className="kpi-value">{brl(total)}</strong></div>
        <div className="kpi pos"><span className="kpi-label">Recebido</span><strong className="kpi-value">{brl(received)}</strong></div>
        <div className="kpi warn"><span className="kpi-label">Em aberto</span><strong className="kpi-value">{brl(total - received)}</strong></div>
      </div>
      {msg && <p className="note">{msg}</p>}
      {!recurring.length ? <p className="muted pad">Cadastre contratos com cobrança mensal para acompanhar as mensalidades aqui.</p> : (
        <div className="table-wrap"><table>
          <thead><tr><th>Cliente / contrato</th><th>Vencimento</th><th>Status</th><th className="num">Valor</th><th /></tr></thead>
          <tbody>{recurring.map((c) => {
            const t = charge(c);
            return (
              <tr key={c.id}>
                <td><b>{cname(c.client_id) || c.title}</b><br /><span className="muted small">{c.title}</span></td>
                <td>{dateBR(t?.due_date || dueOf(c))}</td>
                <td>{!t ? <span className="pill">Não lançada</span> : t.status === 'pago' ? <span className="pill ok">Recebida {dateBR(t.paid_at)}</span> : <span className={'pill ' + (t.due_date < today() ? 'neg' : 'warn')}>{t.due_date < today() ? 'Vencida' : 'A receber'}</span>}</td>
                <td className="num">{brl(c.value)}</td>
                <td className="actions">
                  {!t && <button className="link" onClick={() => launch([c])}>Lançar</button>}
                  {t && t.status !== 'pago' && <button className="link green" onClick={async () => { await save('transactions', { id: t.id, status: 'pago', paid_at: today() }); reload(); }}>Recebido</button>}
                </td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
    </section>
  );
}

function Funil({ businessId }) {
  const [rows, reload] = useRows('deals', businessId);
  const [edit, setEdit] = useState(null);
  const [drag, setDrag] = useState(null);
  const move = async (d, stage) => { await save('deals', { id: d.id, stage, updated_at: new Date().toISOString() }); reload(); };
  const submit = async (e) => {
    e.preventDefault();
    await save('deals', { business_id: businessId, ...edit, value: Number(edit.value || 0), updated_at: new Date().toISOString() });
    setEdit(null); reload();
  };
  return (
    <section className="panel">
      <div className="panel-head"><h2>Funil comercial</h2><button className="btn" onClick={() => setEdit({ stage: 'lead', value: '' })}>+ Oportunidade</button></div>
      <div className="kanban">
        {STAGES.map(([k, l]) => {
          const items = (rows || []).filter((d) => d.stage === k);
          return (
            <div key={k} className={'col ' + k} onDragOver={(e) => e.preventDefault()} onDrop={() => drag && drag.stage !== k && move(drag, k)}>
              <div className="col-head"><b>{l}</b><span>{items.length} · {brl(items.reduce((s, d) => s + Number(d.value), 0))}</span></div>
              {items.map((d) => (
                <div key={d.id} className="deal" draggable onDragStart={() => setDrag(d)} onDragEnd={() => setDrag(null)} onClick={() => setEdit({ ...d })}>
                  <b>{d.title}</b>
                  <span className="muted small">{d.contact}</span>
                  <div className="deal-foot"><strong>{brl(d.value)}</strong>{d.next_date && <span className={d.next_date < today() ? 'neg' : 'muted'}>{dateBR(d.next_date)}</span>}</div>
                </div>
              ))}
            </div>
          );
        })}
      </div>
      {edit && (
        <Modal title={edit.id ? 'Oportunidade' : 'Nova oportunidade'} onClose={() => setEdit(null)}>
          <form className="form-grid" onSubmit={submit}>
            {[['title', 'Empresa / oportunidade', 'text', true], ['contact', 'Contato'], ['phone', 'Telefone'], ['value', 'Valor estimado (R$)', 'number'], ['next_action', 'Próxima ação'], ['next_date', 'Data da próxima ação', 'date']].map(([k, l, t, r]) => (
              <label key={k} className="field"><span>{l}{r && ' *'}</span><input type={t || 'text'} step={t === 'number' ? '0.01' : undefined} required={r} value={edit[k] ?? ''} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} /></label>
            ))}
            <label className="field"><span>Etapa</span><select value={edit.stage} onChange={(e) => setEdit({ ...edit, stage: e.target.value })}>{STAGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <label className="field full"><span>Observações</span><textarea rows={3} value={edit.notes ?? ''} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></label>
            <div className="modal-actions full">
              {edit.id && <button type="button" className="btn danger" onClick={async () => { await remove('deals', edit.id); setEdit(null); reload(); }}>Excluir</button>}
              <span style={{ flex: 1 }} />
              <button type="button" className="btn ghost" onClick={() => setEdit(null)}>Cancelar</button>
              <button className="btn">Salvar</button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}

function Entregas(p) {
  const [show, setShow] = useState('abertas');
  const ST = [['a_fazer', 'A fazer'], ['fazendo', 'Fazendo'], ['feito', 'Feito']];
  return <Crud {...p} table="tasks" title="Entregas" defaults={{ status: 'a_fazer', priority: 'media' }}
    filterRows={(rows) => rows.filter((r) => show === 'todas' || r.status !== 'feito').sort((a, b) => (a.due_date || '9').localeCompare(b.due_date || '9'))}
    toolbar={<select value={show} onChange={(e) => setShow(e.target.value)} aria-label="Mostrar"><option value="abertas">Em aberto</option><option value="todas">Todas</option></select>}
    rowActions={(r, refresh) => r.status !== 'feito' && <button className="link green" onClick={async () => { await save('tasks', { id: r.id, status: 'feito' }); refresh(); }}>Concluir</button>}
    fields={[
      { key: 'title', label: 'Entrega', required: true, full: true }, { key: 'client_id', label: 'Cliente', type: 'select', lookup: 'clients' },
      { key: 'due_date', label: 'Prazo', type: 'date' }, { key: 'status', label: 'Status', type: 'select', required: true, options: ST },
      { key: 'priority', label: 'Prioridade', type: 'select', required: true, options: [['baixa', 'Baixa'], ['media', 'Média'], ['alta', 'Alta']] },
      { key: 'link', label: 'Link (Drive)', type: 'url', full: true }, { key: 'notes', label: 'Observações', type: 'textarea', full: true },
    ]}
    columns={[
      { key: 'title', label: 'Entrega', render: (r, l) => <><b className={r.status === 'feito' ? 'done' : ''}>{r.title}</b><br /><span className="muted small">{(l.clients.find(([id]) => id === r.client_id) || [])[1]}</span></> },
      { key: 'due_date', label: 'Prazo', render: (r) => r.due_date ? <span className={r.status !== 'feito' && r.due_date < today() ? 'neg' : ''}>{dateBR(r.due_date)}</span> : '' },
      { key: 'priority', label: 'Prioridade', render: (r) => <span className={'pill ' + (r.priority === 'alta' ? 'neg' : r.priority === 'media' ? 'warn' : '')}>{{ baixa: 'Baixa', media: 'Média', alta: 'Alta' }[r.priority]}</span> },
      { key: 'status', label: 'Status', type: 'select', options: ST }, { key: 'link', label: 'Link', type: 'url' },
    ]} />;
}

function Ativos(p) {
  const ST = [['estoque', 'Em estoque'], ['ativo', 'Instalado'], ['manutencao', 'Manutenção'], ['retirado', 'Retirado']];
  return <Crud {...p} table="assets" title="Ativos" defaults={{ status: 'ativo' }}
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

function Produtos() {
  return (
    <section className="panel pad">
      <h2>Produtos</h2>
      <p className="muted">Os infoprodutos continuam no sistema atual enquanto redesenhamos este módulo. Nada foi alterado lá.</p>
      <a className="btn" href="../#produtos" target="_blank" rel="noreferrer">Abrir produtos no sistema atual</a>
    </section>
  );
}
