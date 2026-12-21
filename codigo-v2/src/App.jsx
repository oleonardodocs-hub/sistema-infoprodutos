import { useEffect, useState } from 'react';
import { sb, list, save, remove, backupAll } from './db.js';
import { MODULES, TEMPLATES, COLORS } from './config.js';
import { Modal, Confirm } from './ui.jsx';
import CommandCenter from './CommandCenter.jsx';
import Workspace from './Workspace.jsx';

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
  const [b, setB] = useState(initial || { name: '', description: '', color: COLORS[0], template: 'servicos', modules: TEMPLATES.servicos.modules, auto_source: null });
  const [err, setErr] = useState('');
  const [del, setDel] = useState(false);
  const pickTemplate = (t) => setB({ ...b, template: t, modules: [...TEMPLATES[t].modules], auto_source: TEMPLATES[t].auto_source || null });
  const toggle = (k) => setB({ ...b, template: 'personalizado', modules: b.modules.includes(k) ? b.modules.filter((m) => m !== k) : [...b.modules, k] });
  const submit = async (e) => {
    e.preventDefault();
    try { const saved = await save('businesses', b); onSaved(saved); } catch (e2) { setErr(e2.message); }
  };
  return (
    <Modal title={b.id ? 'Configurar negócio' : 'Novo negócio'} onClose={onClose} wide>
      <form onSubmit={submit} className="form-grid">
        <label className="field"><span>Nome do negócio *</span><input required value={b.name} onChange={(e) => setB({ ...b, name: e.target.value })} placeholder="Ex.: Agência, Totens, Infoprodutos" /></label>
        <div className="field"><span>Cor</span>
          <div className="colors">{COLORS.map((c) => <button type="button" key={c} className={'color' + (b.color === c ? ' on' : '')} style={{ background: c }} onClick={() => setB({ ...b, color: c })} aria-label={c} />)}</div>
        </div>
        <label className="field full"><span>Características / descrição</span><textarea rows={2} value={b.description || ''} onChange={(e) => setB({ ...b, description: e.target.value })} placeholder="Como o negócio funciona, modelo de receita, observações" /></label>

        <div className="field full"><span>Modelo de partida</span>
          <div className="choice-grid">
            {Object.entries(TEMPLATES).map(([k, t]) => (
              <button type="button" key={k} className={'choice' + (b.template === k ? ' on' : '')} onClick={() => pickTemplate(k)}><b>{t.label}</b><span>{t.desc}</span></button>
            ))}
          </div>
        </div>
        <div className="field full"><span>Módulos ativos</span>
          <div className="choice-grid mods">
            {Object.entries(MODULES).map(([k, m]) => (
              <label key={k} className={'check' + (b.modules.includes(k) ? ' on' : '')}>
                <input type="checkbox" checked={b.modules.includes(k)} disabled={m.fixed} onChange={() => toggle(k)} />
                <div><b>{m.label}</b><span>{m.desc}</span></div>
              </label>
            ))}
          </div>
        </div>
        <label className="check full">
          <input type="checkbox" checked={b.auto_source === 'utmify'} onChange={(e) => setB({ ...b, auto_source: e.target.checked ? 'utmify' : null })} />
          <div><b>Receber vendas e investimento da UTMify automaticamente</b><span>Use apenas no negócio de infoprodutos</span></div>
        </label>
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

export default function App() {
  const [session, setSession] = useState(undefined);
  const [businesses, setBusinesses] = useState([]);
  const [form, setForm] = useState(null);
  const [menu, setMenu] = useState(false);
  const [route, go] = useHash();

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  const load = () => list('businesses', {}, 'sort').then((r) => setBusinesses(r.filter((b) => b.active)));
  useEffect(() => { if (session) load(); }, [session]);
  useEffect(() => setMenu(false), [route]);

  if (session === undefined) return <div className="login"><p className="muted">Carregando…</p></div>;
  if (!session) return <Login />;

  const [seg, id, mod] = route.split('/');
  const current = seg === 'n' ? businesses.find((b) => b.id === id) : null;

  return (
    <div className="app">
      <button className="burger" onClick={() => setMenu(!menu)} aria-label="Menu">☰</button>
      <aside className={'side' + (menu ? ' open' : '')}>
        <div className="brand"><img src="../logo.png" alt="" onError={(e) => (e.target.style.display = 'none')} /><span>Gestão</span></div>
        <nav>
          <a className={!seg ? 'on' : ''} href="#/">Centro de Comando</a>
          <p className="nav-label">Negócios</p>
          {businesses.map((b) => (
            <a key={b.id} className={current?.id === b.id ? 'on' : ''} href={`#/n/${b.id}`}><i className="dot" style={{ background: b.color }} />{b.name}</a>
          ))}
          <button className="nav-add" onClick={() => setForm({})}>+ Novo negócio</button>
          <p className="nav-label">Sistema</p>
          <a className={seg === 'config' ? 'on' : ''} href="#/config">Configurações</a>
          <a href="../" target="_blank" rel="noreferrer">Sistema atual ↗</a>
        </nav>
      </aside>
      <main className="main">
        {seg === 'n' && current ? <Workspace business={current} mod={mod} go={go} onEdit={() => setForm(current)} />
          : seg === 'config' ? <Settings email={session.user.email} />
          : <CommandCenter businesses={businesses} go={go} onNew={() => setForm({})} />}
      </main>
      {form && <BusinessForm initial={form.id ? { ...form } : null} onClose={() => setForm(null)}
        onSaved={async (saved) => { const wasNew = !form.id; setForm(null); await load(); if (!saved) go(''); else if (wasNew) go(`n/${saved.id}`); }} />}
    </div>
  );
}
