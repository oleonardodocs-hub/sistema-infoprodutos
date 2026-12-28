import { useEffect, useMemo, useState } from 'react';
import { Crud, useRows, Modal } from './ui.jsx';
import { save, remove, list, setGoal } from './db.js';
import { STAGES, CATEGORIES, NATURES, brl, dateBR, today, monthLabel, addMonths, GERAL, bizOf } from './config.js';

export function Kpi({ label, value, sub, tone, children }) {
  return (
    <div className={'kpi ' + (tone || '')}>
      <span className="kpi-label">{label}</span>
      <strong className="kpi-value">{value}</strong>
      {sub && <span className="kpi-sub">{sub}</span>}
      {children}
    </div>
  );
}

export function Progress({ value, target, color }) {
  const p = target ? Math.min(100, (value / target) * 100) : 0;
  return <div className="meter" style={{ '--c': color || 'var(--blue)' }}><i style={{ width: `${p}%` }} /></div>;
}

export function Tabs({ items, active, onPick }) {
  return (
    <nav className="tabs sub">
      {items.map(([k, l]) => <button key={k} className={k === active ? 'on' : ''} onClick={() => onPick(k)}>{l}</button>)}
    </nav>
  );
}

export function Bars({ data }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.receita, d.custo]));
  const W = 560, H = 250, pad = 26, bw = (W - pad * 2) / data.length;
  const y = (v) => H - 24 - (v / max) * (H - 44);
  const line = data.map((d, i) => `${pad + bw * i + bw / 2},${y(Math.max(0, d.lucro))}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="bars" role="img" aria-label="Receita e custos por mês">
      {[0.25, 0.5, 0.75, 1].map((g) => <line key={g} x1={pad} x2={W - pad} y1={y(max * g)} y2={y(max * g)} className="grid" />)}
      {data.map((d, i) => {
        const x = pad + bw * i + bw * 0.18, w = bw * 0.3;
        return (
          <g key={d.key}>
            <rect x={x} y={y(d.receita)} width={w} height={H - 24 - y(d.receita)} rx="3" className="b-rev"><title>Receita {brl(d.receita)}</title></rect>
            <rect x={x + w + 3} y={y(d.custo)} width={w} height={H - 24 - y(d.custo)} rx="3" className="b-cost"><title>Custos {brl(d.custo)}</title></rect>
            <text x={pad + bw * i + bw / 2} y={H - 6} className="b-lbl">{d.label}</text>
          </g>
        );
      })}
      <polyline points={line} className="b-line" />
    </svg>
  );
}
export const Legend = () => <div className="legend"><span><i className="sw rev" />Receita</span><span><i className="sw cost" />Custos</span><span><i className="sw line" />Lucro</span></div>;

/* ---------------- Lançamentos (financeiro) ---------------- */
export function Ledger({ businessId, businesses = [], preset = {}, title = 'Lançamentos', clientId, hideKpis, auto }) {
  const [dlg, ask] = usePayDialog();
  const [f, setF] = useState({ type: preset.type || '', status: preset.status || '', month: preset.month ?? today().slice(0, 7), biz: '' });
  const [clients, setClients] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [all, setAll] = useState(null);
  const [ver, setVer] = useState(0);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    const flt = businessId ? { business_id: businessId } : {};
    list('clients', flt).then(setClients);
    list('contracts', flt).then(setContracts);
    list('transactions', flt).then(setAll);
  }, [businessId, ver]);
  const lookups = {
    clients: clients.map((c) => [c.id, c.name]),
    contracts: contracts.map((c) => [c.id, c.title]),
    businesses: [['geral', GERAL.name], ...businesses.map((b) => [b.id, b.name])],
  };
  const bName = (id) => bizOf(businesses, id);

  const fields = [
    !businessId && { key: 'business_id', label: 'Negócio (centro de custo)', type: 'select', required: true, lookup: 'businesses', full: true },
    { key: 'type', label: 'Tipo', type: 'select', required: true, options: [['receita', 'Receita'], ['despesa', 'Despesa']], onSet: (v) => (v === 'despesa' ? { client_id: '' } : {}) },
    { key: 'description', label: 'Descrição', required: true },
    { key: 'amount', label: 'Valor (R$)', type: 'money', required: true },
    { key: 'nature', label: 'Natureza do custo', type: 'select', required: true, options: NATURES, show: (r) => r.type === 'despesa' },
    { key: 'category', label: 'Categoria', suggest: [...CATEGORIES.receita, ...CATEGORIES.despesa] },
    { key: 'due_date', label: 'Vencimento', type: 'date', required: true },
    { key: 'status', label: 'Status', type: 'select', required: true, options: [['previsto', 'Previsto'], ['pago', 'Pago / recebido']], onSet: (v, s) => ({ paid_at: v === 'pago' ? s.paid_at || today() : null }) },
    { key: 'paid_at', label: 'Data do pagamento', type: 'date', show: (r) => r.status === 'pago' },
    { key: 'recurrence', label: 'Repete todo mês?', type: 'select', required: true, options: [['unica', 'Não'], ['mensal', 'Sim (fixo)']] },
    { key: 'notes', label: 'Observação', type: 'textarea', full: true },
    { key: 'client_id', label: 'Cliente (opcional)', type: 'select', lookup: 'clients', show: (r) => r.type === 'receita' && lookups.clients.length && (!r.business_id || clients.some((c) => c.business_id === r.business_id)), onSet: undefined },
  ].filter(Boolean);
  const columns = [
    { key: 'due_date', label: 'Vencimento', type: 'date' },
    { key: 'description', label: 'Descrição', render: (r) => <><b>{r.description}</b>{(r.recurrence === 'mensal' || r.fixed_cost_id) && <span className="tag">fixo</span>}<br /><span className="muted small">{[r.category, r.type === 'despesa' && r.nature === 'investimento' && 'Investimento'].filter(Boolean).join(' · ')}</span>{r.notes && <small className="obs">{r.notes}</small>}</> },
    !businessId && { key: 'business_id', label: 'Negócio', render: (r) => <span className="biz-chip"><i className="dot" style={{ background: bName(r.business_id)?.color }} />{bName(r.business_id)?.name}</span> },
    { key: 'status', label: 'Status', render: (r) => r.status === 'pago' ? <span className="pill ok" title={timing(r.paid_at, r.due_date)}>{r.type === 'receita' ? 'Recebido' : 'Pago'} {dateBR(r.paid_at)}</span> : <span className={'pill ' + (r.due_date < today() ? 'neg' : 'warn')}>{r.due_date < today() ? 'Vencido' : r.type === 'receita' ? 'A receber' : 'A pagar'}</span> },
    { key: 'amount', label: 'Valor', type: 'money', render: (r) => <span className={r.type === 'receita' ? 'pos' : 'neg'}>{r.type === 'receita' ? '+' : '−'} {brl(r.amount)}</span> },
  ].filter(Boolean);

  const filterRows = (rows) => rows
    .filter((r) => (!f.type || r.type === f.type) && (!f.status || r.status === f.status) && (!f.month || r.due_date.startsWith(f.month))
      && (!f.biz || (r.business_id || 'geral') === f.biz) && (!clientId || r.client_id === clientId))
    .sort((a, b) => a.due_date.localeCompare(b.due_date));

  const copyFixed = async () => {
    if (!f.month) return;
    const prev = addMonths(f.month, -1);
    const [y, m] = f.month.split('-').map(Number);
    const rows = all || [];
    const exists = new Set(rows.filter((r) => r.due_date.startsWith(f.month)).map((r) => r.business_id + r.description));
    let n = 0;
    for (const r of rows.filter((x) => x.recurrence === 'mensal' && x.due_date.startsWith(prev) && (!f.biz || x.business_id === f.biz))) {
      if (exists.has(r.business_id + r.description)) continue;
      const day = Math.min(Number(r.due_date.slice(8)), new Date(Date.UTC(y, m, 0)).getUTCDate());
      await save('transactions', { business_id: r.business_id, type: r.type, nature: r.nature, category: r.category, description: r.description, amount: r.amount, due_date: `${f.month}-${String(day).padStart(2, '0')}`, status: 'previsto', recurrence: 'mensal', client_id: r.client_id, contract_id: r.contract_id });
      n++;
    }
    setMsg(n ? `${n} lançamento(s) fixo(s) copiado(s) de ${monthLabel(prev)}.` : `Nenhum lançamento fixo novo em ${monthLabel(prev)}.`);
    setVer((v) => v + 1);
  };

  const shown = all ? filterRows(all) : [];
  const tot = (t, s) => shown.filter((r) => r.type === t && (!s || r.status === s)).reduce((a, r) => a + Number(r.amount), 0);

  return (
    <>
      {auto && <p className="note">Vendas e investimento em anúncios entram automaticamente pela UTMify. Aqui ficam os demais custos e receitas.</p>}
      {!hideKpis && (
        <div className="kpis small">
          <Kpi label="Receitas" value={brl(tot('receita'))} sub={`${brl(tot('receita', 'pago'))} recebido`} tone="rev" />
          <Kpi label="Despesas" value={brl(tot('despesa'))} sub={`${brl(tot('despesa', 'pago'))} pago`} tone="cost" />
          <Kpi label="Resultado" value={brl(tot('receita') - tot('despesa'))} sub="Do filtro atual" tone={tot('receita') - tot('despesa') >= 0 ? 'pos' : 'neg'} />
        </div>
      )}
      {msg && <p className="note">{msg}</p>}
      <Crud key={ver} item="lançamento" table="transactions" title={title} businessId={businessId} fields={fields} columns={columns} lookups={lookups}
        onChanged={() => setVer((v) => v + 1)}
        onSaved={(r) => { if (r && f.month && !r.due_date.startsWith(f.month)) { setF((x) => ({ ...x, month: r.due_date.slice(0, 7) })); setMsg(`Lançamento salvo com vencimento em ${dateBR(r.due_date)}. O filtro foi trocado para ${monthLabel(r.due_date.slice(0, 7)).toLowerCase()}.`); } }}
        defaults={{ type: preset.type || 'despesa', nature: 'variavel', status: 'previsto', recurrence: 'unica', due_date: today(), client_id: clientId || '', business_id: businessId || f.biz || '' }} filterRows={filterRows}
        toEdit={businessId ? undefined : (r) => ({ ...r, business_id: r.business_id || 'geral' })} beforeSave={businessId ? undefined : (r) => ({ ...r, business_id: r.business_id === 'geral' ? null : r.business_id })}
        rowActions={(r, refresh) => r.status === 'previsto' && <button className="link green" onClick={async () => { const x = await ask({ type: r.type, title: r.description, amount: r.amount, due: r.due_date, notes: r.notes }); if (!x) return; await save('transactions', { id: r.id, status: 'pago', paid_at: x.paid_at, notes: x.notes || null }); setVer((v) => v + 1); }}>{r.type === 'receita' ? 'Recebido' : 'Pago'}</button>}
        toolbar={<>
          <input type="month" value={f.month} onChange={(e) => setF({ ...f, month: e.target.value })} aria-label="Mês" />
          <button className={'btn ghost' + (!f.month ? ' on-ghost' : '')} onClick={() => setF({ ...f, month: f.month ? '' : today().slice(0, 7) })} title="Alterna entre o mês e todos os meses">{f.month ? 'Todos os meses' : 'Só este mês'}</button>
          {!businessId && <select value={f.biz} onChange={(e) => setF({ ...f, biz: e.target.value })} aria-label="Negócio"><option value="">Todos os negócios</option><option value="geral">{GERAL.name}</option>{businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>}
          {!preset.type && <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} aria-label="Tipo"><option value="">Receitas e despesas</option><option value="receita">Receitas</option><option value="despesa">Despesas</option></select>}
          {!preset.status && <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} aria-label="Status"><option value="">Todos</option><option value="previsto">Em aberto</option><option value="pago">Pagos</option></select>}
          {!clientId && <button className="btn ghost" onClick={copyFixed} title="Cria no mês filtrado os lançamentos fixos do mês anterior">Copiar fixos</button>}
        </>} />
      {dlg}
    </>
  );
}

/* ---------------- Tarefas (lista e quadro) ---------------- */
const TST = [['a_fazer', 'A fazer'], ['fazendo', 'Fazendo'], ['feito', 'Feito']];
const PRI = [['baixa', 'Baixa'], ['media', 'Média'], ['alta', 'Alta']];
export function Tasks({ businessId, clientId, clients = [], title = 'Tarefas' }) {
  const [rows, reload] = useRows('tasks', businessId);
  const [view, setView] = useState('quadro');
  const [edit, setEdit] = useState(null);
  const [drag, setDrag] = useState(null);
  const [fc, setFc] = useState('');
  const cName = (id) => clients.find((c) => c.id === id)?.name;
  const mine = (rows || []).filter((t) => (!clientId || t.client_id === clientId) && (!fc || t.client_id === fc))
    .sort((a, b) => (a.due_date || '9').localeCompare(b.due_date || '9'));
  const move = async (t, status) => { await save('tasks', { id: t.id, status }); reload(); };
  const submit = async (e) => { e.preventDefault(); await save('tasks', { business_id: businessId, ...edit }); setEdit(null); reload(); };
  const card = (t) => (
    <div key={t.id} className={'deal pri-' + t.priority} draggable onDragStart={() => setDrag(t)} onDragEnd={() => setDrag(null)} onClick={() => setEdit({ ...t })}>
      <b className={t.status === 'feito' ? 'done' : ''}>{t.title}</b>
      {!clientId && t.client_id && <span className="muted small">{cName(t.client_id)}</span>}
      <div className="deal-foot"><span className={'pill ' + (t.priority === 'alta' ? 'neg' : t.priority === 'media' ? 'warn' : '')}>{PRI.find(([k]) => k === t.priority)?.[1]}</span>
        {t.due_date && <span className={t.status !== 'feito' && t.due_date < today() ? 'neg' : 'muted'}>{dateBR(t.due_date)}</span>}</div>
    </div>
  );
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{title}</h2>
        <div className="row-gap">
          {!clientId && clients.length > 0 && <select value={fc} onChange={(e) => setFc(e.target.value)} aria-label="Cliente"><option value="">Todos os clientes</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}
          <div className="seg"><button className={view === 'quadro' ? 'on' : ''} onClick={() => setView('quadro')}>Quadro</button><button className={view === 'lista' ? 'on' : ''} onClick={() => setView('lista')}>Lista</button></div>
          <button className="btn" onClick={() => setEdit({ status: 'a_fazer', priority: 'media', client_id: clientId || '' })}>+ Tarefa</button>
        </div>
      </div>
      {view === 'quadro' ? (
        <div className="kanban k3">
          {TST.map(([k, l]) => {
            const items = mine.filter((t) => t.status === k);
            return (
              <div key={k} className={'col ' + (k === 'feito' ? 'ganho' : '')} onDragOver={(e) => e.preventDefault()} onDrop={() => drag && drag.status !== k && move(drag, k)}>
                <div className="col-head"><b>{l}</b><span>{items.length}</span></div>
                {items.map(card)}
              </div>
            );
          })}
        </div>
      ) : mine.length === 0 ? <p className="muted pad">Nenhuma tarefa.</p> : (
        <div className="table-wrap"><table>
          <thead><tr><th /><th>Tarefa</th>{!clientId && <th>Cliente</th>}<th>Prazo</th><th>Prioridade</th><th>Status</th></tr></thead>
          <tbody>{mine.map((t) => (
            <tr key={t.id}>
              <td><input type="checkbox" checked={t.status === 'feito'} onChange={() => move(t, t.status === 'feito' ? 'a_fazer' : 'feito')} aria-label="Concluída" /></td>
              <td><button className="link plain" onClick={() => setEdit({ ...t })}><b className={t.status === 'feito' ? 'done' : ''}>{t.title}</b></button></td>
              {!clientId && <td>{cName(t.client_id)}</td>}
              <td className={t.status !== 'feito' && t.due_date && t.due_date < today() ? 'neg' : ''}>{dateBR(t.due_date)}</td>
              <td>{PRI.find(([k]) => k === t.priority)?.[1]}</td>
              <td>{TST.find(([k]) => k === t.status)?.[1]}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      {edit && (
        <Modal title={edit.id ? 'Tarefa' : 'Nova tarefa'} onClose={() => setEdit(null)}>
          <form className="form-grid" onSubmit={submit}>
            <label className="field full"><span>Tarefa *</span><input required value={edit.title || ''} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></label>
            {!clientId && clients.length > 0 && <label className="field"><span>Cliente</span><select value={edit.client_id || ''} onChange={(e) => setEdit({ ...edit, client_id: e.target.value })}><option value="">—</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
            <label className="field"><span>Prazo</span><input type="date" value={edit.due_date || ''} onChange={(e) => setEdit({ ...edit, due_date: e.target.value })} /></label>
            <label className="field"><span>Status</span><select value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>{TST.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <label className="field"><span>Prioridade</span><select value={edit.priority} onChange={(e) => setEdit({ ...edit, priority: e.target.value })}>{PRI.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <label className="field full"><span>Link (Drive)</span><input type="url" value={edit.link || ''} onChange={(e) => setEdit({ ...edit, link: e.target.value })} /></label>
            <label className="field full"><span>Observações</span><textarea rows={3} value={edit.notes || ''} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></label>
            <div className="modal-actions full">
              {edit.id && <button type="button" className="btn danger" onClick={async () => { await remove('tasks', edit.id); setEdit(null); reload(); }}>Excluir</button>}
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

/* ---------------- Comercial (funil) ---------------- */
export function Funil({ businessId }) {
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
      <div className="panel-head"><h2>Comercial</h2><button className="btn" onClick={() => setEdit({ stage: 'lead', value: '' })}>+ Oportunidade</button></div>
      <div className="kanban">
        {STAGES.map(([k, l]) => {
          const items = (rows || []).filter((d) => d.stage === k);
          return (
            <div key={k} className={'col ' + k} onDragOver={(e) => e.preventDefault()} onDrop={() => drag && drag.stage !== k && move(drag, k)}>
              <div className="col-head"><b>{l}</b><span>{items.length} · {brl(items.reduce((s, d) => s + Number(d.value), 0))}</span></div>
              {items.map((d) => (
                <div key={d.id} className="deal" draggable onDragStart={() => setDrag(d)} onDragEnd={() => setDrag(null)} onClick={() => setEdit({ ...d })}>
                  <b>{d.title}</b>
                  <span className="muted small">{d.next_action || d.contact}</span>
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

/* ---------------- Metas ---------------- */
export const METRICS = { novos_clientes: ['Novos clientes', false], faturamento: ['Faturamento', true], lucro: ['Lucro', true] };
export function useGoals(businessId) {
  const [goals, setGoals] = useState([]);
  const reload = () => list('goals', { business_id: businessId }).then(setGoals);
  useEffect(() => { reload(); }, [businessId]);
  const get = (month, metric) => Number(goals.find((g) => g.month === month && g.metric === metric)?.target || 0);
  return [get, reload];
}
export function GoalsEditor({ businessId, metrics, onSaved }) {
  const [get, reload] = useGoals(businessId);
  const months = [0, 1, 2, 3].map((i) => addMonths(today().slice(0, 7), i));
  const [draft, setDraft] = useState({});
  const val = (m, k) => draft[m + k] ?? (get(m, k) || '');
  const commit = async (m, k) => {
    if (draft[m + k] === undefined) return;
    await setGoal(businessId, m, k, draft[m + k]);
    await reload(); onSaved && onSaved();
  };
  return (
    <section className="panel">
      <div className="panel-head"><h2>Metas</h2><span className="muted small">Edite e saia do campo para salvar</span></div>
      <div className="table-wrap"><table>
        <thead><tr><th>Mês</th>{metrics.map((k) => <th key={k}>{METRICS[k][0]}{METRICS[k][1] ? ' (R$)' : ''}</th>)}</tr></thead>
        <tbody>{months.map((m) => (
          <tr key={m}>
            <td><b>{monthLabel(m)}</b></td>
            {metrics.map((k) => <td key={k}><input type="number" min="0" step={METRICS[k][1] ? '0.01' : '1'} value={val(m, k)} onChange={(e) => setDraft({ ...draft, [m + k]: e.target.value })} onBlur={() => commit(m, k)} aria-label={`${METRICS[k][0]} ${m}`} /></td>)}
          </tr>
        ))}</tbody>
      </table></div>
    </section>
  );
}

/* ---------------- Mensalidades ---------------- */
export function Mensalidades({ businessId, contracts, clients }) {
  const [month, setMonth] = useState(today().slice(0, 7));
  const [txs, reload] = useRows('transactions', businessId);
  const [msg, setMsg] = useState('');
  const recurring = (contracts || []).filter((c) => c.recurrence === 'mensal' && c.status === 'ativo');
  const cname = (id) => (clients || []).find((c) => c.id === id)?.name || '';
  const charge = (c) => (txs || []).find((t) => t.contract_id === c.id && t.type === 'receita' && t.due_date.startsWith(month));
  const dueOf = (c) => {
    const [y, m] = month.split('-').map(Number);
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return `${month}-${String(Math.min(c.due_day || 10, last)).padStart(2, '0')}`;
  };
  const launch = async (arr) => {
    for (const c of arr) await save('transactions', { business_id: businessId, type: 'receita', category: 'Mensalidade', description: `Mensalidade · ${cname(c.client_id) || c.title}`, amount: c.value, due_date: dueOf(c), status: 'previsto', recurrence: 'unica', client_id: c.client_id, contract_id: c.id });
    setMsg(`${arr.length} cobrança(s) lançada(s) no financeiro.`);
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
          {pending.length > 0 && <button className="btn" onClick={() => launch(pending)}>Lançar {pending.length} cobrança(s)</button>}
        </div>
      </div>
      <div className="kpis small inner">
        <Kpi label="Recorrência do mês" value={brl(total)} />
        <Kpi label="Recebido" value={brl(received)} tone="pos" />
        <Kpi label="Em aberto" value={brl(total - received)} tone="warn" />
      </div>
      {msg && <p className="note mx">{msg}</p>}
      {!recurring.length ? <p className="muted pad">Cadastre contratos mensais ativos para acompanhar as mensalidades.</p> : (
        <div className="table-wrap"><table>
          <thead><tr><th>Cliente</th><th>Vencimento</th><th>Status</th><th className="num">Valor</th><th /></tr></thead>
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

export function useCountUp(value, ms = 1100) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf; const start = performance.now(); const from = 0;
    const step = (now) => { const k = Math.min(1, (now - start) / ms); setV(from + (value - from) * (1 - Math.pow(1 - k, 3))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return v;
}
export function CountMoney({ value }) { return <>{brl(useCountUp(value))}</>; }

/* ---------------- Contas do mês com check (qualquer negócio) ---------------- */
export function MonthBills({ business, onChanged }) {
  const [month, setMonth] = useState(today().slice(0, 7));
  const [rows, setRows] = useState(null);
  const [add, setAdd] = useState(null);
  const [busy, setBusy] = useState(null);
  const [dlg, ask] = usePayDialog();
  const load = () => list('transactions', { business_id: business.id }).then((r) => setRows(r.filter((t) => t.due_date.startsWith(month)).sort((a, b) => a.due_date.localeCompare(b.due_date))));
  useEffect(() => { load(); }, [business.id, month]);
  const flip = async (t) => {
    let patch = { id: t.id, status: 'previsto', paid_at: null };
    if (t.status !== 'pago') {
      const r = await ask({ type: t.type, title: t.description, amount: t.amount, due: t.due_date, notes: t.notes });
      if (!r) return;
      patch = { id: t.id, status: 'pago', paid_at: r.paid_at, notes: r.notes || null };
    }
    setBusy(t.id);
    await save('transactions', patch);
    await load(); setBusy(null); onChanged && onChanged();
  };
  const submit = async (e) => {
    e.preventDefault();
    await save('transactions', { business_id: business.id, ...add, amount: Number(add.amount), nature: add.type === 'despesa' ? add.nature : 'variavel', paid_at: add.status === 'pago' ? today() : null });
    setAdd(null); await load(); onChanged && onChanged();
  };
  const col = (type) => {
    const list_ = (rows || []).filter((t) => t.type === type);
    const tot = list_.reduce((s, t) => s + Number(t.amount), 0);
    const ok = list_.filter((t) => t.status === 'pago').reduce((s, t) => s + Number(t.amount), 0);
    return (
      <div className="bills-col">
        <div className="bills-head"><b>{type === 'receita' ? 'A receber' : 'A pagar'}</b><span className="muted small">{brl(ok)} de {brl(tot)}</span></div>
        <Progress value={ok} target={tot || 1} color={type === 'receita' ? 'var(--green)' : 'var(--amber)'} />
        {list_.length === 0 ? <p className="muted small" style={{ marginTop: 10 }}>Nada lançado neste mês.</p> : (
          <ul className="ops pay-list flat">{list_.map((t) => {
            const paid = t.status === 'pago'; const late = !paid && t.due_date < today();
            return (
              <li key={t.id}>
                <span><b>{t.description}</b>{t.recurrence === 'mensal' && <span className="tag">fixo</span>}<br /><small className="muted">{brl(t.amount)}{t.type === 'despesa' && t.nature === 'investimento' ? ' · investimento' : ''}{paid && timing(t.paid_at, t.due_date) ? ` · ${timing(t.paid_at, t.due_date)}` : ''}</small>{t.notes && <small className="obs">{t.notes}</small>}</span>
                <button className={'paycheck ' + (paid ? 'on' : late ? 'late' : '')} disabled={busy === t.id} onClick={() => flip(t)} title={paid ? 'Clique para desfazer' : 'Dar baixa'}>
                  <i>{paid ? '✓' : ''}</i><span>{busy === t.id ? 'Salvando…' : paid ? `${type === 'receita' ? 'Recebido' : 'Pago'} ${dateBR(t.paid_at).slice(0, 5)}` : late ? `Vencido ${dateBR(t.due_date).slice(0, 5)}` : `Vence ${dateBR(t.due_date).slice(0, 5)}`}</span>
                </button>
              </li>
            );
          })}</ul>
        )}
      </div>
    );
  };
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Cobranças e contas do mês</h2>
        <div className="row-gap">
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Mês" />
          <button className="btn" onClick={() => setAdd({ type: 'receita', description: '', amount: '', due_date: today(), status: 'previsto', recurrence: 'unica', nature: 'variavel', category: '' })}>+ Lançamento</button>
        </div>
      </div>
      {!rows ? <p className="muted pad">Carregando…</p> : <div className="bills">{col('receita')}{col('despesa')}</div>}
      <p className="muted small mx pb">Tudo aqui já está no Financeiro, no centro de custo {business.name.trim()}.</p>
      {dlg}
      {add && (
        <Modal title="Novo lançamento" onClose={() => setAdd(null)}>
          <form className="form-grid" onSubmit={submit}>
            <div className="field full"><span>Tipo</span><div className="seg"><button type="button" className={add.type === 'receita' ? 'on' : ''} onClick={() => setAdd({ ...add, type: 'receita' })}>Receita (cobrança)</button><button type="button" className={add.type === 'despesa' ? 'on' : ''} onClick={() => setAdd({ ...add, type: 'despesa' })}>Despesa (conta)</button></div></div>
            <label className="field"><span>Descrição *</span><input required value={add.description} onChange={(e) => setAdd({ ...add, description: e.target.value })} /></label>
            <label className="field"><span>Valor (R$) *</span><input required type="number" step="0.01" min="0" value={add.amount} onChange={(e) => setAdd({ ...add, amount: e.target.value })} /></label>
            <label className="field"><span>Vencimento</span><input type="date" required value={add.due_date} onChange={(e) => setAdd({ ...add, due_date: e.target.value })} /></label>
            <label className="field"><span>Repete todo mês?</span><select value={add.recurrence} onChange={(e) => setAdd({ ...add, recurrence: e.target.value })}><option value="unica">Não</option><option value="mensal">Sim (fixo)</option></select></label>
            {add.type === 'despesa' && <label className="field"><span>Natureza do custo</span><select value={add.nature} onChange={(e) => setAdd({ ...add, nature: e.target.value })}>{NATURES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>}
            <label className="field"><span>Já foi {add.type === 'receita' ? 'recebido' : 'pago'}?</span><select value={add.status} onChange={(e) => setAdd({ ...add, status: e.target.value })}><option value="previsto">Não</option><option value="pago">Sim, hoje</option></select></label>
            <div className="modal-actions full"><button type="button" className="btn ghost" onClick={() => setAdd(null)}>Cancelar</button><button className="btn">Salvar</button></div>
          </form>
        </Modal>
      )}
    </section>
  );
}

/* ---------------- Janela de baixa (data real + observação) ---------------- */
const diffDays = (a, b) => Math.round((new Date(a + 'T00:00:00Z') - new Date(b + 'T00:00:00Z')) / 864e5);
export function timing(paid, due) {
  if (!paid || !due) return '';
  const d = diffDays(paid, due);
  return d === 0 ? 'no dia' : d < 0 ? `${-d} dia${d < -1 ? 's' : ''} antes` : `${d} dia${d > 1 ? 's' : ''} de atraso`;
}
export function usePayDialog() {
  const [req, setReq] = useState(null);
  const ask = (info) => new Promise((resolve) => setReq({ ...info, resolve, paid_at: today(), notes: info.notes || '' }));
  const close = (val) => { req.resolve(val); setReq(null); };
  const el = req && (
    <Modal title={req.type === 'despesa' ? 'Confirmar pagamento' : 'Confirmar recebimento'} onClose={() => close(null)}>
      <form className="form-grid" onSubmit={(e) => { e.preventDefault(); close({ paid_at: req.paid_at, notes: req.notes }); }}>
        <div className="pay-sum full">
          <b>{req.title}</b>
          <span>{brl(req.amount)} · vencimento {dateBR(req.due)}</span>
        </div>
        <label className="field"><span>{req.type === 'despesa' ? 'Pago em' : 'Recebido em'}</span><input type="date" required value={req.paid_at} onChange={(e) => setReq({ ...req, paid_at: e.target.value })} /></label>
        <div className="field"><span>Situação</span><b className={'timing ' + (diffDays(req.paid_at, req.due) > 0 ? 'neg' : 'pos')}>{timing(req.paid_at, req.due) ? `Pagou ${timing(req.paid_at, req.due)}` : ''}</b></div>
        <label className="field full"><span>Observação</span><textarea rows={3} value={req.notes} onChange={(e) => setReq({ ...req, notes: e.target.value })} placeholder="Ex.: pagou via PIX no dia 15, combinado por WhatsApp" /></label>
        <div className="modal-actions full"><button type="button" className="btn ghost" onClick={() => close(null)}>Cancelar</button><button className="btn">Confirmar baixa</button></div>
      </form>
    </Modal>
  );
  return [el, ask];
}

export function MonthNav({ value, onChange }) {
  const cur = today().slice(0, 7);
  return (
    <div className="month-nav">
      <button onClick={() => onChange(addMonths(value, -1))} aria-label="Mês anterior">‹</button>
      <input type="month" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} aria-label="Mês" />
      <button onClick={() => onChange(addMonths(value, 1))} aria-label="Próximo mês">›</button>
      {value !== cur && <button className="today" onClick={() => onChange(cur)}>Mês atual</button>}
      <span className="month-name">{monthLabel(value)}{value > cur ? ' · previsto' : ''}</span>
    </div>
  );
}
