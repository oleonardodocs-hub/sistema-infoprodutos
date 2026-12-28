import { useEffect, useState } from 'react';
import { sb, list, save, remove, backupAll } from './db.js';
import { MODULES, TEMPLATES, COLORS, KINDS } from './config.js';
import { syncRecurring } from './sync.js';
import { Modal, Confirm } from './ui.jsx';
import CommandCenter from './CommandCenter.jsx';
import Agencia from './Agencia.jsx';
import Financeiro from './Financeiro.jsx';
import Pessoal from './Pessoal.jsx';
import { NegociosList, NegocioPage, InfoprodutoPage } from './Negocios.jsx';

const useHash = () => {
  const [h, setH] = useState(location.hash.slice(2));
  useEffect(() => {
    const f = () => setH(location.hash.slice(2));
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return [h, (p) => { location.hash = '/' + p; }];
};

function Login() {
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    const { error } = await sb.auth.signInWithPassword({ email, password: pw });
    if (error) setErr(error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos.' : error.message);
    setBusy(false);
  };
  return (
    <div className="login">
      <form onSubmit={submit} className="login-card">
        <img src="../logo.png" alt="" className="login-logo" onError={(e) => (e.target.style.display = 'none')} />
        <h1>Centro de Comando</h1>
        <p className="muted">Entre com o mesmo login do sistema atual.</p>
        <label className="field"><span>E-mail</span><input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="field"><span>Senha</span><input type="password" autoComplete="current-password" required value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        {err && <p className="error">{err}</p>}
        <button className="btn wide" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </div>
  );
}

function BusinessForm({ initial, onClose, onSaved }) {
  const [b, setB] = useState(initial?.id ? initial : { name: '', description: '', color: COLORS[2], template: 'simples', modules: TEMPLATES.simples.modules, auto_source: null, kind: 'outros', ...(initial || {}) });
  const isOutros = b.kind === 'outros';
  const [err, setErr] = useState('');
  const [del, setDel] = useState(false);
  const pickTemplate = (t) => setB({ ...b, template: t, modules: [...TEMPLATES[t].modules], auto_source: TEMPLATES[t].auto_source || null });
  const toggle = (k) => setB({ ...b, template: 'personalizado', modules: b.modules.includes(k) ? b.modules.filter((m) => m !== k) : [...b.modules, k] });
  const submit = async (e) => {
    e.preventDefault();
    try { const saved = await save('businesses', b); onSaved(saved); } catch (e2) { setErr(e2.message); }
  };
  return (
    <Modal title={(b.id ? 'Configurar ' : 'Novo ') + (KINDS[b.kind] || 'negócio').toLowerCase()} onClose={onClose} wide>
      <form onSubmit={submit} className="form-grid">
        <label className="field"><span>Nome do negócio *</span><input required value={b.name} onChange={(e) => setB({ ...b, name: e.target.value })} placeholder="Ex.: Totens, Locação de equipamentos" /></label>
        <div className="field"><span>Cor</span>
          <div className="colors">{COLORS.map((c) => <button type="button" key={c} className={'color' + (b.color === c ? ' on' : '')} style={{ background: c }} onClick={() => setB({ ...b, color: c })} aria-label={c} />)}</div>
        </div>
        <label className="field full"><span>Características / descrição</span><textarea rows={2} value={b.description || ''} onChange={(e) => setB({ ...b, description: e.target.value })} placeholder="Como o negócio funciona, modelo de receita, observações" /></label>

        {isOutros && <><div className="field full"><span>Modelo de partida</span>
          <div className="choice-grid">
            {Object.entries(TEMPLATES).map(([k, t]) => (
              <button type="button" key={k} className={'choice' + (b.template === k ? ' on' : '')} onClick={() => pickTemplate(k)}><b>{t.label}</b><span>{t.desc}</span></button>
            ))}
          </div>
        </div>
        <div className="field full"><span>Módulos ativos</span>
          <div className="choice-grid mods">
            {Object.entries(MODULES).filter(([k]) => k !== 'produtos').map(([k, m]) => (
              <label key={k} className={'check' + (b.modules.includes(k) ? ' on' : '')}>
                <input type="checkbox" checked={b.modules.includes(k)} disabled={m.fixed} onChange={() => toggle(k)} />
                <div><b>{m.label}</b><span>{m.desc}</span></div>
              </label>
            ))}
          </div>
        </div>
        </>}
        {b.kind === 'infoproduto' && <label className="check full">
          <input type="checkbox" checked={b.auto_source === 'utmify'} onChange={(e) => setB({ ...b, auto_source: e.target.checked ? 'utmify' : null })} />
          <div><b>Receber vendas e investimento da UTMify automaticamente</b><span>Faturamento e anúncios entram sozinhos</span></div>
        </label>}
        {err && <p className="error full">{err}</p>}
        <div className="modal-actions full">
          {b.id && <button type="button" className="btn danger" onClick={() => setDel(true)}>Excluir negócio</button>}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
          <button className="btn">Salvar</button>
        </div>
      </form>
      {del && <Confirm text={`Excluir "${b.name}" e TODOS os dados dele (clientes, contratos, lançamentos)? Faça um backup antes.`} onNo={() => setDel(false)}
        onYes={async () => { await remove('businesses', b.id); onSaved(null); }} />}
    </Modal>
  );
}

function Settings({ email }) {
  const [busy, setBusy] = useState(false);
  const exportJson = async () => {
    setBusy(true);
    const data = await backupAll();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = `backup-gestao-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setBusy(false);
  };
  return (
    <div className="ws">
      <h1>Configurações</h1>
      <section className="panel pad">
        <h2>Backup</h2>
        <p className="muted">Os dados ficam salvos na nuvem (Supabase). Baixe uma cópia de tempos em tempos.</p>
        <button className="btn" onClick={exportJson} disabled={busy}>{busy ? 'Gerando…' : 'Baixar backup (.json)'}</button>
      </section>
      <section className="panel pad">
        <h2>Conta</h2>
        <p className="muted">Conectado como {email}</p>
        <button className="btn ghost" onClick={() => sb.auth.signOut()}>Sair</button>
      </section>
    </div>
  );
}

function Setup({ kind, onCreate }) {
  const label = KINDS[kind];
  return (
    <div className="ws">
      <h1>{label}</h1>
      <section className="panel pad">
        <p className="muted">{kind === 'agencia' ? 'Ative a área da agência para gerenciar clientes, contratos, onboarding, tarefas e metas.' : 'Ative a área de infoprodutos para acompanhar vendas e anúncios da UTMify.'}</p>
        <button className="btn" onClick={onCreate}>Ativar {label.toLowerCase()}</button>
      </section>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(undefined);
  const [businesses, setBusinesses] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [form, setForm] = useState(null);
  const [menu, setMenu] = useState(false);
  const [route, go] = useHash();
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('tema') || 'dark'; } catch { return 'dark'; } });
  useEffect(() => { document.documentElement.dataset.theme = theme; try { localStorage.setItem('tema', theme); } catch {} }, [theme]);

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  const load = async () => {
    const r = await list('businesses', {}, 'sort');
    if (!loaded) { try { await syncRecurring(); } catch {} }
    setBusinesses(r.filter((b) => b.active)); setLoaded(true);
  };
  useEffect(() => { if (session) load(); }, [session]);
  useEffect(() => setMenu(false), [route]);

  if (session === undefined) return <div className="login"><p className="muted">Carregando…</p></div>;
  if (!session) return <Login />;

  const [seg, a, b, c] = route.split('/');
  const agencia = businesses.find((x) => x.kind === 'agencia');
  const info = businesses.find((x) => x.kind === 'infoproduto');
  const outros = businesses.filter((x) => x.kind === 'outros');
  const negocio = seg === 'negocios' && a ? businesses.find((x) => x.id === a) : null;
  const createKind = async (kind) => {
    const saved = await save('businesses', kind === 'agencia'
      ? { name: 'Agência', kind, color: '#1fa8ff', modules: ['financeiro', 'clientes', 'contratos', 'mensalidades', 'funil', 'entregas'], sort: 0 }
      : { name: 'Infoprodutos', kind, color: '#a78bfa', modules: ['financeiro', 'produtos'], auto_source: 'utmify', sort: 1 });
    await load();
    return saved;
  };
  const NavLink = ({ to, on, children }) => <a className={on ? 'on' : ''} href={`#/${to}`}>{children}</a>;

  let page;
  if (!loaded) page = <p className="muted">Carregando…</p>;
  else if (seg === 'financeiro') page = <Financeiro businesses={businesses} tab={a} go={go} />;
  else if (seg === 'agencia') page = agencia ? <Agencia business={agencia} tab={a} sub={b} go={go} businesses={businesses} onSettings={(silent) => (silent === true ? load() : setForm(agencia))} /> : <Setup kind="agencia" onCreate={() => createKind('agencia')} />;
  else if (seg === 'infoproduto') page = info ? <InfoprodutoPage business={info} tab={a} sub={b} go={go} businesses={businesses} theme={theme} onSettings={() => setForm(info)} /> : <Setup kind="infoproduto" onCreate={() => createKind('infoproduto')} />;
  else if (seg === 'negocios' && negocio) page = <NegocioPage key={negocio.id} business={negocio} tab={b} sub={c} go={go} businesses={businesses} onSettings={() => setForm(negocio)} />;
  else if (seg === 'negocios') page = <NegociosList businesses={businesses} go={go} onNew={() => setForm({ kind: 'outros' })} />;
  else if (seg === 'pessoal') page = <Pessoal businesses={businesses} tab={a} go={go} />;
  else if (seg === 'config') page = <Settings email={session.user.email} />;
  else page = <CommandCenter businesses={businesses} go={go} theme={theme} onNew={() => setForm({ kind: 'outros' })} />;

  return (
    <div className="app">
      <button className="burger" onClick={() => setMenu(!menu)} aria-label="Menu">☰</button>
      <aside className={'side' + (menu ? ' open' : '')}>
        <div className="brand"><img src="../logo.png" alt="" onError={(e) => (e.target.style.display = 'none')} /><span>Nexxt Tech</span></div>
        <nav>
          <NavLink to="" on={!seg}><span className="ic">◎</span>Centro de Comando</NavLink>
          <NavLink to="financeiro" on={seg === 'financeiro'}><span className="ic">$</span>Financeiro</NavLink>
          <NavLink to="agencia" on={seg === 'agencia'}><span className="ic">◆</span>Agência</NavLink>
          <NavLink to="infoproduto" on={seg === 'infoproduto'}><span className="ic">▶</span>Infoproduto</NavLink>
          <NavLink to="negocios" on={seg === 'negocios'}><span className="ic">▦</span>Negócios{outros.length > 0 && <span className="count">{outros.length}</span>}</NavLink>
          {seg === 'negocios' && outros.map((x) => (
            <a key={x.id} className={'subnav' + (negocio?.id === x.id ? ' on' : '')} href={`#/negocios/${x.id}`}><i className="dot" style={{ background: x.color }} />{x.name}</a>
          ))}
          <NavLink to="pessoal" on={seg === 'pessoal'}><span className="ic">◉</span>Pessoal</NavLink>
          <p className="nav-label">Sistema</p>
          <NavLink to="config" on={seg === 'config'}><span className="ic">⚙</span>Configurações</NavLink>
          <a href="../" target="_blank" rel="noreferrer"><span className="ic">↗</span>Sistema atual</a>
        </nav>
        <button className="theme-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? '☀ Tema claro' : '☾ Tema escuro'}</button>
      </aside>
      <main className="main">{page}</main>
      {form && <BusinessForm initial={form} onClose={() => setForm(null)}
        onSaved={async (saved) => { const wasNew = !form.id; setForm(null); await load(); if (!saved) go(''); else if (wasNew && saved.kind === 'outros') go(`negocios/${saved.id}`); }} />}
    </div>
  );
}
