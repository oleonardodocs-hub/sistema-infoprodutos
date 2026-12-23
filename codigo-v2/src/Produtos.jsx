import { useEffect, useState } from 'react';
import { list, save, remove, getSetting, setSetting } from './db.js';
import { Modal, Confirm } from './ui.jsx';
import { COUNTRY_OPTS, countryLabel, dateBR, ISO2 } from './config.js';
import * as cofre from './vault.js';

const STAGES = [['teste', 'Em teste'], ['tracao', 'Em tração'], ['validado', 'Validado']];
const STAGE_HINT = { teste: 'Começou a rodar', tracao: 'Mostrou que pode dar certo', validado: 'Manter rodando' };
const CURRENCIES = [['EUR', 'Euro (€)'], ['USD', 'Dólar (US$)'], ['BRL', 'Real (R$)']];
const SYMBOL = { EUR: '€', USD: 'US$', BRL: 'R$' };
const LANGS = ['Italiano', 'Espanhol', 'Português (Portugal)', 'Português (Brasil)', 'Inglês', 'Romeno', 'Francês', 'Alemão', 'Polonês'];
const STEPS = [
  ['produto', 'Produto', 'Dados, preço e links'],
  ['bumps', 'Order bumps', 'Ofertas extras no checkout'],
  ['roda', 'Onde roda', 'Perfil, BM e conta'],
  ['pagina', 'Pixel e UTM', 'Pixel, UTM e token'],
];
const URLS = ['hotmart_url', 'drive_url', 'app_url', 'sales_url'];
const EMPTY_BUMP = { name: '', description: '', price: '', hotmart_url: '', drive_url: '' };
const blank = () => ({ name: '', campaign_code: '', active: false, stage: 'teste', country: '', language: '', currency: 'EUR', price: '', description: '', hotmart_url: '', drive_url: '', app_url: '', bumps: [], profile: '', bm: '', ad_account: '', started_at: '', ads_notes: '', domain: '', sales_url: '', pixel_id: '', pixel_name: '', utm_pixel: '', token_enc: null });

const money = (v, cur) => (v === '' || v == null ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: cur }));
const flag = (c) => (ISO2[c] ? String.fromCodePoint(...[...ISO2[c]].map((x) => 127397 + x.charCodeAt(0))) : '🌐');
const fixUrl = (u) => { const s = (u || '').trim(); return !s ? '' : /^https?:\/\//i.test(s) ? s : 'https://' + s.replace(/^[a-z]+:\/*/i, ''); };
const bumpFilled = (b) => Object.values(b).some((v) => v !== '' && v != null);

function progress(p, utmSite, tokenNew) {
  const n = (arr) => [arr.filter((v) => v !== '' && v != null).length, arr.length];
  return {
    produto: n([p.name, p.country, p.language, p.price, p.hotmart_url, p.drive_url, p.app_url, p.sales_url]),
    bumps: [p.bumps.filter(bumpFilled).length, 2],
    roda: n([p.profile, p.bm, p.ad_account, p.started_at]),
    pagina: n([p.pixel_id, p.pixel_name, p.utm_pixel, utmSite, tokenNew || p.token_enc]),
  };
}

export default function Produtos({ business, sub, go }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const load = () => list('products', { business_id: business.id }).then(setRows).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [business.id]);
  const home = () => go('infoproduto/produtos');
  const toggle = async (p, active) => { try { await save('products', { id: p.id, active }); await load(); } catch (e) { setErr('Não foi possível mudar o status: ' + e.message); } };

  if (err) return <p className="error">{err}</p>;
  if (!rows) return <p className="muted">Carregando…</p>;
  const current = sub === 'novo' ? blank() : rows.find((r) => r.id === sub);
  if (current) return <ProductEditor key={sub} initial={current} rows={rows} business={business} onExit={home} onSaved={async () => { await load(); home(); }} />;
  return <ProductList rows={rows} onToggle={toggle} onNew={() => go('infoproduto/produtos/novo')} onOpen={(id) => go(`infoproduto/produtos/${id}`)} />;
}

