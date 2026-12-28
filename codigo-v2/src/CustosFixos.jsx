import { useEffect, useState } from 'react';
import { Crud } from './ui.jsx';
import { Kpi } from './parts.jsx';
import { Donut } from './charts.jsx';
import { list, save } from './db.js';
import { applyCost, dropCost, perMonth } from './custos.js';
import { brl, brlShort, dateBR, today, COLORS, COST_CATEGORIES, PERSONAL_CATEGORIES, GERAL, bizOf } from './config.js';

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'].map((l, i) => [String(i + 1), l]);
const ST = { ativo: ['Ativo', 'ok'], pausado: ['Pausado', 'warn'], encerrado: ['Encerrado', ''] };
const sum = (rows) => rows.reduce((s, c) => s + perMonth(c), 0);

function group(rows, keyOf, colorOf) {
  const g = {};
  for (const c of rows) { const k = keyOf(c); (g[k] ||= { label: k, value: 0, color: colorOf?.(c) }).value += perMonth(c); }
  const all = Object.values(g).sort((a, b) => b.value - a.value);
  const top = all.length > 7 ? [...all.slice(0, 6), { label: 'Demais', value: all.slice(6).reduce((s, x) => s + x.value, 0) }] : all;
  return top.map((x, i) => ({ ...x, color: x.color || COLORS[i % COLORS.length] }));
}

