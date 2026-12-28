import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { list, save, remove } from './db.js';
import { brl, dateBR } from './config.js';

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return createPortal(
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (wide ? ' wide' : '')}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Fechar">✕</button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}

export function Field({ f, value, onChange, options }) {
  const common = { value: value ?? '', onChange: (e) => onChange(e.target.value), required: f.required, placeholder: f.placeholder };
  let input;
  if (f.type === 'select') {
    const opts = options || f.options || [];
    input = (
      <select {...common}>
        {!f.required ? <option value="">—</option> : <option value="" disabled>Selecione…</option>}
        {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    );
  } else if (f.type === 'textarea') input = <textarea rows={3} {...common} />;
  else if (f.type === 'money') input = <input type="number" step="0.01" min="0" {...common} />;
  else input = <input type={f.type || 'text'} list={f.suggest ? 'sg-' + f.key : undefined} {...common} />;
  return (
    <label className={'field' + (f.full ? ' full' : '')}>
      <span>{f.label}{f.required && ' *'}</span>
      {input}
      {f.suggest && <datalist id={'sg-' + f.key}>{f.suggest.map((s) => <option key={s} value={s} />)}</datalist>}
    </label>
  );
}

export function Confirm({ text, onYes, onNo }) {
  return (
    <Modal title="Confirmar" onClose={onNo}>
      <p className="muted">{text}</p>
      <div className="modal-actions">
        <button className="btn ghost" onClick={onNo}>Cancelar</button>
        <button className="btn danger" onClick={onYes}>Excluir</button>
      </div>
    </Modal>
  );
}

export function useRows(table, businessId, deps = []) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const reload = () => list(table, businessId ? { business_id: businessId } : {}).then(setRows).catch((e) => setErr(e.message));
  useEffect(() => { reload(); }, [table, businessId, ...deps]);
  return [rows, reload, err];
}

export function formatCell(c, r, lookups) {
  const v = r[c.key];
  if (c.render) return c.render(r, lookups);
  if (c.type === 'money') return brl(v);
  if (c.type === 'date') return dateBR(v);
  if (c.type === 'select') {
    const o = (c.lookup ? lookups[c.lookup] : c.options || []).find(([k]) => k === v);
    return o ? o[1] : v ? '' : '';
  }
  if (c.type === 'url') return v ? <a href={v} target="_blank" rel="noreferrer">Abrir</a> : '';
  return v ?? '';
}

// Tela genérica de cadastro (lista + formulário)
export function Crud({ table, businessId, title, fields, columns, lookups = {}, defaults = {}, toolbar, filterRows, rowActions, onChanged, emptyText, beforeSave, onRowClick, newLabel, item, onSaved, toEdit, beforeRemove, removeText }) {
  const [rows, reload, err] = useRows(table, businessId);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  const [delErr, setDelErr] = useState('');

  const refresh = async () => { await reload(); onChanged && onChanged(); };
  const submit = async (e) => {
    e.preventDefault();
    try {
      let row = { ...edit };
      fields.forEach((f) => { if (f.type === 'money' && row[f.key] !== '' && row[f.key] != null) row[f.key] = Number(row[f.key]); });
      if (beforeSave) row = beforeSave(row);
      const saved = await save(table, { business_id: businessId, ...row });
      setEdit(null);
      if (onSaved) await onSaved(saved);
      refresh();
    } catch (e2) { setMsg(e2.message); }
  };

  let shown = rows || [];
  if (filterRows) shown = filterRows(shown);
  if (q) {
    const s = q.toLowerCase();
    shown = shown.filter((r) => Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(s)));
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{title}</h2>
        <div className="row-gap">
          {toolbar}
          <input className="search" placeholder="Buscar" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn" onClick={() => { setMsg(''); setEdit({ ...defaults }); }}>{newLabel || '+ Novo'}</button>
        </div>
      </div>
      {(err || delErr) && <p className="error">{err || delErr}</p>}
      {!rows ? <p className="muted pad">Carregando…</p> : shown.length === 0 ? (
        <p className="muted pad">{emptyText || 'Nenhum registro ainda.'}</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr>{columns.map((c) => <th key={c.key} className={c.type === 'money' ? 'num' : ''}>{c.label}</th>)}<th /></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className={onRowClick ? 'clickable' : ''} onClick={onRowClick ? (e) => !e.target.closest('button,a') && onRowClick(r) : undefined}>
                  {columns.map((c) => <td key={c.key} className={c.type === 'money' ? 'num' : ''}>{formatCell(c, r, lookups)}</td>)}
                  <td className="actions">
                    {rowActions && rowActions(r, refresh)}
                    <button className="link" onClick={() => { setMsg(''); setEdit(toEdit ? toEdit(r) : { ...r }); }}>Editar</button>
                    <button className="link red" onClick={() => setDel(r)}>Excluir</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {edit && (
        <Modal title={(edit.id ? 'Editar ' : 'Novo ') + (item || 'registro')} onClose={() => setEdit(null)}>
          <form onSubmit={submit} className="form-grid">
            {fields.filter((f) => !f.show || f.show(edit)).map((f) => (
              <Field key={f.key} f={f} value={edit[f.key]} options={f.lookup ? lookups[f.lookup] : undefined}
                onChange={(v) => setEdit((s) => ({ ...s, [f.key]: v, ...(f.onSet ? f.onSet(v, s) : {}) }))} />
            ))}
            {msg && <p className="error full">{msg}</p>}
            <div className="modal-actions full">
              <button type="button" className="btn ghost" onClick={() => setEdit(null)}>Cancelar</button>
              <button className="btn">Salvar</button>
            </div>
          </form>
        </Modal>
      )}
      {del && <Confirm text={`Excluir "${del.title || del.name || del.description}"? ${removeText ? removeText + ' ' : ''}Essa ação não pode ser desfeita.`} onNo={() => setDel(null)}
        onYes={async () => { try { if (beforeRemove) await beforeRemove(del); await remove(table, del.id); } catch (e) { setDelErr(e.message); } setDel(null); refresh(); }} />}
    </section>
  );
}