/* ---------------- Lista ---------------- */
function ProductList({ rows, onNew, onOpen, onToggle }) {
  const [f, setF] = useState('todos');
  const shown = rows.filter((r) => f === 'todos' || r.active === (f === 'ativos')).reverse();
  return (
    <>
      <div className="toolbar-line pd-bar">
        <div className="seg">
          {[['todos', 'Todos'], ['ativos', 'Ativos'], ['inativos', 'Inativos']].map(([k, l]) => <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{l}</button>)}
        </div>
        <a className="link" href="../#produtos" target="_blank" rel="noreferrer">Produtos do sistema atual ↗</a>
        <button className="btn" onClick={onNew}>+ Novo produto</button>
      </div>
      <div className="pd-grid">
        {shown.map((p) => (
          <div key={p.id} className="pd-wrap">
            <button className="pd-open" onClick={() => onOpen(p.id)}><ProductCard p={p} /></button>
            <Switch on={p.active} label={`Ativar ou desativar ${p.name}`} onChange={(v) => onToggle(p, v)} />
          </div>
        ))}
        {f !== 'inativos' && <button className="pd-card pd-new" onClick={onNew}><i>+</i><b>Criar produto</b><span className="muted small">Produto, order bumps, onde roda e rastreamento</span></button>}
        {f === 'inativos' && !shown.length && <p className="muted">Nenhum produto inativo.</p>}
      </div>
    </>
  );
}

function ProductCard({ p }) {
  const bumps = p.bumps.filter(bumpFilled).length;
  return (
    <div className={'pd-card' + (p.active ? ' live-on' : '')}>
      <div className="pd-top">
        <span className="pd-flag">{flag(p.country)}</span>
        <span className="pd-pills">
          {p.active && <span className={'pill ' + ({ tracao: 'warn', validado: 'ok' }[p.stage] || '')}>{STAGES.find(([k]) => k === p.stage)?.[1]}</span>}
          <span className={'pill ' + (p.active ? 'ok' : '')}>{p.active ? '● Ativo' : 'Inativo'}</span>
        </span>
      </div>
      <b className={'pd-name' + (p.name ? '' : ' muted')}>{p.name || 'Nome do produto'}</b>
      <span className="muted small">{[p.campaign_code, p.country && countryLabel(p.country), p.language].filter(Boolean).join(' · ') || 'País e idioma'}</span>
      <div className="pd-nums">
        <div><span>Preço</span><strong>{money(p.price, p.currency)}</strong></div>
        <div><span>Order bumps</span><strong>{bumps || '—'}</strong></div>
        <div><span>Início</span><strong>{p.started_at ? dateBR(p.started_at).slice(0, 5) : '—'}</strong></div>
      </div>
      <span className="pd-foot">{[p.bm, p.ad_account].filter(Boolean).join(' · ') || 'BM e conta ainda não definidas'}</span>
    </div>
  );
}