// Cadastro único de custos fixos. scope: 'negocio' (Financeiro) ou 'pessoal' (menu Pessoal)
export default function CustosFixos({ scope, businesses = [] }) {
  const pessoal = scope === 'pessoal';
  const [all, setAll] = useState(null);
  const [f, setF] = useState({ biz: '', status: '' });
  const [err, setErr] = useState('');
  const load = () => list('fixed_costs', { scope }).then(setAll).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [scope]);

  const apply = async (row) => { try { setErr(''); await applyCost(row); } catch (e) { setErr(`O custo foi salvo, mas as contas do mês não foram atualizadas: ${e.message}`); } };
  const setStatus = async (r, status, refresh) => {
    try { const s = await save('fixed_costs', { id: r.id, status, end_date: status === 'encerrado' ? today() : r.status === 'encerrado' ? null : r.end_date }); await apply(s); refresh(); } catch (e) { setErr(e.message); }
  };
  const ativos = (all || []).filter((c) => c.status === 'ativo' && (!c.end_date || c.end_date >= today()));
  const total = sum(ativos);
  const byCat = group(ativos, (c) => c.category || 'Sem categoria');
  const byBiz = pessoal ? [] : group(ativos, (c) => bizOf(businesses, c.business_id)?.name || GERAL.name, (c) => bizOf(businesses, c.business_id)?.color);

  const fields = [
    { key: 'name', label: 'Nome', required: true, full: true, placeholder: pessoal ? 'Ex.: Aluguel de casa, escola, internet' : 'Ex.: Aluguel do escritório, UTMify, Claude' },
    !pessoal && { key: 'business_id', label: 'Negócio', type: 'select', required: true, options: [['geral', GERAL.name], ...businesses.map((b) => [b.id, b.name])] },
    { key: 'category', label: 'Categoria', type: 'select', required: true, options: (pessoal ? PERSONAL_CATEGORIES : COST_CATEGORIES).map((c) => [c, c]) },
    { key: 'amount', label: 'Valor (R$)', type: 'money', required: true },
    { key: 'frequency', label: 'Cobrança', type: 'select', required: true, options: [['mensal', 'Todo mês'], ['anual', 'Uma vez por ano']] },
    { key: 'due_month', label: 'Mês do vencimento', type: 'select', required: true, options: MONTHS, show: (r) => r.frequency === 'anual' },
    { key: 'due_day', label: 'Dia do vencimento', type: 'select', required: true, options: Array.from({ length: 31 }, (_, i) => [String(i + 1), String(i + 1)]) },
    { key: 'start_date', label: 'Contar a partir de', type: 'date', required: true },
    { key: 'end_date', label: 'Termina em (opcional)', type: 'date' },
    { key: 'notes', label: 'Observação', type: 'textarea', full: true },
  ].filter(Boolean);

  const columns = [
    { key: 'name', label: 'Custo', render: (r) => <><b>{r.name}</b><br /><span className="muted small">{r.category}</span>{r.notes && <small className="obs">{r.notes}</small>}</> },
    !pessoal && { key: 'business_id', label: 'Negócio', render: (r) => { const b = bizOf(businesses, r.business_id); return <span className="biz-chip"><i className="dot" style={{ background: b?.color }} />{b?.name}</span>; } },
    { key: 'due_day', label: 'Vencimento', render: (r) => r.frequency === 'anual' ? `${String(r.due_day).padStart(2, '0')}/${String(r.due_month).padStart(2, '0')}, por ano` : `Todo dia ${r.due_day}` },
    { key: 'status', label: 'Status', render: (r) => <><span className={'pill ' + ST[r.status][1]}>{ST[r.status][0]}</span>{r.end_date && <><br /><span className="muted small">até {dateBR(r.end_date)}</span></>}</> },
    { key: 'amount', label: 'Valor', type: 'money', render: (r) => <><b>{brl(r.amount)}</b>{r.frequency === 'anual' && <><br /><span className="muted small">{brl(perMonth(r))} por mês</span></>}</> },
  ].filter(Boolean);

  return (
    <>
      {err && <p className="error">{err}</p>}
      <div className="kpis small">
        <Kpi label="Total por mês" value={brl(total)} sub="Anuais divididos por 12" tone="cost" />
        <Kpi label="Total por ano" value={brl(total * 12)} sub="Mantendo os custos de hoje" />
        <Kpi label="Custos ativos" value={ativos.length} sub={byCat[0] ? `Maior categoria: ${byCat[0].label}` : 'Nenhum cadastrado'} />
      </div>
      {ativos.length > 0 && <div className={'cc-grid ' + (pessoal ? 'one' : 'eq')}>
        <section className="panel"><div className="panel-head"><h2>Por categoria</h2><span className="muted small">por mês</span></div><div className="mx pb"><Donut parts={byCat} center={brlShort(total)} sub="por mês" /></div></section>
        {!pessoal && <section className="panel"><div className="panel-head"><h2>Por negócio</h2><span className="muted small">por mês</span></div><div className="mx pb"><Donut parts={byBiz} center={brlShort(total)} sub="por mês" /></div></section>}
      </div>}
      <Crud table="fixed_costs" item={pessoal ? 'gasto fixo' : 'custo fixo'} title={pessoal ? 'Gastos fixos' : 'Custos fixos'} newLabel={pessoal ? '+ Novo gasto fixo' : '+ Novo custo fixo'}
        fields={fields} columns={columns} onChanged={load} onSaved={apply} beforeRemove={dropCost}
        emptyText={pessoal ? 'Nenhum gasto fixo ainda. Cadastre moradia, escola, saúde e assinaturas.' : 'Nenhum custo fixo ainda. Cadastre aluguel, ferramentas e equipe.'}
        removeText="As contas em aberto que ainda não venceram também saem. O que já foi pago continua no histórico."
        defaults={{ scope, category: '', frequency: 'mensal', due_day: '10', start_date: today(), ...(pessoal ? {} : { business_id: f.biz }) }}
        toEdit={(r) => ({ ...r, due_day: String(r.due_day), due_month: r.due_month ? String(r.due_month) : '', ...(pessoal ? {} : { business_id: r.business_id || 'geral' }) })}
        beforeSave={(r) => {
          if (r.end_date && r.end_date < r.start_date) throw new Error('A data de término precisa ser depois do início.');
          return { ...r, scope, due_day: Number(r.due_day), due_month: r.frequency === 'anual' ? Number(r.due_month) : null, ...(pessoal ? {} : { business_id: r.business_id === 'geral' ? null : r.business_id }) };
        }}
        filterRows={(rows) => rows.filter((r) => r.scope === scope && (f.status ? r.status === f.status : r.status !== 'encerrado') && (!f.biz || (r.business_id || 'geral') === f.biz)).sort((a, b) => perMonth(b) - perMonth(a))}
        rowActions={(r, refresh) => <>
          {r.status === 'ativo' ? <button className="link" onClick={() => setStatus(r, 'pausado', refresh)}>Pausar</button> : <button className="link green" onClick={() => setStatus(r, 'ativo', refresh)}>Reativar</button>}
          {r.status !== 'encerrado' && <button className="link" onClick={() => setStatus(r, 'encerrado', refresh)}>Encerrar</button>}
        </>}
        toolbar={<>
          {!pessoal && <select value={f.biz} onChange={(e) => setF({ ...f, biz: e.target.value })} aria-label="Negócio"><option value="">Todos os negócios</option><option value="geral">{GERAL.name}</option>{businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>}
          <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} aria-label="Status"><option value="">Ativos e pausados</option><option value="ativo">Ativos</option><option value="pausado">Pausados</option><option value="encerrado">Encerrados</option></select>
        </>} />
      <p className="muted small">{pessoal ? 'Cada gasto entra sozinho nas contas do mês atual e do próximo.' : 'Cada custo entra sozinho em Contas a pagar (mês atual e próximo), na Projeção e, depois de pago, na DRE.'} Mudou o valor aqui, as contas em aberto acompanham.</p>
    </>
  );
}
