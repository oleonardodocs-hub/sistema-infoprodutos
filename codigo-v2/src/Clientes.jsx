import { useEffect, useState } from 'react';
import { Crud, useRows, Modal, Confirm } from './ui.jsx';
import { save, remove, list } from './db.js';
import { Progress, Tasks, Ledger, usePayDialog, timing } from './parts.jsx';
import { brl, dateBR, today, COUNTRY_OPTS, countryLabel, ISO2 } from './config.js';
import * as cofre from './vault.js';
import { syncRecurring } from './sync.js';

export function endFrom(start, months) {
  if (!start || !months) return undefined;
  const d = new Date(start + 'T00:00:00Z');
  d.setUTCMonth(d.getUTCMonth() + Number(months));
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
export const daysTo = (d) => Math.round((new Date(d + 'T00:00:00Z') - new Date(today() + 'T00:00:00Z')) / 864e5);
const REC = [['mensal', 'Mensal'], ['anual', 'Anual'], ['unico', 'Único']];

export function contractFields() {
  return [
    { key: 'title', label: 'Serviço contratado', required: true }, { key: 'client_id', label: 'Cliente', type: 'select', lookup: 'clients' },
    { key: 'value', label: 'Valor (R$)', type: 'money', required: true },
    { key: 'recurrence', label: 'Cobrança', type: 'select', required: true, options: REC },
    { key: 'months', label: 'Duração (meses)', type: 'number', onSet: (v, s) => ({ end_date: endFrom(s.start_date, v) }) },
    { key: 'due_day', label: 'Dia do vencimento', type: 'number' },
    { key: 'start_date', label: 'Início', type: 'date', onSet: (v, s) => ({ end_date: endFrom(v, s.months) || s.end_date }) },
    { key: 'end_date', label: 'Término / renovação', type: 'date' },
    { key: 'status', label: 'Status', type: 'select', required: true, options: [['ativo', 'Ativo'], ['pausado', 'Pausado'], ['encerrado', 'Encerrado']] },
    { key: 'doc_url', label: 'Contrato assinado (link do Drive)', type: 'url', full: true },
    { key: 'notes', label: 'Observações', type: 'textarea', full: true },
  ];
}

export function Contratos({ business, lookups, reload, clientId }) {
  const settings = business.settings || {};
  return (
    <div>
      {!clientId && settings.contract_template && <p className="note">Modelo de contrato: <a href={settings.contract_template} target="_blank" rel="noreferrer">abrir modelo</a></p>}
      <Crud table="contracts" item="contrato" title="Contratos" businessId={business.id} fields={contractFields()} lookups={lookups} onChanged={async () => { try { await syncRecurring(); } catch {} reload(); }}
        defaults={{ recurrence: 'mensal', status: 'ativo', due_day: 10, start_date: today(), months: 12, end_date: endFrom(today(), 12), client_id: clientId || '' }}
        filterRows={clientId ? (rows) => rows.filter((r) => r.client_id === clientId) : undefined}
        columns={[
          { key: 'title', label: 'Contrato', render: (r, l) => <><b>{r.title}</b>{!clientId && <><br /><span className="muted small">{(l.clients.find(([id]) => id === r.client_id) || [])[1]}</span></>}</> },
          { key: 'recurrence', label: 'Cobrança', type: 'select', options: REC },
          { key: 'months', label: 'Duração', render: (r) => (r.months ? `${r.months} meses` : '') },
          { key: 'end_date', label: 'Término', render: (r) => { if (!r.end_date) return ''; const d = daysTo(r.end_date); return <span className={d < 0 ? 'neg' : d <= 45 ? 'warn-t' : ''}>{dateBR(r.end_date)}{d >= 0 && d <= 45 ? ` (${d}d)` : d < 0 ? ' (vencido)' : ''}</span>; } },
          { key: 'status', label: 'Status', render: (r) => <span className={'pill ' + (r.status === 'ativo' ? 'ok' : r.status === 'pausado' ? 'warn' : '')}>{{ ativo: 'Ativo', pausado: 'Pausado', encerrado: 'Encerrado' }[r.status]}</span> },
          { key: 'doc_url', label: 'Documento', type: 'url' },
          { key: 'value', label: 'Valor', type: 'money' },
        ]} />
    </div>
  );
}

/* ---------------- Formulário completo do cliente ---------------- */
const ADDR = [['cep', 'CEP'], ['rua', 'Rua / avenida', 'full'], ['numero', 'Número'], ['complemento', 'Complemento / apto (suite)'], ['bairro', 'Bairro'], ['cidade', 'Cidade'], ['uf', 'Estado']];

export function ClientForm({ business, initial, onClose, onSaved }) {
  const isNew = !initial?.id;
  const [c, setC] = useState(initial?.id ? { ...initial } : { status: 'ativo', country: 'Brazil', started_at: today(), address: {}, ...(initial || {}) });
  const [withContract, setWithContract] = useState(isNew);
  const [k, setK] = useState({ title: '', value: '', recurrence: 'mensal', months: 12, due_day: 10, start_date: today() });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (f, v) => setC((s) => ({ ...s, [f]: v }));
  const setA = (f, v) => setC((s) => ({ ...s, address: { ...(s.address || {}), [f]: v } }));
  const [cepMsg, setCepMsg] = useState('');
  const isBR = (c.country || 'Brazil') === 'Brazil';
  const onCep = async (v) => {
    if (!isBR) { setA('cep', v); setCepMsg(''); return; }
    const d = v.replace(/\D/g, '').slice(0, 8);
    setA('cep', d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d);
    if (d.length !== 8) { setCepMsg(''); return; }
    setCepMsg('Buscando endereço…');
    try {
      const r = await fetch(`https://viacep.com.br/ws/${d}/json/`);
      const j = await r.json();
      if (j.erro) { setCepMsg('CEP não encontrado. Preencha manualmente.'); return; }
      setC((s) => ({ ...s, address: { ...(s.address || {}), cep: `${d.slice(0, 5)}-${d.slice(5)}`, rua: j.logradouro || s.address?.rua || '', bairro: j.bairro || s.address?.bairro || '', cidade: j.localidade || '', uf: j.uf || '' } }));
      setCepMsg('Endereço preenchido. Falta só o número.');
    } catch { setCepMsg('Não foi possível buscar o CEP agora. Preencha manualmente.'); }
  };
  // Fora do Brasil: busca cidade e estado pelo código postal (Zippopotam, serviço público)
  const lookupZip = async () => {
    const zip = (c.address?.cep || '').trim();
    const iso = ISO2[c.country];
    if (isBR || !zip) return;
    if (!iso) { setCepMsg('Busca automática não disponível para este país. Preencha manualmente.'); return; }
    setCepMsg('Buscando cidade e estado…');
    try {
      const r = await fetch(`https://api.zippopotam.us/${iso.toLowerCase()}/${encodeURIComponent(iso === 'US' ? zip.slice(0, 5) : zip)}`);
      if (!r.ok) { setCepMsg('Código postal não encontrado. Preencha manualmente.'); return; }
      const j = await r.json();
      const pl = j.places?.[0] || {};
      setC((s) => ({ ...s, address: { ...(s.address || {}), cidade: pl['place name'] || s.address?.cidade || '', uf: pl['state abbreviation'] || pl.state || s.address?.uf || '' } }));
      setCepMsg('Cidade e estado preenchidos. Complete rua e número.');
    } catch { setCepMsg('Não foi possível buscar agora. Preencha manualmente.'); }
  };
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const row = { ...c, business_id: business.id };
      if (isNew) row.onboarding = (business.settings?.onboarding || []).map((t) => ({ t, done: false }));
      const saved = await save('clients', row);
      if (isNew && withContract && k.title && k.value) {
        await save('contracts', { business_id: business.id, client_id: saved.id, title: k.title, value: Number(k.value), recurrence: k.recurrence, months: Number(k.months) || null, due_day: Number(k.due_day) || null, start_date: k.start_date, end_date: endFrom(k.start_date, k.months) || null, status: 'ativo' });
      }
      try { await syncRecurring(); } catch {}
      onSaved(saved);
    } catch (e2) { setErr(e2.message); setBusy(false); }
  };
  const inp = (label, f, props = {}) => <label className={'field' + (props.full ? ' full' : '')}><span>{label}{props.required && ' *'}</span><input type={props.type || 'text'} required={props.required} value={c[f] ?? ''} onChange={(e) => set(f, e.target.value)} /></label>;
  return (
    <Modal title={isNew ? 'Novo cliente' : 'Editar cliente'} onClose={onClose} wide>
      <form onSubmit={submit} className="form-grid">
        <h4 className="form-sec full">Dados do cliente</h4>
        {inp('Nome / empresa', 'name', { required: true })}
        {inp('Responsável', 'contact')}
        {inp('Telefone / WhatsApp', 'phone')}
        {inp('E-mail', 'email', { type: 'email' })}
        {inp('CPF / CNPJ', 'document')}
        <label className="field"><span>País *</span><select value={c.country} onChange={(e) => { set('country', e.target.value); setCepMsg(''); }}>{COUNTRY_OPTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        {inp('Cliente desde', 'started_at', { type: 'date' })}
        <label className="field"><span>Status</span><select value={c.status} onChange={(e) => set('status', e.target.value)}><option value="ativo">Ativo</option><option value="inativo">Inativo</option></select></label>

        <h4 className="form-sec full">Endereço</h4>
        <label className="field"><span>{isBR ? 'CEP' : 'ZIP / código postal'}</span>
          <div className="zip-row">
            <input inputMode={isBR ? 'numeric' : 'text'} placeholder={isBR ? '00000-000' : c.country === 'United States' ? 'Ex.: 33131' : 'Código postal'} value={c.address?.cep ?? ''}
              onChange={(e) => onCep(e.target.value)} onBlur={lookupZip} onKeyDown={(e) => { if (e.key === 'Enter' && !isBR) { e.preventDefault(); lookupZip(); } }} />
            {!isBR && <button type="button" className="btn ghost" onClick={lookupZip}>Buscar</button>}
          </div>
        </label>
        <p className={'muted small cep-msg' + (/preenchid/.test(cepMsg) ? ' pos' : '')}>{cepMsg || (isBR ? 'Digite o CEP para preencher o endereço automaticamente.' : `Digite o código postal de ${countryLabel(c.country)} para buscar cidade e estado.`)}</p>
        {ADDR.filter(([f]) => f !== 'cep').map(([f, l, full]) => <label key={f} className={'field' + (full ? ' full' : '')}><span>{l}</span><input value={c.address?.[f] ?? ''} onChange={(e) => setA(f, e.target.value)} /></label>)}

        {isNew && (
          <>
            <label className="check full"><input type="checkbox" checked={withContract} onChange={(e) => setWithContract(e.target.checked)} /><div><b>Cadastrar o contrato junto</b><span>Valor, recorrência e duração. Dá para adicionar outros depois na ficha do cliente.</span></div></label>
            {withContract && (
              <>
                <label className="field"><span>Serviço contratado</span><input value={k.title} onChange={(e) => setK({ ...k, title: e.target.value })} placeholder="Ex.: Gestão de tráfego" required={withContract} /></label>
                <label className="field"><span>Valor (R$)</span><input type="number" step="0.01" min="0" value={k.value} onChange={(e) => setK({ ...k, value: e.target.value })} required={withContract} /></label>
                <label className="field"><span>Cobrança</span><select value={k.recurrence} onChange={(e) => setK({ ...k, recurrence: e.target.value })}>{REC.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
                <label className="field"><span>Duração (meses)</span><input type="number" min="1" value={k.months} onChange={(e) => setK({ ...k, months: e.target.value })} /></label>
                <label className="field"><span>Dia do vencimento</span><input type="number" min="1" max="31" value={k.due_day} onChange={(e) => setK({ ...k, due_day: e.target.value })} /></label>
                <label className="field"><span>Início</span><input type="date" value={k.start_date} onChange={(e) => setK({ ...k, start_date: e.target.value })} /></label>
                {k.start_date && k.months && <p className="muted small full">Término previsto: {dateBR(endFrom(k.start_date, k.months))}</p>}
              </>
            )}
          </>
        )}
        <label className="field full"><span>Observações</span><textarea rows={2} value={c.notes ?? ''} onChange={(e) => set('notes', e.target.value)} /></label>
        {err && <p className="error full">{err}</p>}
        <div className="modal-actions full">
          <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn" disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------------- Lista de clientes ---------------- */
export function ClientsList({ business, clients, contracts, reload, go, base }) {
  const [form, setForm] = useState(null);
  const [q, setQ] = useState('');
  const [st, setSt] = useState('ativo');
  const month = today().slice(0, 7);
  const pay = usePayments(business.id, contracts, month);
  const mrr = (id) => (contracts || []).filter((c) => c.client_id === id && c.status === 'ativo' && c.recurrence === 'mensal').reduce((s, c) => s + Number(c.value), 0);
  const rows = (clients || []).filter((c) => (!st || c.status === st) && (!q || JSON.stringify(c).toLowerCase().includes(q.toLowerCase())));
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Clientes</h2>
        <div className="row-gap">
          <select value={st} onChange={(e) => setSt(e.target.value)} aria-label="Status"><option value="ativo">Ativos</option><option value="inativo">Inativos</option><option value="">Todos</option></select>
          <input className="search" placeholder="Buscar" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn" onClick={() => setForm({})}>+ Cliente</button>
        </div>
      </div>
      {!clients ? <p className="muted pad">Carregando…</p> : rows.length === 0 ? <p className="muted pad">Nenhum cliente.</p> : (
        <div className="table-wrap"><table>
          <thead><tr><th>Cliente</th><th>Cidade / país</th><th>Desde</th><th>Onboarding</th><th className="num">Mensal</th><th>Pagamento do mês</th></tr></thead>
          <tbody>{rows.map((r) => {
            const o = r.onboarding || []; const d = o.filter((x) => x.done).length;
            return (
              <tr key={r.id} className="clickable" onClick={() => go(`${base}/clientes/${r.id}`)}>
                <td><b>{r.name}</b><br /><span className="muted small">{r.contact}</span></td>
                <td>{[r.address?.cidade, countryLabel(r.country)].filter(Boolean).join(' · ')}</td>
                <td>{dateBR(r.started_at)}</td>
                <td>{o.length ? <span className={'pill ' + (d === o.length ? 'ok' : 'warn')}>{d}/{o.length}</span> : <span className="muted">—</span>}</td>
                <td className="num">{brl(mrr(r.id))}</td>
                <td><PayChecks pay={pay} client={r} /></td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
      {form && <ClientForm business={business} initial={form} onClose={() => setForm(null)} onSaved={(s) => { setForm(null); reload(); go(`${base}/clientes/${s.id}`); }} />}
      {pay.dlg}
    </section>
  );
}

/* ---------------- Ficha do cliente ---------------- */
const LINKS = [['site', 'Site'], ['instagram', 'Instagram'], ['facebook', 'Facebook'], ['linkedin', 'LinkedIn'], ['tiktok', 'TikTok'], ['youtube', 'YouTube'], ['google', 'Perfil no Google'], ['drive', 'Pasta no Drive']];

export function ClientPage({ business, client, contracts, lookups, reload, go, base, showOnboarding }) {
  const [c, setC] = useState(client);
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);
  const [newItem, setNewItem] = useState('');
  const [links, setLinks] = useState(null);
  useEffect(() => setC(client), [client]);
  const onb = c.onboarding || [];
  const setOnb = async (next) => { setC({ ...c, onboarding: next }); await save('clients', { id: c.id, onboarding: next }); reload(); };
  const done = onb.filter((x) => x.done).length;
  const mrr = (contracts || []).filter((k) => k.client_id === c.id && k.status === 'ativo' && k.recurrence === 'mensal').reduce((s, k) => s + Number(k.value), 0);
  const template = business.settings?.onboarding || [];
  const pay = usePayments(business.id, contracts, today().slice(0, 7));
  const a = c.address || {};
  const addr = [[a.rua, a.numero].filter(Boolean).join(', '), a.complemento, a.bairro, [a.cidade, a.uf].filter(Boolean).join(' / '), a.cep].filter(Boolean).join(' · ');
  const href = (v) => (!v ? '' : /^https?:\/\//.test(v) ? v : v.startsWith('@') ? `https://instagram.com/${v.slice(1)}` : `https://${v}`);

  return (
    <>
      <button className="link back" onClick={() => go(`${base}/clientes`)}>← Clientes</button>
      <div className="client-head panel">
        <div>
          <h2 className="big">{c.name}</h2>
          <p className="muted">{[c.contact, c.phone, c.email, c.document].filter(Boolean).join(' · ')}</p>
          {addr && <p className="muted small">{addr} · {countryLabel(c.country)}</p>}
        </div>
        <div className="client-stats">
          <div><span>Cliente desde</span><b>{dateBR(c.started_at) || '—'}</b></div>
          <div><span>Mensal</span><b>{brl(mrr)}</b></div>
          <div><span>Status</span><b className={c.status === 'ativo' ? 'pos' : ''}>{c.status === 'ativo' ? 'Ativo' : 'Inativo'}</b></div>
          {pay.items(c.id).length > 0 && <div><span>Pagamento do mês</span><PayChecks pay={pay} client={c} /></div>}
          <div className="row-gap"><button className="btn ghost" onClick={() => setEdit(true)}>Editar</button><button className="btn danger" onClick={() => setDel(true)}>Excluir</button></div>
        </div>
      </div>

      <Contratos business={business} lookups={lookups} reload={reload} clientId={c.id} />

      <div className="cc-grid eq">
        <section className="panel">
          <div className="panel-head"><h2>Site e redes sociais</h2>{!links ? <button className="link" onClick={() => setLinks({ ...(c.links || {}) })}>Editar</button> : (
            <div className="row-gap"><button className="link" onClick={() => setLinks(null)}>Cancelar</button><button className="btn" onClick={async () => { await save('clients', { id: c.id, links }); setC({ ...c, links }); setLinks(null); reload(); }}>Salvar</button></div>)}</div>
          {links ? (
            <div className="form-grid mx pb">{LINKS.map(([f, l]) => <label key={f} className="field"><span>{l}</span><input value={links[f] || ''} onChange={(e) => setLinks({ ...links, [f]: e.target.value })} placeholder={f === 'instagram' ? '@perfil ou link' : 'link'} /></label>)}</div>
          ) : (
            <ul className="ops">
              {LINKS.filter(([f]) => c.links?.[f]).map(([f, l]) => <li key={f}><span>{l}</span><a href={href(c.links[f])} target="_blank" rel="noreferrer">{c.links[f].replace(/^https?:\/\/(www\.)?/, '').slice(0, 40)}</a></li>)}
              {!LINKS.some(([f]) => c.links?.[f]) && <li className="muted">Nenhum link cadastrado. Clique em Editar.</li>}
            </ul>
          )}
        </section>
        <Acessos business={business} client={c} />
      </div>

      {showOnboarding && (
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
      )}
      <Tasks businessId={business.id} clientId={c.id} title="Tarefas do cliente" />
      <Ledger businessId={business.id} clientId={c.id} preset={{ month: '' }} title="Financeiro do cliente" hideKpis />

      {pay.dlg}
      {edit && <ClientForm business={business} initial={c} onClose={() => setEdit(false)} onSaved={(s) => { setEdit(false); setC(s); reload(); }} />}
      {del && <Confirm text={`Excluir o cliente "${c.name}"? Contratos e lançamentos ficam sem cliente vinculado; acessos e tarefas dele são apagados.`} onNo={() => setDel(false)}
        onYes={async () => { await remove('clients', c.id); reload(); go(`${base}/clientes`); }} />}
    </>
  );
}

/* ---------------- Cofre de acessos ---------------- */
function Acessos({ business, client }) {
  const [rows, setRows] = useState(null);
  const [meta, setMeta] = useState(undefined);
  const [unlocked, setUnlocked] = useState(cofre.isUnlocked());
  const [pass, setPass] = useState(''); const [pass2, setPass2] = useState('');
  const [err, setErr] = useState('');
  const [edit, setEdit] = useState(null);
  const [shown, setShown] = useState({});
  const load = () => list('client_access', { client_id: client.id }).then(setRows);
  useEffect(() => { load(); cofre.vaultMeta().then(setMeta).catch(() => setMeta(null)); }, [client.id]);

  const doUnlock = async (e) => {
    e.preventDefault(); setErr('');
    try {
      if (!meta) { if (pass.length < 8) throw new Error('Use pelo menos 8 caracteres.'); if (pass !== pass2) throw new Error('As senhas não conferem.'); await cofre.createVault(pass); setMeta(await cofre.vaultMeta()); }
      else await cofre.unlock(pass);
      setPass(''); setPass2(''); setUnlocked(true);
    } catch (e2) { setErr(e2.message); }
  };
  const reveal = async (r) => {
    if (shown[r.id]) return setShown({ ...shown, [r.id]: null });
    setShown({ ...shown, [r.id]: { login: await cofre.open(r.login_enc), secret: await cofre.open(r.secret_enc) } });
  };
  const openEdit = async (r) => setEdit(r ? { ...r, login: await cofre.open(r.login_enc), secret: await cofre.open(r.secret_enc) } : { label: '', url: '', login: '', secret: '', notes: '' });
  const submit = async (e) => {
    e.preventDefault();
    const { login, secret, ...rest } = edit;
    await save('client_access', { ...rest, business_id: business.id, client_id: client.id, login_enc: await cofre.seal(login), secret_enc: await cofre.seal(secret) });
    setEdit(null); setShown({}); load();
  };
  const copy = (t) => { try { navigator.clipboard.writeText(t); } catch {} };

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Acessos <span className="muted small">🔒 criptografados</span></h2>
        {unlocked ? <div className="row-gap"><button className="link" onClick={() => { cofre.lock(); setUnlocked(false); setShown({}); }}>Bloquear</button><button className="btn" onClick={() => openEdit(null)}>+ Acesso</button></div> : null}
      </div>
      {!unlocked ? (
        meta === undefined ? <p className="muted pad">Carregando…</p> : (
          <form className="mx pb vault-lock" onSubmit={doUnlock}>
            <p className="muted small">{meta ? 'Digite a senha mestra para ver e editar os acessos.' : 'Crie a senha mestra do cofre. Ela não fica salva em lugar nenhum e não pode ser recuperada: guarde bem.'}</p>
            <input type="password" autoComplete="off" placeholder="Senha mestra" value={pass} onChange={(e) => setPass(e.target.value)} aria-label="Senha mestra" />
            {!meta && <input type="password" autoComplete="off" placeholder="Repita a senha mestra" value={pass2} onChange={(e) => setPass2(e.target.value)} aria-label="Repita a senha mestra" />}
            {err && <p className="error">{err}</p>}
            <button className="btn">{meta ? 'Desbloquear' : 'Criar cofre'}</button>
            {rows?.length > 0 && <p className="muted small">{rows.length} acesso(s) guardado(s).</p>}
          </form>
        )
      ) : !rows || rows.length === 0 ? <p className="muted pad">Nenhum acesso cadastrado.</p> : (
        <ul className="ops">{rows.map((r) => (
          <li key={r.id} className="access">
            <div>
              <b>{r.label}</b>{r.url && <> · <a href={r.url} target="_blank" rel="noreferrer">abrir</a></>}
              {shown[r.id] ? (
                <div className="secret">
                  <span>Login: <code>{shown[r.id].login || '—'}</code> <button className="link" onClick={() => copy(shown[r.id].login)}>copiar</button></span>
                  <span>Senha: <code>{shown[r.id].secret || '—'}</code> <button className="link" onClick={() => copy(shown[r.id].secret)}>copiar</button></span>
                  {r.notes && <span className="muted small">{r.notes}</span>}
                </div>
              ) : <span className="muted small"> · ••••••</span>}
            </div>
            <div className="row-gap"><button className="link" onClick={() => reveal(r)}>{shown[r.id] ? 'Ocultar' : 'Ver'}</button><button className="link" onClick={() => openEdit(r)}>Editar</button><button className="link red" onClick={async () => { await remove('client_access', r.id); load(); }}>Excluir</button></div>
          </li>
        ))}</ul>
      )}
      {edit && (
        <Modal title={edit.id ? 'Editar acesso' : 'Novo acesso'} onClose={() => setEdit(null)}>
          <form className="form-grid" onSubmit={submit}>
            <label className="field"><span>Plataforma *</span><input required list="plataformas" value={edit.label} onChange={(e) => setEdit({ ...edit, label: e.target.value })} placeholder="Ex.: Instagram" />
              <datalist id="plataformas">{['Instagram', 'Facebook / Meta Business', 'Google Ads', 'Google Analytics', 'Perfil no Google', 'E-mail', 'Site / WordPress', 'Hospedagem', 'Domínio', 'GoHighLevel', 'TikTok', 'LinkedIn', 'YouTube'].map((x) => <option key={x} value={x} />)}</datalist></label>
            <label className="field"><span>Link de acesso</span><input type="url" value={edit.url || ''} onChange={(e) => setEdit({ ...edit, url: e.target.value })} /></label>
            <label className="field"><span>Login / e-mail</span><input autoComplete="off" value={edit.login} onChange={(e) => setEdit({ ...edit, login: e.target.value })} /></label>
            <label className="field"><span>Senha</span><input type="password" autoComplete="new-password" value={edit.secret} onChange={(e) => setEdit({ ...edit, secret: e.target.value })} /></label>
            <label className="field full"><span>Observações (não criptografado)</span><input value={edit.notes || ''} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} placeholder="Ex.: 2FA no celular do cliente" /></label>
            <div className="modal-actions full"><button type="button" className="btn ghost" onClick={() => setEdit(null)}>Cancelar</button><button className="btn">Salvar</button></div>
          </form>
        </Modal>
      )}
    </section>
  );
}

/* ---------------- Check de pagamento do mês ---------------- */
const dueOf = (month, day) => { const [y, m] = month.split('-').map(Number); const last = new Date(Date.UTC(y, m, 0)).getUTCDate(); return `${month}-${String(Math.min(day || 10, last)).padStart(2, '0')}`; };

export function usePayments(businessId, contracts, month) {
  const [txs, setTxs] = useState(null);
  const reload = () => list('transactions', { business_id: businessId }).then(setTxs);
  useEffect(() => { reload(); }, [businessId]);
  const monthly = (clientId) => (contracts || []).filter((c) => c.client_id === clientId && c.status === 'ativo' && c.recurrence === 'mensal');
  const charge = (c) => (txs || []).find((t) => t.type === 'receita' && t.contract_id === c.id && t.due_date.startsWith(month));
  // Um item por contrato mensal ativo do cliente
  const items = (clientId) => monthly(clientId).map((c) => {
    const t = charge(c);
    return { contract: c, status: t?.status === 'pago' ? 'pago' : 'aberto', value: Number(c.value), due: t?.due_date || dueOf(month, c.due_day), paidAt: t?.paid_at, notes: t?.notes };
  });
  const [dlg, ask] = usePayDialog();
  const toggle = async (client, c, pay) => {
    const t = charge(c);
    if (pay) {
      const due = t?.due_date || dueOf(month, c.due_day);
      const r = await ask({ type: 'receita', title: `${client.name} · ${c.title.trim()}`, amount: c.value, due, notes: t?.notes });
      if (!r) return;
      if (t) await save('transactions', { id: t.id, status: 'pago', paid_at: r.paid_at, notes: r.notes || null });
      else await save('transactions', { business_id: businessId, type: 'receita', category: 'Mensalidade', description: `Mensalidade · ${client.name} · ${c.title.trim()}`, amount: c.value, due_date: due, status: 'pago', paid_at: r.paid_at, notes: r.notes || null, recurrence: 'unica', client_id: client.id, contract_id: c.id });
    } else if (t) await save('transactions', { id: t.id, status: 'previsto', paid_at: null });
    await reload();
  };
  return { items, toggle, ready: !!txs, dlg };
}

export function PayCheck({ st, onToggle, compact }) {
  const [busy, setBusy] = useState(false);
  if (!st) return <span className="muted small">Sem contrato mensal</span>;
  const paid = st.status === 'pago';
  const late = !paid && st.due < today();
  return (
    <button className={'paycheck ' + (paid ? 'on' : late ? 'late' : '')} disabled={busy}
      onClick={async (e) => { e.stopPropagation(); setBusy(true); await onToggle(!paid); setBusy(false); }}
      title={paid ? `${timing(st.paidAt, st.due) ? 'Pagou ' + timing(st.paidAt, st.due) + '. ' : ''}${st.notes ? st.notes + '. ' : ''}Clique para desfazer` : 'Marcar como pago'}>
      <i>{paid ? '✓' : ''}</i>
      <span>{busy ? 'Salvando…' : paid ? `Pago ${dateBR(st.paidAt).slice(0, 5)}` : late ? `Vencido ${dateBR(st.due).slice(0, 5)}` : compact ? 'Pagar' : `Vence ${dateBR(st.due).slice(0, 5)}`}</span>
    </button>
  );
}

export function PayChecks({ pay, client, showValue }) {
  const its = pay.items(client.id);
  if (!its.length) return <span className="muted small">Sem contrato mensal</span>;
  return <div className="paychecks">{its.map((it) => (
    <div key={it.contract.id} className="paycheck-row">
      {(showValue || its.length > 1) && <span className="muted small">{its.length > 1 ? `${it.contract.title.trim()} · ` : ''}{brl(it.value)}</span>}
      <PayCheck st={it} onToggle={(p) => pay.toggle(client, it.contract, p)} />
    </div>
  ))}</div>;
}

export function PaymentsPanel({ business, clients, contracts }) {
  const [month, setMonth] = useState(today().slice(0, 7));
  const pay = usePayments(business.id, contracts, month);
  const rows = (clients || []).filter((c) => c.status === 'ativo').flatMap((c) => pay.items(c.id).map((it) => ({ c, it })))
    .sort((a, b) => (a.it.status === 'pago') - (b.it.status === 'pago') || a.it.due.localeCompare(b.it.due));
  const total = rows.reduce((s, x) => s + x.it.value, 0);
  const got = rows.filter((x) => x.it.status === 'pago').reduce((s, x) => s + x.it.value, 0);
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Pagamentos do mês</h2>
        <div className="row-gap"><span className="muted small">{brl(got)} de {brl(total)}</span><input type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Mês" /></div>
      </div>
      {total > 0 && <div className="mx"><Progress value={got} target={total} color="var(--green)" /></div>}
      {pay.dlg}
      {!pay.ready ? <p className="muted pad">Carregando…</p> : rows.length === 0 ? <p className="muted pad">Nenhum cliente com contrato mensal ativo.</p> : (
        <ul className="ops pay-list">{rows.map(({ c, it }) => (
          <li key={it.contract.id}><span><b>{c.name}</b><br /><small className="muted">{it.contract.title.trim()} · {brl(it.value)}{it.status === 'pago' && timing(it.paidAt, it.due) ? ` · pagou ${timing(it.paidAt, it.due)}` : ''}</small>{it.notes && <small className="obs">{it.notes}</small>}</span><PayCheck st={it} onToggle={(p) => pay.toggle(c, it.contract, p)} /></li>
        ))}</ul>
      )}
    </section>
  );
}