/* ---------------- Criar / editar ---------------- */
function ProductEditor({ initial, rows, business, onExit, onSaved }) {
  const [p, setP] = useState(() => ({ ...blank(), ...Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, v ?? (k === 'token_enc' ? null : '')])) }));
  const [step, setStep] = useState('produto');
  const [utmSite, setUtmSite] = useState('');
  const [utmOrig, setUtmOrig] = useState('');
  const [token, setToken] = useState('');
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [leave, setLeave] = useState(null);
  const [del, setDel] = useState(false);

  useEffect(() => { getSetting('utm_site').then((v) => { setUtmSite(v || ''); setUtmOrig(v || ''); }).catch((e) => setErr(e.message)); }, []);

  // Avisa antes de sair com alterações não salvas (menu, abas, fechar a página)
  useEffect(() => {
    if (!dirty) return;
    const unload = (e) => { e.preventDefault(); e.returnValue = ''; };
    const click = (e) => {
      const el = e.target.closest?.('.side nav a[href^="#"], .tabs button');
      if (!el || el.dataset.leaving) return;
      e.preventDefault(); e.stopPropagation();
      setLeave(() => () => { el.dataset.leaving = '1'; el.click(); delete el.dataset.leaving; });
    };
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', click, true);
    return () => { window.removeEventListener('beforeunload', unload); document.removeEventListener('click', click, true); };
  }, [dirty]);

  const set = (k) => (v) => { setDirty(true); setErr(''); setP((s) => ({ ...s, [k]: v })); };
  const setBump = (i, k, v) => { setDirty(true); setP((s) => ({ ...s, bumps: s.bumps.map((b, j) => (j === i ? { ...b, [k]: v } : b)) })); };
  const idx = STEPS.findIndex(([k]) => k === step);
  const prog = progress(p, utmSite, token);
  const known = (k) => [...new Set(rows.map((r) => r[k]).filter(Boolean))].sort();
  const back = () => (dirty ? setLeave(() => onExit) : onExit());

  const submit = async (e) => {
    e?.preventDefault();
    if (!p.name.trim()) { setStep('produto'); setErr('Dê um nome ao produto para salvar.'); return; }
    if (p.price !== '' && !(Number(p.price) >= 0)) { setStep('produto'); setErr('Preço inválido.'); return; }
    setBusy(true); setErr('');
    try {
      const row = { ...p, name: p.name.trim(), business_id: business.id };
      URLS.forEach((k) => { row[k] = fixUrl(row[k]); });
      row.price = row.price === '' ? null : Number(row.price);
      row.bumps = p.bumps.filter(bumpFilled).map((b) => ({ ...b, price: b.price === '' || b.price == null ? null : Number(b.price), hotmart_url: fixUrl(b.hotmart_url), drive_url: fixUrl(b.drive_url) }));
      if (token) row.token_enc = await cofre.seal(token.trim());
      if (utmSite.trim() !== utmOrig) await setSetting('utm_site', utmSite.trim());
      await save('products', row);
      setDirty(false);
      await onSaved();
    } catch (e2) { setErr('Não foi possível salvar: ' + e2.message); setBusy(false); }
  };

  const T = (k, label, extra = {}) => <Text label={label} value={p[k]} onChange={set(k)} {...extra} />;
  return (
    <form className="pe" onSubmit={submit} noValidate>
      <button type="button" className="link back" onClick={back}>← Produtos</button>
      <div className="pe-head">
        <h2 className="big">{p.id ? p.name || 'Produto' : 'Novo produto'}</h2>
        <div className="row-gap">
          {dirty && <span className="muted small">Alterações não salvas</span>}
          <Switch on={p.active} onChange={set('active')} />
          {p.id && <button type="button" className="btn danger" onClick={() => setDel(true)}>Excluir</button>}
          <button className="btn" disabled={busy}>{busy ? 'Salvando…' : 'Salvar produto'}</button>
        </div>
      </div>
      {err && <p className="error" role="alert">{err}</p>}

      <div className="pe-steps">
        {STEPS.map(([k, l, d], i) => {
          const [a, b] = prog[k]; const full = a >= b;
          return (
            <button type="button" key={k} className={(k === step ? 'on' : '') + (full ? ' full-ok' : '')} aria-current={k === step ? 'step' : undefined} onClick={() => setStep(k)}>
              <i>{full ? '✓' : i + 1}</i><span><b>{l}</b><small>{d}</small></span>
              <em style={{ width: `${Math.min(100, (a / b) * 100)}%` }} />
            </button>
          );
        })}
      </div>

      <div className="pe-body">
        <section className="panel pe-main">
          {step === 'produto' && <>
            <h3 className="form-sec">Identificação</h3>
            <div className="form-grid">
              {T('name', 'Nome do produto *', { full: true, big: true, autoFocus: !p.id, placeholder: 'Nome como aparece na Hotmart' })}
              <label className="field"><span>País</span><select value={p.country} onChange={(e) => set('country')(e.target.value)}><option value="">Selecione…</option>{COUNTRY_OPTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
              {T('language', 'Idioma', { options: LANGS })}
              {T('campaign_code', 'Código da campanha', { placeholder: 'Ex.: P01', full: true })}
              <div className="field full"><span>Fase</span>
                <div className="pe-stage">{STAGES.map(([k, l]) => <button type="button" key={k} className={'choice s-' + k + (p.stage === k ? ' on' : '')} aria-pressed={p.stage === k} onClick={() => set('stage')(k)}><b>{l}</b><span>{STAGE_HINT[k]}</span></button>)}</div>
              </div>
            </div>
            <h3 className="form-sec">Oferta principal</h3>
            <div className="form-grid">
              <label className="field"><span>Moeda</span><select value={p.currency} onChange={(e) => set('currency')(e.target.value)}>{CURRENCIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
              <Price label="Preço" cur={p.currency} value={p.price} onChange={set('price')} />
              <label className="field full"><span>Descrição</span><textarea rows={2} value={p.description} onChange={(e) => set('description')(e.target.value)} /></label>
            </div>
            <h3 className="form-sec">Links</h3>
            <div className="form-grid one">
              <LinkField label="Página de vendas" value={p.sales_url} onChange={set('sales_url')} />
              <LinkField label="Hotmart (checkout)" value={p.hotmart_url} onChange={set('hotmart_url')} />
              <LinkField label="Google Drive (capa, logo e criativos)" value={p.drive_url} onChange={set('drive_url')} />
              <LinkField label="Aplicativo de entrega ao cliente" value={p.app_url} onChange={set('app_url')} />
            </div>
          </>}

          {step === 'bumps' && <>
            {p.bumps.length === 0 && <p className="muted pe-empty">Nenhum order bump ainda. O padrão é 2 por produto; o terceiro fica para testes.</p>}
            {p.bumps.map((b, i) => (
              <div className="pe-bump" key={i}>
                <div className="pe-bump-head"><b>Order bump {i + 1}{i === 2 && <span className="tag">Teste</span>}</b><button type="button" className="link red" onClick={() => { setDirty(true); setP((s) => ({ ...s, bumps: s.bumps.filter((_, j) => j !== i) })); }}>Remover</button></div>
                <div className="form-grid">
                  <Text label="Nome" value={b.name} onChange={(v) => setBump(i, 'name', v)} />
                  <Price label="Valor" cur={p.currency} value={b.price} onChange={(v) => setBump(i, 'price', v)} />
                  <label className="field full"><span>Descrição</span><textarea rows={2} value={b.description} onChange={(e) => setBump(i, 'description', e.target.value)} /></label>
                  <LinkField label="Link Hotmart" value={b.hotmart_url} onChange={(v) => setBump(i, 'hotmart_url', v)} />
                  <LinkField label="Materiais no Drive" value={b.drive_url} onChange={(v) => setBump(i, 'drive_url', v)} />
                </div>
              </div>
            ))}
            {p.bumps.length < 3 && <button type="button" className="pe-add" onClick={() => { setDirty(true); setP((s) => ({ ...s, bumps: [...s.bumps, { ...EMPTY_BUMP }] })); }}>+ Adicionar order bump {p.bumps.length + 1}</button>}
          </>}

          {step === 'roda' && <>
            <h3 className="form-sec">Conta de anúncios</h3>
            <p className="muted small">Digite um nome novo ou escolha um que você já usou.</p>
            <div className="form-grid">
              {T('profile', 'Perfil que está rodando', { options: known('profile'), full: true })}
              {T('bm', 'BM', { options: known('bm') })}
              {T('ad_account', 'Conta de anúncios', { options: known('ad_account') })}
              {T('started_at', 'Início da campanha', { type: 'date' })}
              <label className="field full"><span>Descrição</span><textarea rows={5} placeholder="Informações sobre o perfil, a BM ou a campanha" value={p.ads_notes} onChange={(e) => set('ads_notes')(e.target.value)} /></label>
            </div>
          </>}

          {step === 'pagina' && <>
            <h3 className="form-sec">Pixel e UTM</h3>
            <div className="form-grid">
              {T('pixel_name', 'Nome do pixel', { copy: true })}
              {T('pixel_id', 'ID do pixel', { inputMode: 'numeric', copy: true })}
              <Code label="UTM do pixel (deste produto)" value={p.utm_pixel} onChange={set('utm_pixel')} />
              <Code label="UTM do site" tag="Fixa para todos os produtos" value={utmSite} onChange={(v) => { setDirty(true); setUtmSite(v); }} />
            </div>
            <h3 className="form-sec">Token da Meta 🔒</h3>
            <TokenField enc={p.token_enc} value={token} onChange={(v) => { setDirty(true); setToken(v); }} onRemove={() => { set('token_enc')(null); setToken(''); }} />
          </>}

          <div className="pe-nav">
            {idx > 0 ? <button type="button" className="btn ghost" onClick={() => setStep(STEPS[idx - 1][0])}>Voltar</button> : <span />}
            {idx < STEPS.length - 1 && <button type="button" className="btn ghost" onClick={() => setStep(STEPS[idx + 1][0])}>Próximo: {STEPS[idx + 1][1]} →</button>}
          </div>
        </section>

        <aside className="pe-side">
          <p className="eyebrow">Prévia do card</p>
          <ProductCard p={p} />
        </aside>
      </div>

      {leave && (
        <Modal title="Sair sem salvar?" onClose={() => setLeave(null)}>
          <p className="muted">As alterações deste produto serão perdidas.</p>
          <div className="modal-actions"><button type="button" className="btn ghost" onClick={() => setLeave(null)}>Continuar editando</button><button type="button" className="btn danger" onClick={() => { const f = leave; setLeave(null); setDirty(false); f(); }}>Sair sem salvar</button></div>
        </Modal>
      )}
      {del && <Confirm text={`Excluir "${p.name}"? Essa ação não pode ser desfeita.`} onNo={() => setDel(false)}
        onYes={async () => { try { await remove('products', p.id); setDirty(false); await onSaved(); } catch (e) { setDel(false); setErr(e.message); } }} />}
    </form>
  );
}

/* ---------------- Campos ---------------- */
function Switch({ on, onChange, label = 'Produto ativo' }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className={'sw-btn' + (on ? ' on' : '')} onClick={() => onChange(!on)}><i /><span>{on ? 'Ativo' : 'Inativo'}</span></button>;
}
function CopyBtn({ value, get }) {
  const [st, setSt] = useState('');
  const copy = async () => {
    try { await navigator.clipboard.writeText(get ? await get() : value); setSt('ok'); } catch { setSt('erro'); }
    setTimeout(() => setSt(''), 1600);
  };
  return <button type="button" className={'mini' + (st === 'ok' ? ' ok' : '')} disabled={!get && !(value || '').trim()} onClick={copy}>{st === 'ok' ? '✓ Copiado' : st === 'erro' ? 'Não copiou' : '⧉ Copiar'}</button>;
}
function Text({ label, value, onChange, options, full, big, copy, ...rest }) {
  const id = options && 'dl-' + label.replace(/\W/g, '');
  const input = <input aria-label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value)} list={id} autoComplete="off" {...rest} />;
  return (
    <div className={'field' + (full ? ' full' : '') + (big ? ' big-in' : '')}><span>{label}</span>
      {copy ? <div className="affix">{input}<CopyBtn value={value} /></div> : input}
      {options && <datalist id={id}>{options.map((o) => <option key={o} value={o} />)}</datalist>}
    </div>
  );
}
function Code({ label, tag, value, onChange }) {
  return (
    <div className="field full">
      <div className="code-head"><span>{label}{tag && <span className="tag">{tag}</span>}</span><CopyBtn value={value} /></div>
      <textarea className="code" aria-label={label} rows={3} spellCheck={false} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
function Price({ label, cur, value, onChange }) {
  return <label className="field"><span>{label}</span><div className="affix"><i>{SYMBOL[cur]}</i><input type="number" min="0" step="0.01" inputMode="decimal" placeholder="0,00" value={value ?? ''} onChange={(e) => onChange(e.target.value)} /></div></label>;
}
function LinkField({ label, value, onChange }) {
  const ok = (value || '').trim();
  return (
    <div className="field"><span>{label}</span>
      <div className="affix"><input aria-label={label} inputMode="url" autoComplete="off" placeholder="https://" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
        {ok ? <a className="mini" href={fixUrl(ok)} target="_blank" rel="noreferrer">Abrir ↗</a> : <span className="mini off">Abrir ↗</span>}</div>
    </div>
  );
}

function TokenField({ enc, value, onChange, onRemove }) {
  const [open, setOpen] = useState(cofre.isUnlocked());
  const [has, setHas] = useState(undefined);
  const [pass, setPass] = useState('');
  const [shown, setShown] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { cofre.vaultMeta().then((m) => setHas(!!m)).catch((e) => setErr(e.message)); }, []);
  const unlock = async () => { setErr(''); try { await cofre.unlock(pass); setPass(''); setOpen(true); } catch (e) { setErr(e.message); } };
  if (err && has === undefined) return <p className="error">{err}</p>;
  if (has === undefined) return <p className="muted small">Carregando…</p>;
  if (!has) return <p className="muted small">Crie primeiro a senha mestra do cofre em Agência, na ficha de um cliente, em Acessos.</p>;
  if (!open) return (
    <div className="pe-lock">
      <p className="muted small">{enc ? 'Token salvo e criptografado. ' : ''}Digite a senha mestra do cofre para {enc ? 'ver ou trocar' : 'guardar o token'}. É a mesma dos acessos da Agência.</p>
      <div className="row-gap start"><input className="mask" type="text" autoComplete="off" autoCapitalize="off" spellCheck={false} data-1p-ignore data-lpignore="true" aria-label="Senha mestra" placeholder="Senha mestra" value={pass} onChange={(e) => setPass(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); unlock(); } }} /><button type="button" className="btn ghost" onClick={unlock}>Desbloquear</button></div>
      {err && <p className="error">{err}</p>}
    </div>
  );
  return (
    <div className="pe-lock">
      {enc && <div className="row-gap start"><span className="pill ok">Token salvo</span>
        <button type="button" className="link" onClick={async () => { try { setShown(shown ? '' : await cofre.open(enc)); } catch { setErr('Não foi possível abrir o token.'); } }}>{shown ? 'Ocultar' : 'Ver'}</button>
        <CopyBtn get={() => cofre.open(enc)} />
        <button type="button" className="link red" onClick={() => { setShown(''); onRemove(); }}>Remover</button></div>}
      {shown && <code className="pe-token">{shown}</code>}
      <label className="field"><span>{enc ? 'Trocar por um novo token' : 'Token'}</span><input className="mask" type="text" autoComplete="off" autoCapitalize="off" spellCheck={false} data-1p-ignore data-lpignore="true" value={value} onChange={(e) => onChange(e.target.value)} /></label>
      <p className="muted small">Criptografado no seu navegador antes de salvar.</p>
      {err && <p className="error">{err}</p>}
    </div>
  );
}
