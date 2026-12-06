// Código legado reconstruído a partir do app publicado (versão 24/11).
import * as v from 'react'
import * as P from 'react/jsx-runtime'
import Dexie from 'dexie'
const S = Dexie
var {
    liveQuery: ee,
    mergeRanges: te,
    rangesOverlap: C,
    RangeSet: ne,
    cmp: w,
    Entity: re,
    PropModification: ie,
    replacePrefix: ae,
    add: oe,
    remove: se,
    DexieYProvider: ce,
  } = S,
  le = [
    { key: `mineracao`, label: `Mineração` },
    { key: `oferta`, label: `Oferta e checkout` },
    { key: `rastreamento`, label: `Rastreamento` },
    { key: `pagina`, label: `Página e domínio` },
    { key: `criativos`, label: `Criativos` },
  ],
  ue = [`Não iniciado`, `Em andamento`, `Travado`, `Concluído`],
  de = () => crypto.randomUUID(),
  fe = (e) => ({
    name: ``,
    description: ``,
    logoUrl: ``,
    coverUrl: ``,
    deliverableUrl: ``,
    hotmartUrl: ``,
    priceEUR: e,
    checks: {},
  }),
  pe = () => ({
    main: fe(27),
    bump1: fe(7.9),
    bump2: fe(14.9),
    checkoutUrl: ``,
    checkoutChecks: {},
  }),
  me = () => ({
    fbPageName: ``,
    fbPageUrl: ``,
    igName: ``,
    igUrl: ``,
    pixelName: ``,
    pixelId: ``,
    utmifyData: ``,
    utmDocsUrl: ``,
    checkoutState: `pendente`,
    active: !1,
    events: { pageView: !1, initiateCheckout: !1, purchase: !1 },
    notes: ``,
  }),
  he = () => ({
    publicUrl: ``,
    htmlSourceUrl: ``,
    version: `V1`,
    deliverableSourceUrl: ``,
    bump1SourceUrl: ``,
    bump2SourceUrl: ``,
    originalLanguage: ``,
    destCountry: ``,
    active: !1,
    checks: {},
  }),
  T = (e, t, n) => ({
    id: t,
    key: t,
    group: e,
    title: n,
    status: `Não iniciado`,
    note: ``,
  }),
  ge = () => [
    T(`mineracao`, `min.aprovado`, `Item aprovado na mineração`),
    T(`mineracao`, `min.destino`, `Pesquisa do país de destino`),
    T(`oferta`, `oferta.main`, `Produto principal`),
    T(`oferta`, `oferta.bump1`, `Order bump 01`),
    T(`oferta`, `oferta.bump2`, `Order bump 02`),
    T(`oferta`, `oferta.checkout`, `Checkout Hotmart conectado e testado`),
    T(`rastreamento`, `track.conta`, `BM e conta de anúncios definidas`),
    T(`rastreamento`, `track.pixel`, `Pixel Meta configurado`),
    T(`rastreamento`, `track.tokens`, `Tokens Meta CAPI e UTMify salvos`),
    T(`rastreamento`, `track.checkout`, `Rastreamento configurado no checkout`),
    T(
      `rastreamento`,
      `track.eventos`,
      `Eventos testados (PageView, InitiateCheckout, Purchase)`,
    ),
    T(`pagina`, `pagina.dominio`, `Domínio e link público da página`),
    T(`pagina`, `pagina.fontes`, `Arquivos mestres (HTML e entregáveis)`),
    T(
      `pagina`,
      `pagina.revisao`,
      `Checklist da página e revisão desktop e mobile`,
    ),
    T(`criativos`, `criativos.pastas`, `Pastas de criativos registradas`),
    T(`criativos`, `criativos.materiais`, `Materiais preparados`),
  ];
function _e(e) {
  return {
    id: de(),
    country: ``,
    language: ``,
    tasks: ge(),
    offer: pe(),
    tracking: me(),
    page: he(),
    creativesOriginalUrl: ``,
    creativesProducedUrl: ``,
    creativesReady: !1,
    createdAt: new Date().toISOString(),
    ...e,
  };
}
function ve(e) {
  let t = _e({
    name: e.audience || `Novo produto`,
    country: e.destCountry,
    miningId: e.id,
  });
  return (
    (t.tasks = t.tasks.map((t) =>
      t.key === `min.aprovado` ||
      (t.key === `min.destino` && e.runsInDestination !== `pendente`)
        ? { ...t, status: `Concluído` }
        : t,
    )),
    t
  );
}
function ye(e) {
  let t = _e({ name: e.name }),
    n = (n) => ({ ...t.offer[n], ...(e.offer?.[n] ?? {}) }),
    r = new Map((e.tasks ?? []).map((e) => [e.id, e])),
    i = e.tasks?.length ? e.tasks : t.tasks,
    a = t.tasks.filter((e) => !r.has(e.id));
  return {
    ...t,
    ...e,
    tasks: e.tasks?.length ? [...i, ...a] : i,
    offer: {
      ...t.offer,
      ...e.offer,
      main: n(`main`),
      bump1: n(`bump1`),
      bump2: n(`bump2`),
    },
    tracking: {
      ...t.tracking,
      ...e.tracking,
      events: { ...t.tracking.events, ...(e.tracking?.events ?? {}) },
    },
    page: { ...t.page, ...e.page },
  };
}
var be = [
    `miningItems`,
    `products`,
    `domains`,
    `secrets`,
    `assets`,
    `creatives`,
    `links`,
  ],
  xe = class extends S {
    constructor(e = `infoprodutos`) {
      (super(e),
        this.version(1).stores({
          miningItems: `id`,
          products: `id`,
          domains: `id`,
          dailyEntries: `id, productId, date, [productId+adSetId+date]`,
          secrets: `id`,
          meta: `key`,
        }),
        this.version(2).stores({
          miningItems: `id`,
          products: `id`,
          domains: `id`,
          dailyEntries: `id, productId, date, [productId+adSetId+date]`,
          secrets: `id`,
          meta: `key`,
          assets: `id`,
          adSets: `id, productId`,
          creatives: `id, productId`,
        }),
        this.version(3).stores({
          miningItems: `id`,
          products: `id`,
          domains: `id`,
          secrets: `id`,
          meta: `key`,
          assets: `id`,
          creatives: `id, productId`,
        }),
        this.version(4).stores({
          miningItems: `id`,
          products: `id`,
          domains: `id`,
          secrets: `id`,
          meta: `key`,
          assets: `id`,
          creatives: `id, productId`,
          links: `id, productId, accountId`,
        }));
    }
  };
function Se(e) {
  let t = new xe(e),
    n = (e) => t[e];
  return {
    list: async (e) => {
      let t = await n(e).toArray();
      return e === `products` ? t.map((e) => ye(e)) : t;
    },
    put: async (e, t) => {
      await n(e).put(t);
    },
    remove: (e, t) => n(e).delete(t),
    snapshot: async () => {
      let e = {};
      for (let t of be)
        e[t] =
          t === `products`
            ? (await n(t).toArray()).map((e) => ye(e))
            : await n(t).toArray();
      return e;
    },
    replaceAll: (e) =>
      t.transaction(
        `rw`,
        [
          t.miningItems,
          t.products,
          t.domains,
          t.secrets,
          t.assets,
          t.creatives,
          t.links,
        ],
        async () => {
          for (let t of be)
            (await n(t).clear(), await n(t).bulkPut(e[t] ?? []));
        },
      ),
    getMeta: async (e) => (await t.meta.get(e))?.value,
    setMeta: async (e, n) => {
      await t.meta.put({ key: e, value: n });
    },
  };
}
function Ce(e) {
  let t = [];
  (e.isLowTicket || t.push(`Não é low ticket`),
    e.activeAds < 1 && t.push(`Nenhum anúncio ativo`),
    e.daysRunning < 10 && t.push(`Menos de 10 dias rodando`));
  let n = t.length === 0,
    r =
      e.runsInDestination === `sim`
        ? `Bom`
        : e.runsInDestination === `nao`
          ? `Excelente`
          : `Pendente`;
  return {
    status: n ? `Aprovado` : `Reprovado`,
    reasons: t,
    strength: n ? we(e.activeAds) : void 0,
    destination: r,
  };
}
function we(e) {
  return e >= 4
    ? `Excelente`
    : e === 3
      ? `Muito bom`
      : e === 2
        ? `Bom`
        : `Aceitável`;
}
var E = (e) => new Set(e.productIds).size,
  D = (e) => E(e) >= 5,
  O = [
    [`nome`, `Nome definido`],
    [`descricao`, `Descrição escrita`],
    [`logo`, `Logo no Drive`],
    [`capa`, `Capa no Drive`],
    [`arquivo`, `Entregável pronto`],
    [`hotmart`, `Cadastrado na Hotmart`],
  ],
  Te = [
    [`bumps`, `Order bumps vinculados corretamente`],
    [`precos`, `Preços conferidos`],
    [`links`, `Links conferidos`],
    [`fluxo`, `Fluxo testado`],
  ],
  Ee = [
    [`criada`, `Página criada`],
    [`dominio`, `Domínio e URL configurados`],
    [`checkout`, `Checkout conectado`],
    [`rastreamento`, `Rastreamento testado`],
    [`revisao`, `Revisão desktop e mobile`],
  ];
function De(e, t) {
  let n = [];
  (t.name.trim() || n.push(`${e}: nome`),
    t.hotmartUrl.trim() || n.push(`${e}: link Hotmart`));
  for (let [r, i] of O) t.checks[r] || n.push(`${e}: ${i}`);
  return n;
}
function k(e) {
  let t = [];
  e.checkoutUrl.trim() || t.push(`Checkout: link definitivo`);
  for (let [n, r] of Te) e.checkoutChecks[n] || t.push(`Checkout: ${r}`);
  return t;
}
var A = (e) =>
    [
      !e.domainId && `Domínio`,
      !e.publicUrl.trim() && `Link público da página`,
      !e.version.trim() && `Versão`,
    ].filter(Boolean),
  Oe = (e) =>
    [
      !e.htmlSourceUrl.trim() && `Link do HTML-fonte`,
      !e.deliverableSourceUrl.trim() && `Arquivo-fonte do entregável`,
      (!e.bump1SourceUrl.trim() || !e.bump2SourceUrl.trim()) &&
        `Arquivos-fonte dos order bumps`,
    ].filter(Boolean),
  ke = (e) => Ee.filter(([t]) => !e.checks[t]).map(([, e]) => e);
function Ae(e, t, n = []) {
  let r = e.tracking;
  switch (t.key) {
    case `oferta.main`:
      return De(`Produto principal`, e.offer.main);
    case `oferta.bump1`:
      return De(`Order bump 01`, e.offer.bump1);
    case `oferta.bump2`:
      return De(`Order bump 02`, e.offer.bump2);
    case `oferta.checkout`:
      return k(e.offer);
    case `track.conta`:
      return n.some((e) => e.accountId)
        ? []
        : [`Vincular o produto a uma conta de anúncios (Onde roda)`];
    case `track.pixel`:
      return n.some((e) => e.pixelId.trim())
        ? []
        : [`Informar o ID do Pixel em um vínculo (Onde roda)`];
    case `track.checkout`:
      return r.checkoutState === `configurado`
        ? []
        : [`Marcar rastreamento como configurado no checkout`];
    case `pagina.dominio`:
      return A(e.page);
    case `pagina.fontes`:
      return Oe(e.page);
    case `pagina.revisao`:
      return ke(e.page);
    case `criativos.pastas`:
      return [
        !e.creativesOriginalUrl.trim() && `Pasta dos criativos originais`,
        !e.creativesProducedUrl.trim() && `Pasta dos criativos produzidos`,
      ].filter(Boolean);
    case `criativos.materiais`:
      return e.creativesReady ? [] : [`Marcar materiais preparados`];
    default:
      return [];
  }
}
var je = le.map((e) => e.key),
  Me = (e, t) => e.tasks.filter((e) => e.group === t),
  Ne = (e, t) => Me(e, t).every((e) => e.status === `Concluído`),
  Pe = (e) => ({
    done: e.tasks.filter((e) => e.status === `Concluído`).length,
    total: e.tasks.length,
  });
function Fe(e) {
  let { done: t, total: n } = Pe(e);
  return n > 0 && t === n
    ? `Pronto`
    : e.tasks.some((e) => e.status === `Travado`)
      ? `Travado`
      : e.tasks.some(
            (e) => e.status === `Em andamento` || e.status === `Concluído`,
          )
        ? `Em construção`
        : `Não iniciado`;
}
function Ie(e, t) {
  let n = je.indexOf(t);
  for (let t = 0; t < n; t++) if (!Ne(e, je[t])) return je[t];
}
function Le(e, t, n = []) {
  let r = [],
    i = Ie(e, t.group);
  return (
    i && r.push(`Conclua antes o grupo: ${le.find((e) => e.key === i).label}`),
    r.push(...Ae(e, t, n)),
    r
  );
}
var Re = (e, t) => !!e.due && e.status !== `Concluído` && e.due < t;
function ze(e) {
  return /\b(?:\d[ -]?){13,19}\b/.test(e);
}
function Be(e, t) {
  let n = Fe(e) === `Pronto`;
  return n && !e.readyAt
    ? { ...e, readyAt: t }
    : !n && e.readyAt
      ? { ...e, readyAt: void 0 }
      : e;
}
function Ve(e) {
  return e.tasks
    .filter((e) => e.status !== `Concluído` && e.due)
    .map((e) => e.due)
    .sort()[0];
}
var He = (e) => e.accountLimit ?? 3,
  Ue = (e, t) => e.filter((e) => e.kind === `account` && e.bmId === t);
function We(e, t) {
  let n = Ue(t, e.id).length,
    r = He(e);
  return { used: n, limit: r, free: Math.max(0, r - n), full: n >= r };
}
function Ge(e, t) {
  if (e.closedAt) return `Encerrada`;
  let n = Ue(t, e.id);
  return n.length > 0 && n.every((e) => e.disabled)
    ? `Sem contas ativas`
    : `Ativa`;
}
var Ke = (e, t) => e.date.localeCompare(t.date),
  qe = (e) => [...e.snapshots].sort(Ke).at(-1),
  Je = (e) => {
    let t = qe(e);
    return { invested: t?.invested ?? 0, sales: t?.sales ?? 0 };
  };
function Ye(e) {
  return e.reduce(
    (e, t) => {
      let n = Je(t);
      return { invested: e.invested + n.invested, sales: e.sales + n.sales };
    },
    { invested: 0, sales: 0 },
  );
}
var Xe = (e) => e.sales - e.invested,
  Ze = (e) => (e.invested === 0 ? null : e.sales / e.invested),
  Qe = (e) =>
    e.invested === 0 ? null : ((e.sales - e.invested) / e.invested) * 100,
  $e = (e) => (e.sales === 0 ? null : ((e.sales - e.invested) / e.sales) * 100),
  j = (e) =>
    e
      .flatMap((e) => [e.startDate, ...e.snapshots.map((e) => e.date)])
      .filter(Boolean)
      .sort()[0],
  et = (e) =>
    e
      .flatMap((e) => e.snapshots.map((e) => e.date))
      .sort()
      .at(-1);
function tt(e, t) {
  return Math.round(
    (new Date(t + `T00:00:00Z`).getTime() -
      new Date(e + `T00:00:00Z`).getTime()) /
      864e5,
  );
}
function nt(e) {
  let t;
  return [...e.snapshots].sort(Ke).map((e) => {
    let n = {
      ...e,
      dInvested: e.invested - (t?.invested ?? 0),
      dSales: e.sales - (t?.sales ?? 0),
      from: t?.date,
    };
    return ((t = e), n);
  });
}
function M(e, t) {
  if (!t.date) return `Informe a data`;
  if (!(t.invested >= 0) || !(t.sales >= 0))
    return `Os valores não podem ser negativos`;
  let n = e.snapshots.filter((e) => e.date !== t.date).sort(Ke),
    r = n.filter((e) => e.date < t.date).at(-1),
    i = n.find((e) => e.date > t.date);
  if (r && (t.invested < r.invested || t.sales < r.sales))
    return `O total acumulado não pode ser menor que o de ${r.date} (investido ${r.invested}, vendas ${r.sales}). Para corrigir, edite o lançamento anterior.`;
  if (i && (t.invested > i.invested || t.sales > i.sales))
    return `O total acumulado não pode ser maior que o do lançamento seguinte (${i.date}).`;
}
var rt = (e, t) => ({
  ...e,
  snapshots: [...e.snapshots.filter((e) => e.date !== t.date), t].sort(Ke),
});
function it(e, t, n, r, i = []) {
  let a = [];
  for (let e of i)
    D(e) && a.push(`Domínio ${e.host}: limite atingido (${E(e)}/5)`);
  for (let e of t.filter((e) => e.kind === `bm` && !e.closedAt)) {
    let n = We(e, t);
    (n.full &&
      a.push(`BM ${e.name} atingiu o limite de contas (${n.used}/${n.limit})`),
      Ge(e, t) === `Sem contas ativas` &&
        a.push(`BM ${e.name} sem contas ativas: pronta para encerrar`));
  }
  let o = 0;
  for (let i of e) {
    o += i.tasks.filter((e) => Re(e, r)).length;
    let e = n.filter((e) => e.productId === i.id);
    if (
      (i.tracking.active &&
        e.length > 0 &&
        e.every((e) => t.find((t) => t.id === e.accountId)?.disabled) &&
        a.push(
          `${i.name} está Ativo, mas todas as contas dele estão desativadas`,
        ),
      i.tracking.active)
    ) {
      let t = et(e);
      t
        ? tt(t, r) >= 3 &&
          a.push(`${i.name}: sem atualizar valores há ${tt(t, r)} dias`)
        : a.push(`${i.name}: valores nunca atualizados`);
    }
  }
  return (o && a.push(`${o} tarefa(s) com prazo vencido`), a);
}
async function at(e, t, n) {
  let r = await e.list(`domains`),
    i = r.find((e) => e.id === n);
  if (i && !i.productIds.includes(t) && D(i)) throw Error(`Limite atingido`);
  for (let i of r)
    i.id !== n &&
      i.productIds.includes(t) &&
      (await e.put(`domains`, {
        ...i,
        productIds: i.productIds.filter((e) => e !== t),
      }));
  i &&
    !i.productIds.includes(t) &&
    (await e.put(`domains`, { ...i, productIds: [...i.productIds, t] }));
}
async function ot(e, t, n, r) {
  let i = (await e.list(`products`)).find((e) => e.id === t),
    a = i?.tasks.find((e) => e.id === n);
  if (!i || !a) return [`Tarefa não encontrada`];
  if (r === `Concluído`) {
    let n = Le(
      i,
      a,
      (await e.list(`links`)).filter((e) => e.productId === t),
    );
    if (n.length) return n;
  }
  return (
    await e.put(
      `products`,
      Be(
        {
          ...i,
          tasks: i.tasks.map((e) => (e.id === n ? { ...e, status: r } : e)),
        },
        new Date().toISOString().slice(0, 10),
      ),
    ),
    []
  );
}
async function st(e, t, n, r) {
  let i = (await e.list(`products`)).find((e) => e.id === t);
  i &&
    (await e.put(`products`, {
      ...i,
      tasks: i.tasks.map((e) => (e.id === n ? { ...e, ...r } : e)),
    }));
}
async function ct(e, t, n, r) {
  let i = (await e.list(`products`)).find((e) => e.id === t);
  i &&
    r.trim() &&
    (await e.put(
      `products`,
      Be(
        {
          ...i,
          tasks: [
            ...i.tasks,
            {
              id: de(),
              group: n,
              title: r.trim(),
              status: `Não iniciado`,
              note: ``,
              custom: !0,
            },
          ],
        },
        new Date().toISOString().slice(0, 10),
      ),
    ));
}
async function lt(e, t, n) {
  let r = (await e.list(`products`)).find((e) => e.id === t);
  r &&
    (await e.put(
      `products`,
      Be(
        { ...r, tasks: r.tasks.filter((e) => !(e.id === n && e.custom)) },
        new Date().toISOString().slice(0, 10),
      ),
    ));
}
var ut = () => new Date().toISOString().slice(0, 10);
async function dt(e, t, n, r) {
  let i = await e.list(`assets`),
    a = i.find((e) => e.id === t && e.kind === `bm`);
  if (!a) throw Error(`BM não encontrada`);
  if (a.closedAt) throw Error(`BM encerrada: reabra para adicionar contas`);
  if (We(a, i).full) throw Error(`Limite atingido`);
  if (!n.trim()) throw Error(`Informe o nome da conta`);
  let o = de();
  return (
    await e.put(`assets`, {
      id: o,
      kind: `account`,
      name: n.trim(),
      externalId: r.trim(),
      bmId: t,
      disabled: !1,
      note: ``,
    }),
    o
  );
}
async function ft(e, t) {
  let n = (await e.list(`assets`)).find((e) => e.id === t && e.kind === `bm`);
  n && (await e.put(`assets`, { ...n, closedAt: ut() }));
}
async function pt(e, t) {
  let n = (await e.list(`assets`)).find((e) => e.id === t && e.kind === `bm`);
  n && (await e.put(`assets`, { ...n, closedAt: void 0 }));
}
async function mt(e, t, n) {
  let r = await e.list(`assets`),
    i = r.find((e) => e.id === t && e.kind === `bm`);
  if (!i) return;
  let a = r.filter((e) => e.kind === `account` && e.bmId === t).length;
  if (!Number.isInteger(n) || n < 1)
    throw Error(`O limite deve ser um número inteiro maior que zero`);
  if (n < a)
    throw Error(`A BM já tem ${a} contas. O limite não pode ser menor.`);
  await e.put(`assets`, { ...i, accountLimit: n });
}
async function ht(e, t) {
  let n = await e.list(`assets`),
    r = n.find((e) => e.id === t.accountId && e.kind === `account`);
  if (!r) throw Error(`Escolha uma conta de anúncios`);
  let i = n.find((e) => e.id === r.bmId),
    a = (await e.list(`links`)).find((e) => e.id === t.id);
  if (i?.closedAt && a?.accountId !== t.accountId)
    throw Error(`A BM desta conta está encerrada`);
  await e.put(`links`, {
    snapshots: a?.snapshots ?? [],
    createdAt: a?.createdAt ?? new Date().toISOString(),
    ...t,
  });
}
var gt = (e, t) => e.remove(`links`, t);
async function _t(e, t, n) {
  let r = (await e.list(`links`)).find((e) => e.id === t);
  if (!r) throw Error(`Vínculo não encontrado`);
  let i = M(r, n);
  if (i) throw Error(i);
  await e.put(`links`, rt(r, n));
}
async function N(e, t, n) {
  let r = (await e.list(`links`)).find((e) => e.id === t);
  r &&
    (await e.put(`links`, {
      ...r,
      snapshots: r.snapshots.filter((e) => e.date !== n),
    }));
}
async function vt(e) {
  let t = (await e.list(`products`)).filter(
    (e) => e.tracking.accountId || e.tracking.pixelId,
  );
  if (!t.length) return;
  let n = await e.list(`links`),
    r = await e.list(`assets`);
  for (let i of t) {
    let t = i.tracking;
    if (
      t.accountId &&
      !n.some((e) => e.productId === i.id && e.accountId === t.accountId)
    ) {
      await e.put(`links`, {
        id: de(),
        productId: i.id,
        accountId: t.accountId,
        pixelName: t.pixelName,
        pixelId: t.pixelId,
        cardId: t.cardId,
        snapshots: [],
        createdAt: new Date().toISOString(),
      });
      let n = r.find((e) => e.id === t.accountId);
      n && !n.bmId && t.bmId && (await e.put(`assets`, { ...n, bmId: t.bmId }));
    }
    (t.accountId || !t.pixelId) &&
      (await e.put(`products`, {
        ...i,
        tracking: {
          ...t,
          bmId: void 0,
          accountId: void 0,
          cardId: void 0,
          pixelName: ``,
          pixelId: ``,
        },
      }));
  }
}
async function yt(e, t, n, r) {
  if (!t.trim()) throw Error(`Informe o nome da BM`);
  if (!Number.isInteger(r) || r < 1)
    throw Error(`O limite de contas deve ser um número inteiro maior que zero`);
  let i = de();
  return (
    await e.put(`assets`, {
      id: i,
      kind: `bm`,
      name: t.trim(),
      externalId: n.trim(),
      accountLimit: r,
    }),
    i
  );
}
async function bt(e, t) {
  if (!t.trim()) throw Error(`Informe o apelido do cartão`);
  if (ze(t))
    throw Error(
      `Use apenas o apelido do cartão. Nunca número, CVV ou validade.`,
    );
  let n = de();
  return (
    await e.put(`assets`, {
      id: n,
      kind: `card`,
      name: t.trim(),
      externalId: ``,
    }),
    n
  );
}
async function xt(e, t) {
  let n = t.trim().toLowerCase();
  if (!n) throw Error(`Informe o domínio`);
  let r = (await e.list(`domains`)).find((e) => e.host.toLowerCase() === n);
  if (r) return r.id;
  let i = de();
  return (await e.put(`domains`, { id: i, host: t.trim(), productIds: [] }), i);
}
var Ct = (0, v.createContext)(null),
  F = () => (0, v.useContext)(Ct),
  wt = {
    miningItems: [],
    products: [],
    domains: [],
    secrets: [],
    assets: [],
    creatives: [],
    links: [],
  };
function Tt({ children: e, repo: t }) {
  let n = (0, v.useMemo)(() => t ?? Se(), [t]),
    [r, i] = (0, v.useState)(wt),
    [a, o] = (0, v.useState)(),
    [s, c] = (0, v.useState)(!1),
    [l, u] = (0, v.useState)(``),
    [d, f] = (0, v.useState)(``),
    [p, m] = (0, v.useState)(null),
    h = (0, v.useCallback)(async () => {
      (await vt(n),
        i(await n.snapshot()),
        o(await n.getMeta(`lastBackupAt`)),
        c(!0));
    }, [n]);
  (0, v.useEffect)(() => {
    h();
  }, [h]);
  let g = r.products.find((e) => e.id === l) ?? r.products[0];
  return (0, P.jsx)(Ct.Provider, {
    value: {
      repo: n,
      data: r,
      lastBackupAt: a,
      refresh: h,
      ready: s,
      selected: g,
      setSelectedId: u,
      pass: d,
      setPass: f,
      pendingOpen: p,
      requestOpen: m,
    },
    children: e,
  });
}
function Et({ url: e }) {
  let [t, n] = (0, v.useState)(!1);
  return e
    ? (0, P.jsxs)(`span`, {
        className: `row`,
        children: [
          (0, P.jsx)(`a`, {
            href: e,
            target: `_blank`,
            rel: `noreferrer noopener`,
            children: `Abrir`,
          }),
          (0, P.jsx)(`button`, {
            className: `link`,
            onClick: async () => {
              (await navigator.clipboard.writeText(e),
                n(!0),
                setTimeout(() => n(!1), 1200));
            },
            children: t ? `Copiado` : `Copiar`,
          }),
        ],
      })
    : (0, P.jsx)(`span`, { className: `muted`, children: `—` });
}
var Dt = ({ label: e, children: t }) =>
    (0, P.jsxs)(`label`, {
      className: `field`,
      children: [(0, P.jsx)(`span`, { children: e }), t],
    }),
  Ot = () => new Date().toISOString().slice(0, 10),
  kt = (e) => window.confirm(`Excluir ${e}? Esta ação não pode ser desfeita.`);
function At(e) {
  let t = JSON.stringify(e),
    [n, r] = (0, v.useState)(e);
  return (
    (0, v.useEffect)(() => {
      r(e);
    }, [t]),
    [n, (e) => r((t) => e(t)), JSON.stringify(n) !== t]
  );
}
function I({ label: e, value: t, onChange: n, type: r = `text`, area: i, list: lst }) {
  return (0, P.jsx)(Dt, {
    label: e,
    children: i
      ? (0, P.jsx)(`textarea`, {
          rows: 3,
          value: t,
          onChange: (e) => n(e.target.value),
        })
      : (0, P.jsx)(`input`, {
          type: r,
          value: t,
          list: lst,
          step: r === `number` ? `0.01` : void 0,
          onChange: (e) => n(e.target.value),
        }),
  });
}
function jt({ label: e, value: t, onChange: n }) {
  return (0, P.jsx)(Dt, {
    label: e,
    children: (0, P.jsxs)(`div`, {
      className: `urlrow`,
      children: [
        (0, P.jsx)(`input`, {
          value: t,
          onChange: (e) => n(e.target.value),
          placeholder: `https://`,
        }),
        (0, P.jsx)(Et, { url: t }),
      ],
    }),
  });
}
function L({ items: e, value: t, onChange: n }) {
  return (0, P.jsx)(`div`, {
    className: `row checks`,
    children: e.map(([e, r]) =>
      (0, P.jsxs)(
        `label`,
        {
          children: [
            (0, P.jsx)(`input`, {
              type: `checkbox`,
              checked: !!t[e],
              onChange: (r) => n({ ...t, [e]: r.target.checked }),
            }),
            ` `,
            r,
          ],
        },
        e,
      ),
    ),
  });
}
function Mt({ title: e, children: t }) {
  return (0, P.jsxs)(`header`, {
    className: `top`,
    children: [(0, P.jsx)(`h1`, { children: e }), t],
  });
}
function Nt({ dirty: e, onSave: t, msg: n }) {
  return (0, P.jsxs)(`div`, {
    className: `row`,
    children: [
      (0, P.jsx)(`button`, {
        className: `btn`,
        disabled: !e,
        onClick: t,
        children: `Salvar`,
      }),
      e &&
        (0, P.jsx)(`span`, {
          className: `muted`,
          children: `Alterações não salvas`,
        }),
      n && (0, P.jsx)(`span`, { className: `muted`, children: n }),
    ],
  });
}
var R = (e) => (e ? e.slice(0, 10).split(`-`).reverse().join(`/`) : `—`);
function Pt({
  title: e,
  color: t,
  count: n,
  right: r,
  children: i,
  defaultOpen: a = !0,
}) {
  let [o, s] = (0, v.useState)(a);
  return (0, P.jsxs)(`div`, {
    className: `group`,
    style: { "--gc": t },
    children: [
      (0, P.jsxs)(`button`, {
        className: `gbar`,
        "aria-expanded": o,
        "aria-label": `${o ? `Recolher` : `Expandir`} ${e}`,
        onClick: () => s(!o),
        children: [
          (0, P.jsx)(`span`, { className: `caret`, children: o ? `▾` : `▸` }),
          (0, P.jsx)(`b`, { children: e }),
          n && (0, P.jsx)(`span`, { className: `gcount`, children: n }),
          r && (0, P.jsx)(`span`, { className: `gright`, children: r }),
        ],
      }),
      o && (0, P.jsx)(`div`, { className: `gbody`, children: i }),
    ],
  });
}
var z = (e) =>
    e === null || !Number.isFinite(e)
      ? `—`
      : e.toLocaleString(`pt-BR`, { style: `currency`, currency: `BRL` }),
  Ft = (e) =>
    e === null || !Number.isFinite(e)
      ? `—`
      : e.toLocaleString(`pt-BR`, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }),
  It = ({ ok: e, title: t }) =>
    (0, P.jsx)(`span`, {
      className: `dot2 ` + (e ? `on` : `off`),
      title: t,
      "aria-hidden": `true`,
    }),
  Lt = () => ({
    id: de(),
    foundAt: Ot(),
    originalUrl: ``,
    audience: ``,
    ticketBRL: 0,
    activeAds: 0,
    daysRunning: 0,
    adLibraryUrl: ``,
    destCountry: ``,
    isVisual: !1,
    isNiche: !1,
    isLowTicket: !1,
    runsInDestination: `pendente`,
    createdAt: new Date().toISOString(),
  });
function Rt({ go: e }) {
  let { repo: t, data: n, refresh: r } = F(),
    [i, a] = (0, v.useState)(null),
    [o, s] = (0, v.useState)(``),
    [c, l] = (0, v.useState)(`todos`),
    u = (e, t) => a((n) => n && { ...n, [e]: t }),
    d = i ? Ce(i) : null,
    f = n.miningItems
      .filter((e) => !e.productId)
      .map((e) => ({ i: e, e: Ce(e) }))
      .filter(
        ({ i: e, e: t }) =>
          (c === `todos` || t.status.toLowerCase() === c) &&
          (e.audience + e.destCountry + e.originalUrl)
            .toLowerCase()
            .includes(o.toLowerCase()),
      )
      .sort((e, t) => t.i.foundAt.localeCompare(e.i.foundAt));
  async function p() {
    i && (await t.put(`miningItems`, i), a(null), await r());
  }
  async function m(n) {
    let i = ve(n);
    (await t.put(`products`, i),
      await t.put(`miningItems`, { ...n, productId: i.id }),
      await r(),
      e(`products`));
  }
  return (0, P.jsxs)(P.Fragment, {
    children: [
      (0, P.jsxs)(`header`, {
        className: `top`,
        children: [
          (0, P.jsx)(`h1`, { children: `Mineração` }),
          (0, P.jsx)(`button`, {
            className: `btn`,
            onClick: () => a(Lt()),
            children: `Novo item`,
          }),
        ],
      }),
      i &&
        (0, P.jsxs)(`section`, {
          className: `card form`,
          children: [
            (0, P.jsxs)(`div`, {
              className: `grid`,
              children: [
                (0, P.jsx)(Dt, {
                  label: `Data em que encontrou`,
                  children: (0, P.jsx)(`input`, {
                    type: `date`,
                    value: i.foundAt,
                    onChange: (e) => u(`foundAt`, e.target.value),
                  }),
                }),
                (0, P.jsx)(Dt, {
                  label: `Link da página de vendas original BR`,
                  children: (0, P.jsx)(`input`, {
                    value: i.originalUrl,
                    onChange: (e) => u(`originalUrl`, e.target.value),
                  }),
                }),
                (0, P.jsx)(Dt, {
                  label: `Público ou profissão`,
                  children: (0, P.jsx)(`input`, {
                    value: i.audience,
                    onChange: (e) => u(`audience`, e.target.value),
                  }),
                }),
                (0, P.jsx)(Dt, {
                  label: `Ticket (R$)`,
                  children: (0, P.jsx)(`input`, {
                    type: `number`,
                    min: 0,
                    step: `0.01`,
                    value: i.ticketBRL,
                    onChange: (e) => u(`ticketBRL`, +e.target.value),
                  }),
                }),
                (0, P.jsx)(Dt, {
                  label: `Anúncios ativos`,
                  children: (0, P.jsx)(`input`, {
                    type: `number`,
                    min: 0,
                    value: i.activeAds,
                    onChange: (e) =>
                      u(`activeAds`, Math.max(0, +e.target.value)),
                  }),
                }),
                (0, P.jsx)(Dt, {
                  label: `Dias rodando`,
                  children: (0, P.jsx)(`input`, {
                    type: `number`,
                    min: 0,
                    value: i.daysRunning,
                    onChange: (e) =>
                      u(`daysRunning`, Math.max(0, +e.target.value)),
                  }),
                }),
                (0, P.jsx)(Dt, {
                  label: `Link da Biblioteca de Anúncios`,
                  children: (0, P.jsx)(`input`, {
                    value: i.adLibraryUrl,
                    onChange: (e) => u(`adLibraryUrl`, e.target.value),
                  }),
                }),
                (0, P.jsx)(Dt, {
                  label: `País de destino`,
                  children: (0, P.jsx)(`input`, {
                    value: i.destCountry,
                    onChange: (e) => u(`destCountry`, e.target.value),
                  }),
                }),
                (0, P.jsx)(Dt, {
                  label: `Já roda no destino?`,
                  children: (0, P.jsxs)(`select`, {
                    value: i.runsInDestination,
                    onChange: (e) => u(`runsInDestination`, e.target.value),
                    children: [
                      (0, P.jsx)(`option`, {
                        value: `pendente`,
                        children: `Não pesquisado`,
                      }),
                      (0, P.jsx)(`option`, { value: `sim`, children: `Sim` }),
                      (0, P.jsx)(`option`, { value: `nao`, children: `Não` }),
                    ],
                  }),
                }),
              ],
            }),
            (0, P.jsxs)(`div`, {
              className: `row checks`,
              children: [
                (0, P.jsxs)(`label`, {
                  children: [
                    (0, P.jsx)(`input`, {
                      type: `checkbox`,
                      checked: i.isVisual,
                      onChange: (e) => u(`isVisual`, e.target.checked),
                    }),
                    ` É visual`,
                  ],
                }),
                (0, P.jsxs)(`label`, {
                  children: [
                    (0, P.jsx)(`input`, {
                      type: `checkbox`,
                      checked: i.isNiche,
                      onChange: (e) => u(`isNiche`, e.target.checked),
                    }),
                    ` É nichado`,
                  ],
                }),
                (0, P.jsxs)(`label`, {
                  children: [
                    (0, P.jsx)(`input`, {
                      type: `checkbox`,
                      checked: i.isLowTicket,
                      onChange: (e) => u(`isLowTicket`, e.target.checked),
                    }),
                    ` É low ticket`,
                  ],
                }),
              ],
            }),
            d &&
              (0, P.jsxs)(`p`, {
                className: `verdict ` + d.status.toLowerCase(),
                children: [
                  (0, P.jsx)(`b`, { children: d.status }),
                  d.strength && ` · anúncios: ${d.strength}`,
                  ` · destino: `,
                  d.destination,
                  d.reasons.length > 0 && ` · ${d.reasons.join(`; `)}`,
                ],
              }),
            (0, P.jsxs)(`div`, {
              className: `row`,
              children: [
                (0, P.jsx)(`button`, {
                  className: `btn`,
                  onClick: p,
                  children: `Salvar`,
                }),
                (0, P.jsx)(`button`, {
                  className: `btn ghost`,
                  onClick: () => a(null),
                  children: `Cancelar`,
                }),
              ],
            }),
          ],
        }),
      (0, P.jsxs)(`section`, {
        className: `card`,
        children: [
          (0, P.jsxs)(`div`, {
            className: `row filters`,
            children: [
              (0, P.jsx)(`input`, {
                placeholder: `Buscar por público, país ou link`,
                value: o,
                onChange: (e) => s(e.target.value),
                "aria-label": `Buscar`,
              }),
              (0, P.jsxs)(`select`, {
                value: c,
                onChange: (e) => l(e.target.value),
                "aria-label": `Filtro de status`,
                children: [
                  (0, P.jsx)(`option`, { value: `todos`, children: `Todos` }),
                  (0, P.jsx)(`option`, {
                    value: `aprovado`,
                    children: `Aprovados`,
                  }),
                  (0, P.jsx)(`option`, {
                    value: `reprovado`,
                    children: `Reprovados`,
                  }),
                ],
              }),
            ],
          }),
          n.miningItems.filter((e) => !e.productId).length === 0 &&
            (0, P.jsx)(`p`, {
              className: `muted`,
              children: `Nenhum item na mineração. Itens que entram em produção passam a existir só em Produtos.`,
            }),
        ],
      }),
      zt.map((e) => {
        let n = f.filter(({ i: t, e: n }) => e.match(t, n.status));
        return n.length === 0 && c !== `todos`
          ? null
          : (0, P.jsx)(
              Pt,
              {
                title: e.title,
                color: e.color,
                count: String(n.length),
                children:
                  n.length === 0
                    ? (0, P.jsx)(`p`, {
                        className: `muted`,
                        children: `Nenhum item neste grupo.`,
                      })
                    : (0, P.jsx)(`div`, {
                        className: `scroll`,
                        children: (0, P.jsxs)(`table`, {
                          className: `tasks plain`,
                          children: [
                            (0, P.jsx)(`thead`, {
                              children: (0, P.jsxs)(`tr`, {
                                children: [
                                  (0, P.jsx)(`th`, { children: `Encontrado` }),
                                  (0, P.jsx)(`th`, { children: `Público` }),
                                  (0, P.jsx)(`th`, { children: `Destino` }),
                                  (0, P.jsx)(`th`, { children: `Ticket` }),
                                  (0, P.jsx)(`th`, { children: `Anúncios` }),
                                  (0, P.jsx)(`th`, { children: `Dias` }),
                                  (0, P.jsx)(`th`, { children: `Status` }),
                                  (0, P.jsx)(`th`, { children: `Força` }),
                                  (0, P.jsx)(`th`, {
                                    children: `Pesquisa destino`,
                                  }),
                                  (0, P.jsx)(`th`, { children: `Links` }),
                                  (0, P.jsx)(`th`, {}),
                                ],
                              }),
                            }),
                            (0, P.jsx)(`tbody`, {
                              children: n.map(({ i: e, e: n }) =>
                                (0, P.jsxs)(
                                  `tr`,
                                  {
                                    children: [
                                      (0, P.jsx)(`td`, {
                                        children: R(e.foundAt),
                                      }),
                                      (0, P.jsx)(`td`, {
                                        children: e.audience,
                                      }),
                                      (0, P.jsx)(`td`, {
                                        children: e.destCountry,
                                      }),
                                      (0, P.jsxs)(`td`, {
                                        children: [
                                          `R$ `,
                                          e.ticketBRL.toFixed(2),
                                        ],
                                      }),
                                      (0, P.jsx)(`td`, {
                                        children: e.activeAds,
                                      }),
                                      (0, P.jsx)(`td`, {
                                        children: e.daysRunning,
                                      }),
                                      (0, P.jsx)(`td`, {
                                        children: (0, P.jsx)(`span`, {
                                          className:
                                            `pill ` +
                                            (n.status === `Aprovado`
                                              ? `st-done`
                                              : `st-stuck`),
                                          title: n.reasons.join(`; `),
                                          children: n.status,
                                        }),
                                      }),
                                      (0, P.jsx)(`td`, {
                                        children: n.strength ?? `—`,
                                      }),
                                      (0, P.jsx)(`td`, {
                                        children: n.destination,
                                      }),
                                      (0, P.jsx)(`td`, {
                                        children: (0, P.jsxs)(`div`, {
                                          className: `row`,
                                          children: [
                                            (0, P.jsx)(Et, {
                                              url: e.originalUrl,
                                            }),
                                            (0, P.jsx)(Et, {
                                              url: e.adLibraryUrl,
                                            }),
                                          ],
                                        }),
                                      }),
                                      (0, P.jsx)(`td`, {
                                        children: (0, P.jsxs)(`div`, {
                                          className: `row`,
                                          children: [
                                            n.status === `Aprovado` &&
                                              !e.productId &&
                                              (0, P.jsx)(`button`, {
                                                className: `btn sm`,
                                                onClick: () => m(e),
                                                children: `Iniciar produção`,
                                              }),
                                            (0, P.jsx)(`button`, {
                                              className: `link`,
                                              onClick: () => a(e),
                                              children: `Editar`,
                                            }),
                                            (0, P.jsx)(`button`, {
                                              className: `link danger`,
                                              onClick: async () => {
                                                kt(`este item de mineração`) &&
                                                  (await t.remove(
                                                    `miningItems`,
                                                    e.id,
                                                  ),
                                                  await r());
                                              },
                                              children: `Excluir`,
                                            }),
                                          ],
                                        }),
                                      }),
                                    ],
                                  },
                                  e.id,
                                ),
                              ),
                            }),
                          ],
                        }),
                      }),
              },
              e.title,
            );
      }),
    ],
  });
}
var zt = [
    {
      title: `Aprovados, prontos para iniciar produção`,
      color: `#00c875`,
      match: (e, t) => t === `Aprovado` && !e.productId,
    },
    {
      title: `Reprovados`,
      color: `#e2445c`,
      match: (e, t) => t === `Reprovado` && !e.productId,
    },
  ],
  Bt = [`Em teste`, `Validado`, `Não validado`, `Pausado`];
function Vt({ p: e }) {
  let { repo: t, data: n, refresh: r } = F(),
    [i, a, o] = At(e),
    [s, c] = (0, v.useState)(``),
    [l, u] = (0, v.useState)(null),
    d = n.creatives
      .filter((t) => t.productId === e.id)
      .sort((e, t) => t.date.localeCompare(e.date)),
    f = () => ({
      id: de(),
      productId: e.id,
      name: ``,
      url: ``,
      date: Ot(),
      status: `Em teste`,
      notes: ``,
    });
  return (0, P.jsxs)(P.Fragment, {
    children: [
      (0, P.jsxs)(`section`, {
        className: `card`,
        children: [
          (0, P.jsxs)(`div`, {
            className: `grid`,
            children: [
              (0, P.jsx)(jt, {
                label: `Pasta Drive dos criativos originais (referência)`,
                value: i.creativesOriginalUrl,
                onChange: (e) => a((t) => ({ ...t, creativesOriginalUrl: e })),
              }),
              (0, P.jsx)(jt, {
                label: `Pasta Drive dos criativos produzidos (idioma do destino)`,
                value: i.creativesProducedUrl,
                onChange: (e) => a((t) => ({ ...t, creativesProducedUrl: e })),
              }),
            ],
          }),
          (0, P.jsx)(`div`, {
            className: `row checks`,
            children: (0, P.jsxs)(`label`, {
              children: [
                (0, P.jsx)(`input`, {
                  type: `checkbox`,
                  checked: i.creativesReady,
                  onChange: (e) =>
                    a((t) => ({ ...t, creativesReady: e.target.checked })),
                }),
                ` Materiais preparados`,
              ],
            }),
          }),
          (0, P.jsx)(`p`, {
            className: `muted`,
            children: `O status do criativo é só um registro. A validação acontece depois, em outro ambiente.`,
          }),
          (0, P.jsx)(Nt, {
            dirty: o,
            msg: s,
            onSave: async () => {
              (await t.put(`products`, i), await r(), c(`Salvo.`));
            },
          }),
        ],
      }),
      (0, P.jsxs)(`section`, {
        className: `card`,
        children: [
          (0, P.jsxs)(`div`, {
            className: `top`,
            children: [
              (0, P.jsx)(`h2`, { children: `Criativos individuais` }),
              (0, P.jsx)(`button`, {
                className: `btn sm`,
                onClick: () => u(f()),
                children: `Adicionar criativo`,
              }),
            ],
          }),
          l &&
            (0, P.jsxs)(`div`, {
              className: `card form`,
              children: [
                (0, P.jsxs)(`div`, {
                  className: `grid`,
                  children: [
                    (0, P.jsx)(I, {
                      label: `Identificação`,
                      value: l.name,
                      onChange: (e) => u({ ...l, name: e }),
                    }),
                    (0, P.jsx)(jt, {
                      label: `Link`,
                      value: l.url,
                      onChange: (e) => u({ ...l, url: e }),
                    }),
                    (0, P.jsx)(I, {
                      label: `Data`,
                      type: `date`,
                      value: l.date,
                      onChange: (e) => u({ ...l, date: e }),
                    }),
                    (0, P.jsxs)(`label`, {
                      className: `field`,
                      children: [
                        (0, P.jsx)(`span`, { children: `Status` }),
                        (0, P.jsx)(`select`, {
                          value: l.status,
                          onChange: (e) => u({ ...l, status: e.target.value }),
                          children: Bt.map((e) =>
                            (0, P.jsx)(`option`, { children: e }, e),
                          ),
                        }),
                      ],
                    }),
                  ],
                }),
                (0, P.jsx)(I, {
                  label: `Observações (opcional)`,
                  value: l.notes,
                  onChange: (e) => u({ ...l, notes: e }),
                }),
                (0, P.jsxs)(`div`, {
                  className: `row`,
                  children: [
                    (0, P.jsx)(`button`, {
                      className: `btn sm`,
                      disabled: !l.name.trim(),
                      onClick: async () => {
                        (await t.put(`creatives`, l), u(null), await r());
                      },
                      children: `Salvar criativo`,
                    }),
                    (0, P.jsx)(`button`, {
                      className: `btn ghost sm`,
                      onClick: () => u(null),
                      children: `Cancelar`,
                    }),
                  ],
                }),
              ],
            }),
          d.length === 0
            ? (0, P.jsx)(`p`, {
                className: `muted`,
                children: `Nenhum criativo individual registrado.`,
              })
            : (0, P.jsx)(`div`, {
                className: `scroll`,
                children: (0, P.jsxs)(`table`, {
                  children: [
                    (0, P.jsx)(`thead`, {
                      children: (0, P.jsxs)(`tr`, {
                        children: [
                          (0, P.jsx)(`th`, { children: `Criativo` }),
                          (0, P.jsx)(`th`, { children: `Data` }),
                          (0, P.jsx)(`th`, { children: `Status` }),
                          (0, P.jsx)(`th`, { children: `Link` }),
                          (0, P.jsx)(`th`, {}),
                        ],
                      }),
                    }),
                    (0, P.jsx)(`tbody`, {
                      children: d.map((e) =>
                        (0, P.jsxs)(
                          `tr`,
                          {
                            children: [
                              (0, P.jsx)(`td`, { children: e.name }),
                              (0, P.jsx)(`td`, { children: e.date }),
                              (0, P.jsx)(`td`, {
                                children: (0, P.jsx)(`span`, {
                                  className: `chip`,
                                  children: e.status,
                                }),
                              }),
                              (0, P.jsx)(`td`, {
                                children: (0, P.jsx)(Et, { url: e.url }),
                              }),
                              (0, P.jsxs)(`td`, {
                                className: `row`,
                                children: [
                                  (0, P.jsx)(`button`, {
                                    className: `link`,
                                    onClick: () => u(e),
                                    children: `Editar`,
                                  }),
                                  (0, P.jsx)(`button`, {
                                    className: `link danger`,
                                    onClick: async () => {
                                      kt(`este criativo`) &&
                                        (await t.remove(`creatives`, e.id),
                                        await r());
                                    },
                                    children: `Excluir`,
                                  }),
                                ],
                              }),
                            ],
                          },
                          e.id,
                        ),
                      ),
                    }),
                  ],
                }),
              }),
        ],
      }),
    ],
  });
}
function Ht() {
  let { repo: e, data: t, refresh: n } = F();
  return t.domains.length === 0
    ? (0, P.jsx)(`p`, {
        className: `muted`,
        children: `Nenhum domínio ainda. Crie o domínio dentro do produto, no campo Domínio.`,
      })
    : (0, P.jsx)(P.Fragment, {
        children: t.domains.map((r) => {
          let i = E(r),
            a = r.productIds.map((e) => ({
              id: e,
              p: t.products.find((t) => t.id === e),
            })),
            o = a.filter((e) => e.p?.page.active).length;
          return (0, P.jsxs)(
            Pt,
            {
              title: r.host,
              color: D(r) ? `#e2445c` : `#00c875`,
              count: `${i}/5`,
              right: (0, P.jsxs)(P.Fragment, {
                children: [
                  D(r) &&
                    (0, P.jsx)(`span`, {
                      className: `chip`,
                      children: `Limite atingido`,
                    }),
                  (0, P.jsxs)(`span`, {
                    className: `chip`,
                    children: [o, ` ativos`],
                  }),
                ],
              }),
              children: [
                a.length === 0
                  ? (0, P.jsx)(`p`, {
                      className: `muted`,
                      children: `Sem produtos vinculados. Vincule dentro do produto, no campo Domínio.`,
                    })
                  : (0, P.jsx)(`div`, {
                      className: `scroll`,
                      children: (0, P.jsxs)(`table`, {
                        className: `tasks plain`,
                        children: [
                          (0, P.jsx)(`thead`, {
                            children: (0, P.jsxs)(`tr`, {
                              children: [
                                (0, P.jsx)(`th`, { children: `Produto` }),
                                (0, P.jsx)(`th`, {
                                  children: `Link da página`,
                                }),
                                (0, P.jsx)(`th`, { children: `Versão` }),
                                (0, P.jsx)(`th`, { children: `Status` }),
                                (0, P.jsx)(`th`, {}),
                              ],
                            }),
                          }),
                          (0, P.jsx)(`tbody`, {
                            children: a.map(({ id: t, p: r }) =>
                              (0, P.jsxs)(
                                `tr`,
                                {
                                  children: [
                                    (0, P.jsx)(`td`, {
                                      children: r?.name ?? `Produto removido`,
                                    }),
                                    (0, P.jsx)(`td`, {
                                      children: r
                                        ? (0, P.jsx)(Et, {
                                            url: r.page.publicUrl,
                                          })
                                        : `—`,
                                    }),
                                    (0, P.jsx)(`td`, {
                                      children: r?.page.version || `—`,
                                    }),
                                    (0, P.jsx)(`td`, {
                                      children:
                                        r &&
                                        (0, P.jsxs)(`select`, {
                                          className:
                                            `pill ` +
                                            (r.page.active
                                              ? `st-done`
                                              : `st-none`),
                                          value: r.page.active
                                            ? `Ativo`
                                            : `Desativado`,
                                          "aria-label": `Status da página de ${r.name}`,
                                          onChange: async (t) => {
                                            (await e.put(`products`, {
                                              ...r,
                                              page: {
                                                ...r.page,
                                                active:
                                                  t.target.value === `Ativo`,
                                              },
                                            }),
                                              await n());
                                          },
                                          children: [
                                            (0, P.jsx)(`option`, {
                                              children: `Ativo`,
                                            }),
                                            (0, P.jsx)(`option`, {
                                              children: `Desativado`,
                                            }),
                                          ],
                                        }),
                                    }),
                                    (0, P.jsx)(`td`, {
                                      children: (0, P.jsx)(`button`, {
                                        className: `link`,
                                        onClick: async () => {
                                          (await at(e, t, void 0),
                                            r &&
                                              (await e.put(`products`, {
                                                ...r,
                                                page: {
                                                  ...r.page,
                                                  domainId: void 0,
                                                  active: !1,
                                                },
                                              })),
                                            await n());
                                        },
                                        children: `Desvincular`,
                                      }),
                                    }),
                                  ],
                                },
                                t,
                              ),
                            ),
                          }),
                        ],
                      }),
                    }),
                (0, P.jsx)(`div`, {
                  className: `row`,
                  children: (0, P.jsx)(`button`, {
                    className: `link danger`,
                    onClick: async () => {
                      if (kt(`o domínio ${r.host}`)) {
                        for (let n of t.products.filter(
                          (e) => e.page.domainId === r.id,
                        ))
                          await e.put(`products`, {
                            ...n,
                            page: { ...n.page, domainId: void 0, active: !1 },
                          });
                        (await e.remove(`domains`, r.id), await n());
                      }
                    },
                    children: `Excluir domínio`,
                  }),
                }),
              ],
            },
            r.id,
          );
        }),
      });
}
function Ut({ p: e }) {
  let { repo: t, data: n, refresh: r } = F(),
    [i, a] = (0, v.useState)(``),
    [o, s] = (0, v.useState)(``),
    c = n.domains.find((t) => t.id === e.page.domainId);
  async function l(n) {
    try {
      (s(``),
        await at(t, e.id, n || void 0),
        await t.put(`products`, {
          ...e,
          page: {
            ...e.page,
            domainId: n || void 0,
            active: n ? e.page.active : !1,
          },
        }),
        await r());
    } catch (e) {
      s(
        e.message === `Limite atingido`
          ? `Limite atingido: este domínio já tem 5 produtos.`
          : e.message,
      );
    }
  }
  return (0, P.jsxs)(`section`, {
    className: `card`,
    children: [
      (0, P.jsxs)(`div`, {
        className: `top`,
        children: [
          (0, P.jsx)(`h2`, { children: `Domínio` }),
          c &&
            (0, P.jsxs)(`span`, {
              className: `chip ` + (D(c) ? `reprovado` : ``),
              children: [E(c), `/`, 5, D(c) ? ` Limite atingido` : ``],
            }),
        ],
      }),
      (0, P.jsxs)(`div`, {
        className: `grid`,
        children: [
          (0, P.jsx)(Dt, {
            label: `Domínio do produto`,
            children: (0, P.jsxs)(`select`, {
              value: e.page.domainId ?? ``,
              onChange: (e) => l(e.target.value),
              "aria-label": `Domínio do produto`,
              children: [
                (0, P.jsx)(`option`, { value: ``, children: `Selecionar` }),
                n.domains.map((t) =>
                  (0, P.jsxs)(
                    `option`,
                    {
                      value: t.id,
                      disabled: D(t) && !t.productIds.includes(e.id),
                      children: [
                        t.host,
                        ` (`,
                        E(t),
                        `/`,
                        5,
                        `)`,
                        D(t) && !t.productIds.includes(e.id)
                          ? ` Limite atingido`
                          : ``,
                      ],
                    },
                    t.id,
                  ),
                ),
              ],
            }),
          }),
          (0, P.jsx)(Dt, {
            label: `Status da página`,
            children: (0, P.jsxs)(`select`, {
              className: `pill ` + (e.page.active ? `st-done` : `st-none`),
              disabled: !e.page.domainId,
              value: e.page.active ? `Ativo` : `Desativado`,
              "aria-label": `Status da página`,
              onChange: async (n) => {
                (await t.put(`products`, {
                  ...e,
                  page: { ...e.page, active: n.target.value === `Ativo` },
                }),
                  await r());
              },
              children: [
                (0, P.jsx)(`option`, { children: `Ativo` }),
                (0, P.jsx)(`option`, { children: `Desativado` }),
              ],
            }),
          }),
        ],
      }),
      (0, P.jsxs)(`div`, {
        className: `row`,
        children: [
          (0, P.jsx)(`input`, {
            placeholder: `Novo domínio (exemplo.com)`,
            value: i,
            onChange: (e) => a(e.target.value),
            "aria-label": `Novo domínio`,
          }),
          (0, P.jsx)(`button`, {
            className: `btn ghost sm`,
            disabled: !i.trim(),
            onClick: async () => {
              try {
                let e = await xt(t, i);
                (a(``), await r(), await l(e));
              } catch (e) {
                s(e.message);
              }
            },
            children: `Criar e usar este domínio`,
          }),
        ],
      }),
      o && (0, P.jsx)(`p`, { className: `verdict reprovado`, children: o }),
    ],
  });
}
function B({ p: e }) {
  let { repo: t, data: n, refresh: r } = F(),
    [i, a, o] = At(e),
    [s, c] = (0, v.useState)(``),
    [l, u] = (0, v.useState)(``),
    d = i.page,
    f = (e, t) => a((n) => ({ ...n, page: { ...n.page, [e]: t } }));
  async function p() {
    try {
      (await at(t, i.id, i.page.domainId),
        await t.put(`products`, i),
        await r(),
        c(`Salvo.`),
        u(``));
    } catch (e) {
      u(
        e.message === `Limite atingido`
          ? `Limite atingido: este domínio já tem 5 produtos. Escolha outro ou desvincule um produto.`
          : e.message,
      );
    }
  }
  return (0, P.jsxs)(`section`, {
    className: `card`,
    children: [
      (0, P.jsxs)(`div`, {
        className: `grid`,
        children: [
          (0, P.jsx)(Dt, {
            label: `Domínio`,
            children: (0, P.jsxs)(`select`, {
              value: d.domainId ?? ``,
              onChange: (e) => f(`domainId`, e.target.value || void 0),
              children: [
                (0, P.jsx)(`option`, { value: ``, children: `Selecionar` }),
                n.domains.map((t) =>
                  (0, P.jsxs)(
                    `option`,
                    {
                      value: t.id,
                      disabled: D(t) && !t.productIds.includes(e.id),
                      children: [
                        t.host,
                        ` (`,
                        E(t),
                        `/`,
                        5,
                        `)`,
                        D(t) && !t.productIds.includes(e.id)
                          ? ` Limite atingido`
                          : ``,
                      ],
                    },
                    t.id,
                  ),
                ),
              ],
            }),
          }),
          (0, P.jsx)(jt, {
            label: `Link público da página de vendas`,
            value: d.publicUrl,
            onChange: (e) => f(`publicUrl`, e),
          }),
          (0, P.jsx)(jt, {
            label: `Link do HTML-fonte (GitHub ou Drive)`,
            value: d.htmlSourceUrl,
            onChange: (e) => f(`htmlSourceUrl`, e),
          }),
          (0, P.jsx)(I, {
            label: `Versão`,
            value: d.version,
            onChange: (e) => f(`version`, e),
          }),
          (0, P.jsx)(jt, {
            label: `Arquivo-fonte do entregável principal`,
            value: d.deliverableSourceUrl,
            onChange: (e) => f(`deliverableSourceUrl`, e),
          }),
          (0, P.jsx)(jt, {
            label: `Arquivo-fonte do order bump 01`,
            value: d.bump1SourceUrl,
            onChange: (e) => f(`bump1SourceUrl`, e),
          }),
          (0, P.jsx)(jt, {
            label: `Arquivo-fonte do order bump 02`,
            value: d.bump2SourceUrl,
            onChange: (e) => f(`bump2SourceUrl`, e),
          }),
          (0, P.jsx)(I, {
            label: `Idioma original`,
            value: d.originalLanguage,
            onChange: (e) => f(`originalLanguage`, e),
          }),
          (0, P.jsx)(I, {
            label: `País de destino`,
            value: d.destCountry,
            onChange: (e) => f(`destCountry`, e),
          }),
        ],
      }),
      (0, P.jsx)(L, {
        items: Ee,
        value: d.checks,
        onChange: (e) => f(`checks`, e),
      }),
      l && (0, P.jsx)(`p`, { className: `verdict reprovado`, children: l }),
      (0, P.jsx)(Nt, { dirty: o, msg: s, onSave: p }),
    ],
  });
}
function V({ title: e, it: t, set: n }) {
  let r = (e, r) => n({ ...t, [e]: r });
  return (0, P.jsxs)(`section`, {
    className: `card`,
    children: [
      (0, P.jsx)(`h2`, { children: e }),
      (0, P.jsxs)(`div`, {
        className: `grid`,
        children: [
          (0, P.jsx)(I, {
            label: `Nome`,
            value: t.name,
            onChange: (e) => r(`name`, e),
          }),
          (0, P.jsx)(I, {
            label: `Preço comercial (€)`,
            type: `number`,
            value: t.priceEUR,
            onChange: (e) => r(`priceEUR`, Number(e)),
          }),
          (0, P.jsx)(jt, {
            label: `Link da logo (Drive)`,
            value: t.logoUrl,
            onChange: (e) => r(`logoUrl`, e),
          }),
          (0, P.jsx)(jt, {
            label: `Link da capa (Drive)`,
            value: t.coverUrl,
            onChange: (e) => r(`coverUrl`, e),
          }),
          (0, P.jsx)(jt, {
            label: `Link do arquivo ou entregável`,
            value: t.deliverableUrl,
            onChange: (e) => r(`deliverableUrl`, e),
          }),
          (0, P.jsx)(jt, {
            label: `Link do cadastro na Hotmart`,
            value: t.hotmartUrl,
            onChange: (e) => r(`hotmartUrl`, e),
          }),
        ],
      }),
      (0, P.jsx)(I, {
        label: `Descrição (${t.description.length} caracteres)`,
        area: !0,
        value: t.description,
        onChange: (e) => r(`description`, e),
      }),
      (0, P.jsx)(L, {
        items: O,
        value: t.checks,
        onChange: (e) => r(`checks`, e),
      }),
    ],
  });
}
function Wt({ p: e }) {
  let { repo: t, refresh: n } = F(),
    [r, i, a] = At(e),
    [o, s] = (0, v.useState)(``),
    c = r.offer,
    l = (e) => i((t) => ({ ...t, offer: e(t.offer) }));
  return (0, P.jsxs)(P.Fragment, {
    children: [
      (0, P.jsx)(V, {
        title: `Produto principal`,
        it: c.main,
        set: (e) => l((t) => ({ ...t, main: e })),
      }),
      (0, P.jsx)(V, {
        title: `Order bump 01`,
        it: c.bump1,
        set: (e) => l((t) => ({ ...t, bump1: e })),
      }),
      (0, P.jsx)(V, {
        title: `Order bump 02`,
        it: c.bump2,
        set: (e) => l((t) => ({ ...t, bump2: e })),
      }),
      (0, P.jsxs)(`section`, {
        className: `card`,
        children: [
          (0, P.jsx)(`h2`, { children: `Checkout` }),
          (0, P.jsx)(jt, {
            label: `Link definitivo do checkout Hotmart`,
            value: c.checkoutUrl,
            onChange: (e) => l((t) => ({ ...t, checkoutUrl: e })),
          }),
          (0, P.jsx)(L, {
            items: Te,
            value: c.checkoutChecks,
            onChange: (e) => l((t) => ({ ...t, checkoutChecks: e })),
          }),
        ],
      }),
      (0, P.jsx)(Nt, {
        dirty: a,
        msg: o,
        onSave: async () => {
          (await t.put(`products`, r), await n(), s(`Salvo.`));
        },
      }),
    ],
  });
}
var Gt = new TextEncoder(),
  Kt = new TextDecoder(),
  qt = (e) =>
    btoa(
      String.fromCharCode(
        ...new Uint8Array(e instanceof Uint8Array ? e : new Uint8Array(e)),
      ),
    ),
  Jt = (e) => Uint8Array.from(atob(e), (e) => e.charCodeAt(0));
async function Yt(e, t) {
  let n = await crypto.subtle.importKey(`raw`, Gt.encode(e), `PBKDF2`, !1, [
    `deriveKey`,
  ]);
  return crypto.subtle.deriveKey(
    { name: `PBKDF2`, salt: t, iterations: 31e4, hash: `SHA-256` },
    n,
    { name: `AES-GCM`, length: 256 },
    !1,
    [`encrypt`, `decrypt`],
  );
}
async function Xt(e, t) {
  if (!t) throw Error(`Frase-senha obrigatória`);
  let n = crypto.getRandomValues(new Uint8Array(16)),
    r = crypto.getRandomValues(new Uint8Array(12)),
    i = await crypto.subtle.encrypt(
      { name: `AES-GCM`, iv: r },
      await Yt(t, n),
      Gt.encode(e),
    );
  return { v: 1, salt: qt(n), iv: qt(r), data: qt(i) };
}
async function Zt(e, t) {
  try {
    let n = await crypto.subtle.decrypt(
      { name: `AES-GCM`, iv: Jt(e.iv) },
      await Yt(t, Jt(e.salt)),
      Jt(e.data),
    );
    return Kt.decode(n);
  } catch {
    throw Error(`Frase-senha incorreta ou dados corrompidos`);
  }
}
async function Qt(e) {
  let t = await crypto.subtle.digest(`SHA-256`, Gt.encode(e));
  return [...new Uint8Array(t)]
    .map((e) => e.toString(16).padStart(2, `0`))
    .join(``);
}
function $t() {
  let { data: e, pass: t, setPass: n } = F(),
    [r, i] = (0, v.useState)(``),
    [a, o] = (0, v.useState)(``);
  async function s() {
    let t = e.secrets[0];
    if (t)
      try {
        await Zt(t.blob, r);
      } catch (e) {
        o(e.message);
        return;
      }
    (n(r), i(``), o(``));
  }
  return t
    ? (0, P.jsxs)(`div`, {
        className: `row`,
        children: [
          (0, P.jsx)(`span`, {
            className: `chip aprovado`,
            children: `Frase-senha ativa nesta sessão`,
          }),
          (0, P.jsx)(`button`, {
            className: `link`,
            onClick: () => n(``),
            children: `Bloquear`,
          }),
        ],
      })
    : (0, P.jsxs)(`div`, {
        className: `row`,
        children: [
          (0, P.jsx)(`input`, {
            type: `password`,
            placeholder: `Frase-senha (não é gravada)`,
            value: r,
            onChange: (e) => i(e.target.value),
            "aria-label": `Frase-senha`,
          }),
          (0, P.jsx)(`button`, {
            className: `btn sm`,
            disabled: !r,
            onClick: s,
            children: `Desbloquear`,
          }),
          (0, P.jsx)(`span`, {
            className: `muted`,
            children:
              a ||
              `Necessária para salvar ou ver tokens. Se esquecer, os tokens não podem ser recuperados.`,
          }),
        ],
      });
}
function en({ secretId: e, label: t }) {
  let { repo: n, data: r, refresh: i, pass: a } = F(),
    o = r.secrets.find((t) => t.id === e),
    [s, c] = (0, v.useState)(``),
    [l, u] = (0, v.useState)(!1),
    [d, f] = (0, v.useState)(!1),
    [p, m] = (0, v.useState)(!1),
    [h, g] = (0, v.useState)(``),
    _ = !o || p,
    y = () => (a ? !0 : (g(`Informe a frase-senha acima.`), !1));
  return (0, P.jsxs)(Dt, {
    label: `${t} (protegido)`,
    children: [
      (0, P.jsxs)(`div`, {
        className: `urlrow`,
        children: [
          (0, P.jsx)(`input`, {
            type: l ? `text` : `password`,
            value: s,
            readOnly: !_,
            autoComplete: `off`,
            placeholder:
              o && !d ? `Salvo e cifrado. Clique em Carregar.` : `Cole o token`,
            onChange: (e) => c(e.target.value),
          }),
          (0, P.jsxs)(`span`, {
            className: `row`,
            children: [
              o &&
                !d &&
                (0, P.jsx)(`button`, {
                  className: `link`,
                  onClick: async () => {
                    if (y())
                      try {
                        (c(await Zt(o.blob, a)), f(!0), g(``));
                      } catch (e) {
                        g(e.message);
                      }
                  },
                  children: `Carregar`,
                }),
              _ &&
                (0, P.jsx)(`button`, {
                  className: `link`,
                  onClick: async () => {
                    try {
                      c(await navigator.clipboard.readText());
                    } catch {
                      g(`Não foi possível ler a área de transferência.`);
                    }
                  },
                  children: `Colar`,
                }),
              (0, P.jsx)(`button`, {
                className: `link`,
                onClick: () => u(!l),
                children: l ? `Ocultar` : `Mostrar`,
              }),
              (0, P.jsx)(`button`, {
                className: `link`,
                disabled: !s,
                onClick: () => navigator.clipboard.writeText(s),
                children: `Copiar`,
              }),
              o &&
                d &&
                !p &&
                (0, P.jsx)(`button`, {
                  className: `link`,
                  onClick: () => m(!0),
                  children: `Editar`,
                }),
              _ &&
                (0, P.jsx)(`button`, {
                  className: `link`,
                  disabled: !s,
                  onClick: async () => {
                    y() &&
                      (await n.put(`secrets`, { id: e, blob: await Xt(s, a) }),
                      await i(),
                      m(!1),
                      f(!0),
                      u(!1),
                      g(`Salvo cifrado.`));
                  },
                  children: `Salvar`,
                }),
              o &&
                (0, P.jsx)(`button`, {
                  className: `link danger`,
                  onClick: async () => {
                    kt(`este token`) &&
                      (await n.remove(`secrets`, e), c(``), f(!1), await i());
                  },
                  children: `Remover`,
                }),
            ],
          }),
        ],
      }),
      h && (0, P.jsx)(`small`, { className: `muted`, children: h }),
    ],
  });
}
function tn({ p: e }) {
  let { repo: t, data: n, refresh: r } = F(),
    [i, a, o] = At(e),
    [s, c] = (0, v.useState)(``),
    l = i.tracking,
    u = (e, t) => a((n) => ({ ...n, tracking: { ...n.tracking, [e]: t } }));
  return (0, P.jsxs)(P.Fragment, {
    children: [
      (0, P.jsxs)(`section`, {
        className: `card`,
        children: [
          (0, P.jsx)(`p`, {
            className: `muted`,
            children: `BM, conta de anúncios, pixel e cartão ficam em Onde roda, no topo do produto.`,
          }),
          (0, P.jsxs)(`div`, {
            className: `grid`,
            children: [
              (0, P.jsx)(I, {
                label: `Página do Facebook, nome`,
                value: l.fbPageName,
                onChange: (e) => u(`fbPageName`, e),
              }),
              (0, P.jsx)(jt, {
                label: `Página do Facebook, link`,
                value: l.fbPageUrl,
                onChange: (e) => u(`fbPageUrl`, e),
              }),
              (0, P.jsx)(I, {
                label: `Instagram, nome`,
                value: l.igName,
                onChange: (e) => u(`igName`, e),
              }),
              (0, P.jsx)(jt, {
                label: `Instagram, link`,
                value: l.igUrl,
                onChange: (e) => u(`igUrl`, e),
              }),
              (0, P.jsx)(I, {
                label: `Dados da UTMify (sem token)`,
                value: l.utmifyData,
                onChange: (e) => u(`utmifyData`, e),
              }),
              (0, P.jsx)(jt, {
                label: `Documentação dos parâmetros UTM e script`,
                value: l.utmDocsUrl,
                onChange: (e) => u(`utmDocsUrl`, e),
              }),
              (0, P.jsx)(Dt, {
                label: `Checkout (da etapa anterior)`,
                children: (0, P.jsxs)(`div`, {
                  className: `urlrow`,
                  children: [
                    (0, P.jsx)(`input`, {
                      readOnly: !0,
                      value: e.offer.checkoutUrl,
                      placeholder: `Defina em Oferta e checkout`,
                    }),
                    (0, P.jsx)(Et, { url: e.offer.checkoutUrl }),
                  ],
                }),
              }),
              (0, P.jsx)(Dt, {
                label: `Rastreamento no checkout`,
                children: (0, P.jsxs)(`select`, {
                  value: l.checkoutState,
                  onChange: (e) => u(`checkoutState`, e.target.value),
                  children: [
                    (0, P.jsx)(`option`, { children: `pendente` }),
                    (0, P.jsx)(`option`, { children: `em andamento` }),
                    (0, P.jsx)(`option`, { children: `configurado` }),
                  ],
                }),
              }),
            ],
          }),
          (0, P.jsx)(`div`, {
            className: `row checks`,
            children: [
              [`pageView`, `PageView testado`],
              [`initiateCheckout`, `InitiateCheckout testado`],
              [`purchase`, `Purchase testado`],
            ].map(([e, t]) =>
              (0, P.jsxs)(
                `label`,
                {
                  children: [
                    (0, P.jsx)(`input`, {
                      type: `checkbox`,
                      checked: l.events[e],
                      onChange: (t) =>
                        u(`events`, { ...l.events, [e]: t.target.checked }),
                    }),
                    ` `,
                    t,
                  ],
                },
                e,
              ),
            ),
          }),
          (0, P.jsx)(I, {
            label: `Observações`,
            area: !0,
            value: l.notes,
            onChange: (e) => u(`notes`, e),
          }),
          (0, P.jsx)(Nt, {
            dirty: o,
            msg: s,
            onSave: async () => {
              (await t.put(`products`, i), await r(), c(`Salvo.`));
            },
          }),
        ],
      }),
      (0, P.jsxs)(`section`, {
        className: `card`,
        children: [
          (0, P.jsx)(`h2`, { children: `Tokens` }),
          (0, P.jsx)(`p`, {
            className: `muted`,
            children: `Cifrados com sua frase-senha antes de gravar. Não aparecem em cards, listas, logs nem no backup em texto puro.`,
          }),
          (0, P.jsx)(en, {
            secretId: `${e.id}:meta-capi`,
            label: `Token Meta CAPI`,
          }),
          (0, P.jsx)(en, { secretId: `${e.id}:utmify`, label: `Token UTMify` }),
        ],
      }),
    ],
  });
}
function nn({ p: e }) {
  let { repo: t, data: n, refresh: r } = F(),
    i = n.links.filter((t) => t.productId === e.id),
    [a, o] = (0, v.useState)(null),
    [s, c] = (0, v.useState)(``),
    [l, u] = (0, v.useState)(``),
    [d, f] = (0, v.useState)(``),
    [p, m] = (0, v.useState)(``),
    [h, g] = (0, v.useState)(`3`),
    _ = n.assets.filter((e) => e.kind === `account`),
    y = (e) => n.assets.find((t) => t.id === _.find((t) => t.id === e)?.bmId),
    b = n.assets.filter(
      (e) => e.kind === `bm` && (!e.closedAt || e.id === a?.bmId),
    ),
    x = n.assets.find((e) => e.id === a?.bmId),
    S = x ? We(x, n.assets) : void 0,
    ee = () => ({
      id: de(),
      productId: e.id,
      accountId: ``,
      pixelName: ``,
      pixelId: ``,
      startDate: ``,
      snapshots: [],
      createdAt: ``,
      bmId: ``,
    }),
    te = async (e) => {
      try {
        (c(``), await e(), await r());
      } catch (e) {
        c(e.message);
      }
    },
    C = () => {
      (u(``), f(``), m(``), g(`3`));
    };
  return (0, P.jsxs)(`section`, {
    className: `card whereruns`,
    children: [
      (0, P.jsxs)(`div`, {
        className: `top`,
        children: [
          (0, P.jsx)(`h2`, { children: `Onde roda` }),
          (0, P.jsx)(`button`, {
            className: `btn sm`,
            onClick: () => {
              (c(``), C(), o(ee()));
            },
            children: `Adicionar vínculo`,
          }),
        ],
      }),
      i.length === 0 &&
        !a &&
        (0, P.jsx)(`p`, {
          className: `muted`,
          children: `Este produto ainda não tem BM, conta de anúncios e cartão. Clique em Adicionar vínculo. O mesmo produto pode rodar em mais de uma BM e conta.`,
        }),
      i.length > 0 &&
        (0, P.jsx)(`div`, {
          className: `scroll`,
          children: (0, P.jsxs)(`table`, {
            className: `tasks plain`,
            children: [
              (0, P.jsx)(`thead`, {
                children: (0, P.jsxs)(`tr`, {
                  children: [
                    (0, P.jsx)(`th`, { children: `BM` }),
                    (0, P.jsx)(`th`, { children: `Conta de anúncios` }),
                    (0, P.jsx)(`th`, { children: `Pixel` }),
                    (0, P.jsx)(`th`, { children: `Cartão` }),
                    (0, P.jsx)(`th`, { children: `Início` }),
                    (0, P.jsx)(`th`, { children: `Observação` }),
                    (0, P.jsx)(`th`, {}),
                  ],
                }),
              }),
              (0, P.jsx)(`tbody`, {
                children: i.map((e) => {
                  let i = _.find((t) => t.id === e.accountId),
                    a = y(e.accountId),
                    s = n.assets.find((t) => t.id === e.cardId);
                  return (0, P.jsxs)(
                    `tr`,
                    {
                      children: [
                        (0, P.jsxs)(`td`, {
                          children: [
                            a?.name ?? `—`,
                            a?.closedAt &&
                              (0, P.jsx)(`span`, {
                                className: `muted`,
                                children: ` (encerrada)`,
                              }),
                          ],
                        }),
                        (0, P.jsx)(`td`, {
                          children: i
                            ? (0, P.jsx)(rn, { acc: i, locked: !!a?.closedAt })
                            : `Conta removida`,
                        }),
                        (0, P.jsx)(`td`, {
                          children:
                            e.pixelId || e.pixelName
                              ? `${e.pixelName || `Pixel`} (${e.pixelId || `sem ID`})`
                              : (0, P.jsx)(`span`, {
                                  className: `muted`,
                                  children: `Pixel não definido`,
                                }),
                        }),
                        (0, P.jsx)(`td`, {
                          children:
                            s?.name ??
                            (0, P.jsx)(`span`, {
                              className: `muted`,
                              children: `—`,
                            }),
                        }),
                        (0, P.jsx)(`td`, { children: R(e.startDate) }),
                        (0, P.jsx)(`td`, {
                          className: `note`,
                          children: e.note || `—`,
                        }),
                        (0, P.jsx)(`td`, {
                          children: (0, P.jsxs)(`div`, {
                            className: `row`,
                            children: [
                              (0, P.jsx)(`button`, {
                                className: `link`,
                                onClick: () => {
                                  (c(``),
                                    C(),
                                    o({ ...e, bmId: i?.bmId ?? `` }));
                                },
                                children: `Editar`,
                              }),
                              (0, P.jsx)(`button`, {
                                className: `link danger`,
                                onClick: async () => {
                                  kt(
                                    `este vínculo e o histórico de valores dele`,
                                  ) && (await gt(t, e.id), await r());
                                },
                                children: `Remover`,
                              }),
                            ],
                          }),
                        }),
                      ],
                    },
                    e.id,
                  );
                }),
              }),
            ],
          }),
        }),
      [...new Set(i.map((e) => y(e.accountId)?.id).filter(Boolean))].map((e) =>
        (0, P.jsx)(on, { bm: n.assets.find((t) => t.id === e) }, e),
      ),
      a &&
        (0, P.jsxs)(`div`, {
          className: `card form`,
          children: [
            (0, P.jsxs)(`div`, {
              className: `grid`,
              children: [
                (0, P.jsx)(Dt, {
                  label: `BM`,
                  children: (0, P.jsxs)(`select`, {
                    value: a.bmId,
                    "aria-label": `BM`,
                    onChange: (e) =>
                      o({ ...a, bmId: e.target.value, accountId: `` }),
                    children: [
                      (0, P.jsx)(`option`, {
                        value: ``,
                        children: `Selecionar`,
                      }),
                      b.map((e) =>
                        (0, P.jsxs)(
                          `option`,
                          {
                            value: e.id,
                            children: [
                              e.name,
                              ` (`,
                              We(e, n.assets).used,
                              `/`,
                              We(e, n.assets).limit,
                              `)`,
                            ],
                          },
                          e.id,
                        ),
                      ),
                    ],
                  }),
                }),
                (0, P.jsx)(Dt, {
                  label: `Conta de anúncios`,
                  children: (0, P.jsxs)(`select`, {
                    value: a.accountId,
                    "aria-label": `Conta de anúncios`,
                    disabled: !a.bmId,
                    onChange: (e) => o({ ...a, accountId: e.target.value }),
                    children: [
                      (0, P.jsx)(`option`, {
                        value: ``,
                        children: a.bmId
                          ? `Selecionar`
                          : `Escolha a BM primeiro`,
                      }),
                      x &&
                        Ue(n.assets, x.id).map((e) =>
                          (0, P.jsxs)(
                            `option`,
                            {
                              value: e.id,
                              children: [
                                e.name,
                                e.disabled ? ` (desativada)` : ``,
                              ],
                            },
                            e.id,
                          ),
                        ),
                    ],
                  }),
                }),
                (0, P.jsx)(Dt, {
                  label: `Cartão (apelido)`,
                  children: (0, P.jsxs)(`select`, {
                    value: a.cardId ?? ``,
                    "aria-label": `Cartão`,
                    onChange: (e) =>
                      o({ ...a, cardId: e.target.value || void 0 }),
                    children: [
                      (0, P.jsx)(`option`, {
                        value: ``,
                        children: `Selecionar`,
                      }),
                      n.assets
                        .filter((e) => e.kind === `card`)
                        .map((e) =>
                          (0, P.jsx)(
                            `option`,
                            { value: e.id, children: e.name },
                            e.id,
                          ),
                        ),
                    ],
                  }),
                }),
                (0, P.jsx)(I, {
                  label: `Pixel, nome`,
                  value: a.pixelName,
                  onChange: (e) => o({ ...a, pixelName: e }),
                }),
                (0, P.jsx)(I, {
                  label: `Pixel, ID`,
                  value: a.pixelId,
                  onChange: (e) => o({ ...a, pixelId: e }),
                }),
                (0, P.jsx)(I, {
                  label: `Início da campanha`,
                  type: `date`,
                  value: a.startDate ?? ``,
                  onChange: (e) => o({ ...a, startDate: e || void 0 }),
                }),
                (0, P.jsx)(I, {
                  label: `Observação (perfil que está rodando)`,
                  area: !0,
                  value: a.note ?? ``,
                  onChange: (e) => o({ ...a, note: e }),
                }),
              ],
            }),
            (0, P.jsxs)(`div`, {
              className: `row`,
              children: [
                (0, P.jsx)(`button`, {
                  className: `link`,
                  onClick: () => u(l === `bm` ? `` : `bm`),
                  children: `Nova BM`,
                }),
                (0, P.jsxs)(`button`, {
                  className: `link`,
                  disabled: !a.bmId,
                  onClick: () => u(l === `conta` ? `` : `conta`),
                  children: [
                    `Nova conta nesta BM`,
                    S ? ` (${S.used}/${S.limit})` : ``,
                  ],
                }),
                (0, P.jsx)(`button`, {
                  className: `link`,
                  onClick: () => u(l === `cartao` ? `` : `cartao`),
                  children: `Novo cartão`,
                }),
                S?.full &&
                  (0, P.jsx)(`span`, {
                    className: `chip reprovado`,
                    children: `Limite atingido: não dá para criar mais contas nesta BM`,
                  }),
              ],
            }),
            l === `bm` &&
              (0, P.jsxs)(`div`, {
                className: `row`,
                children: [
                  (0, P.jsx)(`input`, {
                    placeholder: `Nome da BM`,
                    value: d,
                    onChange: (e) => f(e.target.value),
                    "aria-label": `Nome da nova BM`,
                  }),
                  (0, P.jsx)(`input`, {
                    placeholder: `ID da BM`,
                    value: p,
                    onChange: (e) => m(e.target.value),
                    "aria-label": `ID da nova BM`,
                  }),
                  (0, P.jsxs)(`label`, {
                    className: `row`,
                    children: [
                      `Limite de contas `,
                      (0, P.jsx)(`input`, {
                        type: `number`,
                        min: 1,
                        style: { width: 64 },
                        value: h,
                        onChange: (e) => g(e.target.value),
                        "aria-label": `Limite de contas da nova BM`,
                      }),
                    ],
                  }),
                  (0, P.jsx)(`button`, {
                    className: `btn sm`,
                    onClick: () =>
                      te(async () => {
                        let e = await yt(t, d, p, Number(h));
                        (o({ ...a, bmId: e, accountId: `` }), C());
                      }),
                    children: `Criar BM`,
                  }),
                ],
              }),
            l === `conta` &&
              (0, P.jsxs)(`div`, {
                className: `row`,
                children: [
                  (0, P.jsx)(`input`, {
                    placeholder: `Nome da conta`,
                    value: d,
                    onChange: (e) => f(e.target.value),
                    "aria-label": `Nome da nova conta`,
                  }),
                  (0, P.jsx)(`input`, {
                    placeholder: `ID da conta`,
                    value: p,
                    onChange: (e) => m(e.target.value),
                    "aria-label": `ID da nova conta`,
                  }),
                  (0, P.jsx)(`button`, {
                    className: `btn sm`,
                    disabled: !!S?.full,
                    onClick: () =>
                      te(async () => {
                        let e = await dt(t, a.bmId, d, p);
                        (o({ ...a, accountId: e }), C());
                      }),
                    children: `Criar conta`,
                  }),
                ],
              }),
            l === `cartao` &&
              (0, P.jsxs)(`div`, {
                className: `row`,
                children: [
                  (0, P.jsx)(`input`, {
                    placeholder: `Apelido do cartão (nunca o número)`,
                    value: d,
                    onChange: (e) => f(e.target.value),
                    "aria-label": `Apelido do novo cartão`,
                  }),
                  (0, P.jsx)(`button`, {
                    className: `btn sm`,
                    onClick: () =>
                      te(async () => {
                        let e = await bt(t, d);
                        (o({ ...a, cardId: e }), C());
                      }),
                    children: `Criar cartão`,
                  }),
                ],
              }),
            s &&
              (0, P.jsx)(`p`, {
                className: `verdict reprovado`,
                children:
                  s === `Limite atingido`
                    ? `Limite atingido: não dá para criar mais contas nesta BM.`
                    : s,
              }),
            (0, P.jsxs)(`div`, {
              className: `row`,
              children: [
                (0, P.jsx)(`button`, {
                  className: `btn sm`,
                  onClick: async () => {
                    try {
                      (await ht(t, a), o(null), c(``), await r());
                    } catch (e) {
                      c(e.message);
                    }
                  },
                  children: `Salvar vínculo`,
                }),
                (0, P.jsx)(`button`, {
                  className: `btn ghost sm`,
                  onClick: () => {
                    (o(null), C());
                  },
                  children: `Cancelar`,
                }),
              ],
            }),
          ],
        }),
    ],
  });
}
function rn({ acc: e, locked: t }) {
  let { repo: n, refresh: r } = F(),
    [i, a, o] = At({ note: e.note ?? `` });
  return (0, P.jsxs)(`div`, {
    children: [
      (0, P.jsxs)(`div`, {
        className: `row`,
        style: { margin: 0 },
        children: [
          (0, P.jsx)(It, {
            ok: !e.disabled,
            title: e.disabled ? `Desativada` : `Ativa`,
          }),
          (0, P.jsx)(`b`, { children: e.name }),
          (0, P.jsxs)(`select`, {
            className: `stat ` + (e.disabled ? `st-stuck` : `st-done`),
            disabled: t,
            value: e.disabled ? `Desativada` : `Ativa`,
            "aria-label": `Status da conta ${e.name}`,
            onChange: async (t) => {
              (await n.put(`assets`, {
                ...e,
                disabled: t.target.value === `Desativada`,
              }),
                await r());
            },
            children: [
              (0, P.jsx)(`option`, { children: `Ativa` }),
              (0, P.jsx)(`option`, { children: `Desativada` }),
            ],
          }),
        ],
      }),
      (0, P.jsxs)(`div`, {
        className: `row`,
        style: { margin: `4px 0 0` },
        children: [
          (0, P.jsx)(`input`, {
            style: { minWidth: 180 },
            disabled: t,
            placeholder: `Observações (ex.: saldo de $37,21)`,
            value: i.note,
            "aria-label": `Observações da conta ${e.name}`,
            onChange: (e) => {
              let t = e.target.value;
              a(() => ({ note: t }));
            },
          }),
          (0, P.jsx)(Nt, {
            dirty: o,
            onSave: async () => {
              (await n.put(`assets`, { ...e, note: i.note }), await r());
            },
          }),
        ],
      }),
    ],
  });
}
function an({ bm: e }) {
  let { data: t } = F(),
    n = Ue(t.assets, e.id),
    { limit: r } = We(e, t.assets);
  return (0, P.jsxs)(`span`, {
    className: `slots`,
    "aria-label": `${n.length} de ${r} contas`,
    children: [
      n.map((e) => (0, P.jsx)(It, { ok: !e.disabled }, e.id)),
      Array.from({ length: Math.max(0, r - n.length) }, (e, t) =>
        (0, P.jsx)(`span`, { className: `dot2 free` }, t),
      ),
    ],
  });
}
function on({ bm: e }) {
  let { repo: t, data: n, refresh: r } = F(),
    i = We(e, n.assets),
    a = Ge(e, n.assets),
    o = !!e.closedAt,
    [s, c] = (0, v.useState)(String(i.limit)),
    [l, u] = (0, v.useState)(``),
    d = async (e) => {
      try {
        (u(``), await e(), await r());
      } catch (e) {
        u(e.message);
      }
    },
    f = new Set(
      n.links
        .filter(
          (t) => n.assets.find((e) => e.id === t.accountId)?.bmId === e.id,
        )
        .map((e) => e.productId),
    ).size;
  return (0, P.jsxs)(`div`, {
    className:
      `bmmini ` +
      (o
        ? `closed`
        : i.full
          ? `full`
          : a === `Sem contas ativas`
            ? `warn`
            : ``),
    children: [
      (0, P.jsxs)(`div`, {
        className: `row`,
        style: { margin: 0 },
        children: [
          (0, P.jsxs)(`b`, { children: [`BM `, e.name] }),
          (0, P.jsxs)(`span`, {
            className: `muted`,
            children: [`ID `, e.externalId || `—`],
          }),
          (0, P.jsxs)(`span`, {
            className: `chip`,
            children: [i.used, `/`, i.limit, ` contas`],
          }),
          (0, P.jsx)(an, { bm: e }),
          (0, P.jsxs)(`span`, {
            className: `muted`,
            children: [f, ` produto(s) nesta BM`],
          }),
        ],
      }),
      o &&
        (0, P.jsxs)(`div`, {
          className: `banner gray`,
          children: [
            `BM encerrada em `,
            R(e.closedAt),
            `. Os produtos não foram alterados.`,
          ],
        }),
      !o &&
        i.full &&
        (0, P.jsx)(`div`, {
          className: `banner red`,
          children: `Limite atingido: não dá para criar mais contas nesta BM`,
        }),
      !o &&
        a === `Sem contas ativas` &&
        (0, P.jsx)(`div`, {
          className: `banner amber`,
          children: `Sem contas ativas, pronta para encerrar`,
        }),
      (0, P.jsxs)(`div`, {
        className: `row`,
        style: { margin: 0 },
        children: [
          !o &&
            (0, P.jsxs)(`label`, {
              className: `row`,
              children: [
                `Limite de contas `,
                (0, P.jsx)(`input`, {
                  type: `number`,
                  min: 1,
                  style: { width: 64 },
                  value: s,
                  onChange: (e) => c(e.target.value),
                  "aria-label": `Limite de contas de ${e.name}`,
                }),
                (0, P.jsx)(`button`, {
                  className: `link`,
                  disabled: Number(s) === i.limit,
                  onClick: () => d(() => mt(t, e.id, Number(s))),
                  children: `Salvar limite`,
                }),
              ],
            }),
          o
            ? (0, P.jsx)(`button`, {
                className: `btn ghost sm`,
                onClick: () => d(() => pt(t, e.id)),
                children: `Reabrir BM`,
              })
            : (0, P.jsx)(`button`, {
                className: `btn ghost sm`,
                onClick: () => {
                  window.confirm(
                    `Encerrar a BM "${e.name}"? Vale para todos os produtos dela, que não serão alterados. Você pode reabrir depois.`,
                  ) && d(() => ft(t, e.id));
                },
                children: `Encerrar BM`,
              }),
        ],
      }),
      l && (0, P.jsx)(`p`, { className: `verdict reprovado`, children: l }),
    ],
  });
}
var sn = (e) =>
    ({
      "Não iniciado": `st-none`,
      "Em andamento": `st-doing`,
      Travado: `st-stuck`,
      Concluído: `st-done`,
    })[e],
  cn = (e) =>
    e === `Pronto`
      ? `st-done`
      : e === `Travado`
        ? `st-stuck`
        : e === `Em construção`
          ? `st-doing`
          : `st-none`;
function ln({ go: e }) {
  let { data: t } = F(),
    [n, r] = (0, v.useState)(null),
    [i, a] = (0, v.useState)(`construcao`),
    [o, s] = (0, v.useState)(null),
    { repo: c, refresh: l, pendingOpen: u, requestOpen: d } = F();
  (0, v.useEffect)(() => {
    u && (r(u), d(null));
  }, [u, d]);
  let f = t.products.find((e) => e.id === n);
  if (f) return (0, P.jsx)(dn, { p: f, onBack: () => r(null) });
  let p = t.products.map(Fe),
    m = (e) => p.filter((t) => t === e).length,
    h = t.products.filter((e) => (Fe(e) === `Pronto`) == (i === `prontos`));
  return (0, P.jsxs)(P.Fragment, {
    children: [
      (0, P.jsx)(Mt, {
        title: `Produtos`,
        children: (0, P.jsxs)(`div`, {
          className: `row`,
          children: [
            (0, P.jsx)(`button`, {
              className: `btn ghost`,
              onClick: () => e(`mining`),
              children: `Ir para Mineração`,
            }),
            (0, P.jsx)(`button`, {
              className: `btn`,
              onClick: () => s({ name: ``, country: ``, language: `` }),
              children: `Novo produto`,
            }),
          ],
        }),
      }),
      o &&
        (0, P.jsxs)(`section`, {
          className: `card form`,
          children: [
            (0, P.jsx)(`h2`, { children: `Novo produto` }),
            (0, P.jsxs)(`div`, {
              className: `grid`,
              children: [
                (0, P.jsx)(I, {
                  label: `Nome do produto`,
                  value: o.name,
                  onChange: (e) => s({ ...o, name: e }),
                }),
                (0, P.jsx)(I, {
                  label: `País de destino`,
                  value: o.country,
                  onChange: (e) => s({ ...o, country: e }),
                }),
                (0, P.jsx)(I, {
                  label: `Idioma`,
                  value: o.language,
                  onChange: (e) => s({ ...o, language: e }),
                }),
              ],
            }),
            (0, P.jsxs)(`div`, {
              className: `row`,
              children: [
                (0, P.jsx)(`button`, {
                  className: `btn sm`,
                  disabled: !o.name.trim(),
                  onClick: async () => {
                    let e = _e({
                      name: o.name.trim(),
                      country: o.country.trim(),
                      language: o.language.trim(),
                    });
                    (await c.put(`products`, e),
                      await l(),
                      s(null),
                      a(`construcao`),
                      r(e.id));
                  },
                  children: `Criar e abrir checklist`,
                }),
                (0, P.jsx)(`button`, {
                  className: `btn ghost sm`,
                  onClick: () => s(null),
                  children: `Cancelar`,
                }),
              ],
            }),
          ],
        }),
      (0, P.jsxs)(`div`, {
        className: `sumcards`,
        children: [
          (0, P.jsxs)(`div`, {
            className: `sum blue`,
            children: [
              (0, P.jsx)(`b`, {
                children: m(`Em construção`) + m(`Não iniciado`),
              }),
              `Em construção`,
            ],
          }),
          (0, P.jsxs)(`div`, {
            className: `sum red`,
            children: [(0, P.jsx)(`b`, { children: m(`Travado`) }), `Travados`],
          }),
          (0, P.jsxs)(`div`, {
            className: `sum green`,
            children: [(0, P.jsx)(`b`, { children: m(`Pronto`) }), `Prontos`],
          }),
        ],
      }),
      (0, P.jsxs)(`div`, {
        className: `ptabs`,
        children: [
          (0, P.jsxs)(`button`, {
            className: `btn sm ` + (i === `construcao` ? `` : `ghost`),
            onClick: () => a(`construcao`),
            children: [
              `Em construção (`,
              p.filter((e) => e !== `Pronto`).length,
              `)`,
            ],
          }),
          (0, P.jsxs)(`button`, {
            className: `btn sm ` + (i === `prontos` ? `` : `ghost`),
            onClick: () => a(`prontos`),
            children: [`Prontos (`, m(`Pronto`), `)`],
          }),
        ],
      }),
      t.products.length === 0 &&
        (0, P.jsx)(`section`, {
          className: `card`,
          children: (0, P.jsx)(`p`, {
            className: `muted`,
            children: `Nenhum produto. Aprove um item na Mineração e clique em Iniciar produção, ou carregue os exemplos fictícios em Backups e configurações.`,
          }),
        }),
      t.products.length > 0 &&
        h.length === 0 &&
        (0, P.jsx)(`section`, {
          className: `card`,
          children: (0, P.jsx)(`p`, {
            className: `muted`,
            children:
              i === `prontos`
                ? `Nenhum produto pronto ainda. Quando todas as tarefas de um produto forem concluídas, ele aparece aqui.`
                : `Nenhum produto em construção.`,
          }),
        }),
      (0, P.jsx)(`div`, {
        className: `prodgrid`,
        children: h.map((e) =>
          (0, P.jsx)(un, { p: e, onOpen: () => r(e.id) }, e.id),
        ),
      }),
    ],
  });
}
function un({ p: e, onOpen: t }) {
  let { data: n } = F(),
    { done: r, total: i } = Pe(e),
    a = Fe(e),
    o = n.links.filter((t) => t.productId === e.id),
    s = Ve(e);
  return (0, P.jsxs)(`button`, {
    className: `prodcard`,
    onClick: t,
    "aria-label": `Abrir ${e.name}`,
    children: [
      (0, P.jsxs)(`div`, {
        className: `row`,
        style: { justifyContent: `space-between`, margin: 0 },
        children: [
          (0, P.jsx)(`b`, { className: `pname`, children: e.name }),
          (0, P.jsx)(`span`, { className: `pill ` + cn(a), children: a }),
        ],
      }),
      (0, P.jsxs)(`p`, {
        className: `muted`,
        children: [e.country || `País?`, ` · `, e.language || `Idioma?`],
      }),
      (0, P.jsx)(`div`, {
        className: `pbar wide`,
        children: (0, P.jsx)(`i`, {
          style: { width: `${i ? (r / i) * 100 : 0}%` },
        }),
      }),
      (0, P.jsxs)(`p`, {
        className: `muted`,
        children: [r, `/`, i, ` tarefas`],
      }),
      (0, P.jsxs)(`div`, {
        className: `pdates`,
        children: [
          (0, P.jsxs)(`span`, { children: [`Início: `, R(e.createdAt)] }),
          a === `Pronto`
            ? (0, P.jsxs)(`span`, { children: [`Pronto em: `, R(e.readyAt)] })
            : s &&
              (0, P.jsxs)(`span`, {
                className: s < Ot() ? `late` : ``,
                children: [`Próximo prazo: `, R(s)],
              }),
        ],
      }),
      a === `Pronto` &&
        (0, P.jsx)(`p`, {
          children: (0, P.jsx)(`span`, {
            className: `pill ` + (e.tracking.active ? `st-done` : `st-none`),
            children: e.tracking.active ? `Ativo e rodando` : `Inativo`,
          }),
        }),
      (0, P.jsxs)(`div`, {
        className: `where`,
        children: [
          o.length === 0
            ? (0, P.jsx)(`span`, {
                className: `muted`,
                children: `Sem BM e conta vinculadas`,
              })
            : o.slice(0, 2).map((e) => {
                let t = n.assets.find((t) => t.id === e.accountId),
                  r = n.assets.find((e) => e.id === t?.bmId);
                return (0, P.jsxs)(
                  `div`,
                  {
                    children: [
                      (0, P.jsx)(`span`, { className: `k`, children: `BM` }),
                      ` `,
                      r?.name ?? `—`,
                      ` `,
                      (0, P.jsx)(`br`, {}),
                      (0, P.jsx)(`span`, { className: `k`, children: `Conta` }),
                      ` `,
                      (0, P.jsx)(It, { ok: !t?.disabled }),
                      ` `,
                      t?.name ?? `—`,
                      ` `,
                      (0, P.jsx)(`br`, {}),
                      (0, P.jsx)(`span`, { className: `k`, children: `Pixel` }),
                      ` `,
                      e.pixelId || e.pixelName || `—`,
                    ],
                  },
                  e.id,
                );
              }),
          o.length > 2 &&
            (0, P.jsxs)(`span`, {
              className: `muted`,
              children: [`+`, o.length - 2, ` vínculos`],
            }),
        ],
      }),
    ],
  });
}
function dn({ p: e, onBack: t }) {
  let { repo: n, data: r, refresh: i } = F(),
    { done: a, total: o } = Pe(e),
    s = Fe(e),
    c = r.miningItems.find((t) => t.id === e.miningId),
    l = r.products.find((t) => t.id === e.sourceProductId),
    [u, d, f] = At({ name: e.name, country: e.country, language: e.language }),
    [p, m] = (0, v.useState)(``),
    [h, g] = (0, v.useState)(null);
  async function _() {
    let r = window.prompt(`País do novo produto`, ``);
    if (r === null) return;
    let a = window.prompt(`Idioma do novo produto`, ``);
    if (a === null) return;
    let o = _e({
      name: `${e.name} (${r || `novo`})`,
      country: r,
      language: a,
      miningId: e.miningId,
      sourceProductId: e.id,
      page: {
        ..._e({ name: `` }).page,
        htmlSourceUrl: e.page.htmlSourceUrl,
        version: e.page.version,
        deliverableSourceUrl: e.page.deliverableSourceUrl,
        bump1SourceUrl: e.page.bump1SourceUrl,
        bump2SourceUrl: e.page.bump2SourceUrl,
        originalLanguage: e.page.originalLanguage || e.language,
        destCountry: r,
      },
      creativesOriginalUrl: e.creativesOriginalUrl,
    });
    (await n.put(`products`, o), await i(), t());
  }
  async function y() {
    if (kt(`o produto "${e.name}", suas tarefas, vínculos e criativos`)) {
      for (let t of r.creatives.filter((t) => t.productId === e.id))
        await n.remove(`creatives`, t.id);
      for (let t of r.links.filter((t) => t.productId === e.id))
        await n.remove(`links`, t.id);
      for (let t of r.secrets.filter((t) => t.id.startsWith(e.id + `:`)))
        await n.remove(`secrets`, t.id);
      for (let t of r.domains.filter((t) => t.productIds.includes(e.id)))
        await n.put(`domains`, {
          ...t,
          productIds: t.productIds.filter((t) => t !== e.id),
        });
      for (let t of r.miningItems.filter((t) => t.productId === e.id))
        await n.put(`miningItems`, { ...t, productId: void 0 });
      (await n.remove(`products`, e.id), await i(), t());
    }
  }
  return (0, P.jsxs)(P.Fragment, {
    children: [
      (0, P.jsx)(Mt, {
        title: e.name,
        children: (0, P.jsx)(`button`, {
          className: `btn ghost`,
          onClick: t,
          children: `Voltar`,
        }),
      }),
      (0, P.jsxs)(`div`, {
        className: `row`,
        children: [
          (0, P.jsx)(`span`, { className: `pill ` + cn(s), children: s }),
          (0, P.jsxs)(`span`, {
            className: `muted`,
            children: [a, `/`, o, ` tarefas`],
          }),
          (0, P.jsxs)(`span`, {
            className: `muted`,
            children: [`Início: `, R(e.createdAt)],
          }),
          e.readyAt &&
            (0, P.jsxs)(`span`, {
              className: `muted`,
              children: [`Pronto em: `, R(e.readyAt)],
            }),
          (0, P.jsxs)(`label`, {
            className: `row`,
            children: [
              `Status do produto`,
              (0, P.jsxs)(`select`, {
                className:
                  `pill ` + (e.tracking.active ? `st-done` : `st-none`),
                value: e.tracking.active ? `Ativo` : `Inativo`,
                "aria-label": `Status do produto`,
                onChange: async (t) => {
                  (await n.put(`products`, {
                    ...e,
                    tracking: {
                      ...e.tracking,
                      active: t.target.value === `Ativo`,
                    },
                  }),
                    await i());
                },
                children: [
                  (0, P.jsx)(`option`, { children: `Ativo` }),
                  (0, P.jsx)(`option`, { children: `Inativo` }),
                ],
              }),
            ],
          }),
        ],
      }),
      (0, P.jsx)(Ut, { p: e }),
      (0, P.jsx)(nn, { p: e }),
      (0, P.jsxs)(`section`, {
        className: `card`,
        children: [
          (0, P.jsxs)(`div`, {
            className: `grid`,
            children: [
              (0, P.jsx)(I, {
                label: `Nome`,
                value: u.name,
                onChange: (e) => d((t) => ({ ...t, name: e })),
              }),
              (0, P.jsx)(I, {
                label: `País`,
                value: u.country,
                onChange: (e) => d((t) => ({ ...t, country: e })),
              }),
              (0, P.jsx)(I, {
                label: `Idioma`,
                value: u.language,
                onChange: (e) => d((t) => ({ ...t, language: e })),
              }),
            ],
          }),
          (0, P.jsx)(Nt, {
            dirty: f,
            msg: p,
            onSave: async () => {
              (await n.put(`products`, { ...e, ...u }), await i(), m(`Salvo.`));
            },
          }),
          (0, P.jsxs)(`div`, {
            className: `row`,
            children: [
              c &&
                (0, P.jsxs)(`span`, {
                  className: `muted`,
                  children: [
                    `Origem: mineração de `,
                    R(c.foundAt),
                    ` (`,
                    Ce(c).status,
                    `, `,
                    Ce(c).strength ?? `—`,
                    `)`,
                  ],
                }),
              l &&
                (0, P.jsxs)(`span`, {
                  className: `muted`,
                  children: [`Duplicado de: `, l.name],
                }),
            ],
          }),
        ],
      }),
      le.map((t) => (0, P.jsx)(fn, { p: e, group: t.key, openTask: g }, t.key)),
      (0, P.jsxs)(`div`, {
        className: `row`,
        children: [
          (0, P.jsx)(`button`, {
            className: `btn ghost sm`,
            onClick: _,
            children: `Duplicar para outro país ou idioma`,
          }),
          (0, P.jsx)(`button`, {
            className: `link danger`,
            onClick: y,
            children: `Excluir produto`,
          }),
        ],
      }),
      h && (0, P.jsx)(pn, { pid: e.id, tid: h, onClose: () => g(null) }),
    ],
  });
}
function fn({ p: e, group: t, openTask: n }) {
  let { repo: r, refresh: i } = F(),
    a = Me(e, t),
    o = Ie(e, t),
    s = le.find((e) => e.key === t).label,
    [c, l] = (0, v.useState)(null),
    [u, d] = (0, v.useState)(``),
    [f, p] = (0, v.useState)(!1),
    m = a.filter((e) => e.status === `Concluído`).length;
  async function h(t, n) {
    let a = await ot(r, e.id, t.id, n);
    (l(a.length ? { tid: t.id, missing: a } : null), await i());
  }
  return (0, P.jsxs)(`div`, {
    className: `group g-` + t,
    children: [
      (0, P.jsxs)(`button`, {
        className: `gbar`,
        "aria-expanded": !f,
        "aria-label": `${f ? `Expandir` : `Recolher`} ${s}`,
        onClick: () => p(!f),
        children: [
          (0, P.jsx)(`span`, { className: `caret`, children: f ? `▸` : `▾` }),
          (0, P.jsx)(`b`, { children: s }),
          (0, P.jsxs)(`span`, {
            className: `gcount`,
            children: [m, `/`, a.length],
          }),
          o &&
            (0, P.jsx)(`span`, {
              className: `glock`,
              title: `Você ainda pode consultar e preencher; só não dá para concluir antes do grupo anterior.`,
              children: `Aguardando grupo anterior`,
            }),
        ],
      }),
      !f &&
        (0, P.jsxs)(`div`, {
          className: `gbody`,
          children: [
            (0, P.jsx)(`div`, {
              className: `scroll`,
              children: (0, P.jsxs)(`table`, {
                className: `tasks`,
                children: [
                  (0, P.jsx)(`thead`, {
                    children: (0, P.jsxs)(`tr`, {
                      children: [
                        (0, P.jsx)(`th`, { children: `Tarefa` }),
                        (0, P.jsx)(`th`, { children: `Status` }),
                        (0, P.jsx)(`th`, { children: `Prazo` }),
                        (0, P.jsx)(`th`, { children: `Observação` }),
                      ],
                    }),
                  }),
                  (0, P.jsx)(`tbody`, {
                    children: a.map((t) =>
                      (0, P.jsxs)(P.Fragment, {
                        children: [
                          (0, P.jsxs)(
                            `tr`,
                            {
                              children: [
                                (0, P.jsx)(`td`, {
                                  children: (0, P.jsx)(`button`, {
                                    className: `link tlink`,
                                    onClick: () => n(t.id),
                                    children: t.title,
                                  }),
                                }),
                                (0, P.jsx)(`td`, {
                                  children: (0, P.jsx)(`select`, {
                                    className: `pill ` + sn(t.status),
                                    value: t.status,
                                    "aria-label": `Status de ${t.title}`,
                                    onChange: (e) => h(t, e.target.value),
                                    children: ue.map((e) =>
                                      (0, P.jsx)(`option`, { children: e }, e),
                                    ),
                                  }),
                                }),
                                (0, P.jsx)(`td`, {
                                  children: (0, P.jsx)(`input`, {
                                    type: `date`,
                                    className: Re(t, Ot()) ? `overdue` : ``,
                                    value: t.due ?? ``,
                                    "aria-label": `Prazo de ${t.title}`,
                                    onChange: async (n) => {
                                      (await st(r, e.id, t.id, {
                                        due: n.target.value || void 0,
                                      }),
                                        await i());
                                    },
                                  }),
                                }),
                                (0, P.jsx)(`td`, {
                                  className: `note`,
                                  children:
                                    t.note ||
                                    (0, P.jsx)(`span`, {
                                      className: `muted`,
                                      children: `—`,
                                    }),
                                }),
                              ],
                            },
                            t.id,
                          ),
                          c?.tid === t.id &&
                            (0, P.jsx)(
                              `tr`,
                              {
                                children: (0, P.jsx)(`td`, {
                                  colSpan: 4,
                                  children: (0, P.jsxs)(`div`, {
                                    className: `verdict reprovado`,
                                    children: [
                                      (0, P.jsx)(`b`, {
                                        children: `Não dá para concluir ainda:`,
                                      }),
                                      (0, P.jsx)(`ul`, {
                                        children: c.missing.map((e) =>
                                          (0, P.jsx)(`li`, { children: e }, e),
                                        ),
                                      }),
                                    ],
                                  }),
                                }),
                              },
                              t.id + `b`,
                            ),
                        ],
                      }),
                    ),
                  }),
                ],
              }),
            }),
            (0, P.jsxs)(`div`, {
              className: `row`,
              children: [
                (0, P.jsx)(`input`, {
                  placeholder: `Nova tarefa neste grupo`,
                  value: u,
                  onChange: (e) => d(e.target.value),
                  "aria-label": `Nova tarefa em ${s}`,
                }),
                (0, P.jsx)(`button`, {
                  className: `btn ghost sm`,
                  disabled: !u.trim(),
                  onClick: async () => {
                    (await ct(r, e.id, t, u), d(``), await i());
                  },
                  children: `Adicionar`,
                }),
              ],
            }),
          ],
        }),
    ],
  });
}
function pn({ pid: e, tid: t, onClose: n }) {
  let { repo: r, data: i, refresh: a } = F(),
    o = i.products.find((t) => t.id === e),
    s = o?.tasks.find((e) => e.id === t),
    [c, l, u] = At({
      title: s?.title ?? ``,
      due: s?.due ?? ``,
      note: s?.note ?? ``,
    }),
    [d, f] = (0, v.useState)([]);
  if (!o || !s) return null;
  let p = i.miningItems.find((e) => e.id === o.miningId);
  return (0, P.jsx)(`div`, {
    className: `overlay`,
    onClick: n,
    children: (0, P.jsxs)(`aside`, {
      className: `drawer`,
      role: `dialog`,
      "aria-label": `Tarefa ${s.title}`,
      onClick: (e) => e.stopPropagation(),
      children: [
        (0, P.jsxs)(`div`, {
          className: `top`,
          children: [
            (0, P.jsx)(`h2`, { children: s.title }),
            (0, P.jsx)(`button`, {
              className: `btn ghost sm`,
              onClick: n,
              children: `Fechar`,
            }),
          ],
        }),
        (0, P.jsxs)(`p`, {
          className: `muted`,
          children: [o.name, ` · `, le.find((e) => e.key === s.group).label],
        }),
        (0, P.jsxs)(`div`, {
          className: `grid`,
          children: [
            (0, P.jsxs)(`label`, {
              className: `field`,
              children: [
                (0, P.jsx)(`span`, { children: `Status` }),
                (0, P.jsx)(`select`, {
                  className: `pill ` + sn(s.status),
                  value: s.status,
                  onChange: async (e) => {
                    (f(await ot(r, o.id, s.id, e.target.value)), await a());
                  },
                  children: ue.map((e) =>
                    (0, P.jsx)(`option`, { children: e }, e),
                  ),
                }),
              ],
            }),
            (0, P.jsx)(I, {
              label: `Prazo`,
              type: `date`,
              value: c.due,
              onChange: (e) => l((t) => ({ ...t, due: e })),
            }),
          ],
        }),
        d.length > 0 &&
          (0, P.jsxs)(`div`, {
            className: `verdict reprovado`,
            children: [
              (0, P.jsx)(`b`, { children: `Não dá para concluir ainda:` }),
              (0, P.jsx)(`ul`, {
                children: d.map((e) => (0, P.jsx)(`li`, { children: e }, e)),
              }),
            ],
          }),
        s.custom &&
          (0, P.jsx)(I, {
            label: `Título`,
            value: c.title,
            onChange: (e) => l((t) => ({ ...t, title: e })),
          }),
        (0, P.jsx)(I, {
          label: `Observação`,
          area: !0,
          value: c.note,
          onChange: (e) => l((t) => ({ ...t, note: e })),
        }),
        (0, P.jsx)(Nt, {
          dirty: u,
          onSave: async () => {
            (await st(r, o.id, s.id, {
              title: c.title || s.title,
              due: c.due || void 0,
              note: c.note,
            }),
              await a());
          },
        }),
        s.custom &&
          (0, P.jsx)(`button`, {
            className: `link danger`,
            onClick: async () => {
              kt(`esta tarefa`) && (await lt(r, o.id, s.id), await a(), n());
            },
            children: `Excluir tarefa`,
          }),
        (0, P.jsx)(`hr`, {}),
        (0, P.jsxs)(`h3`, {
          children: [`Detalhes de `, le.find((e) => e.key === s.group).label],
        }),
        s.group === `mineracao` &&
          (p
            ? (0, P.jsxs)(`div`, {
                className: `card`,
                children: [
                  (0, P.jsxs)(`p`, {
                    children: [
                      `Encontrado em `,
                      R(p.foundAt),
                      ` · `,
                      p.audience,
                    ],
                  }),
                  (0, P.jsxs)(`p`, {
                    children: [
                      p.activeAds,
                      ` anúncios ativos, `,
                      p.daysRunning,
                      ` dias rodando, ticket R$ `,
                      p.ticketBRL.toFixed(2),
                    ],
                  }),
                  (0, P.jsxs)(`p`, {
                    children: [
                      Ce(p).status,
                      `, força: `,
                      Ce(p).strength ?? `—`,
                      `, destino: `,
                      Ce(p).destination,
                    ],
                  }),
                ],
              })
            : (0, P.jsx)(`p`, {
                className: `muted`,
                children: `Produto sem origem de mineração registrada.`,
              })),
        s.group === `oferta` && (0, P.jsx)(Wt, { p: o }),
        s.group === `rastreamento` &&
          (0, P.jsxs)(P.Fragment, {
            children: [
              (0, P.jsx)(nn, { p: o }),
              (0, P.jsx)(`div`, {
                className: `card`,
                children: (0, P.jsx)($t, {}),
              }),
              (0, P.jsx)(tn, { p: o }),
            ],
          }),
        s.group === `pagina` && (0, P.jsx)(B, { p: o }),
        s.group === `criativos` && (0, P.jsx)(Vt, { p: o }),
      ],
    }),
  });
}
async function mn(e) {
  let t = await e.snapshot();
  return {
    app: `sistema-infoprodutos`,
    schemaVersion: 4,
    exportedAt: new Date().toISOString(),
    checksum: await Qt(JSON.stringify(t)),
    data: t,
  };
}
async function hn(e) {
  let t;
  try {
    t = JSON.parse(e);
  } catch {
    throw Error(`Arquivo inválido: não é JSON`);
  }
  if (t?.app !== `sistema-infoprodutos`)
    throw Error(`Arquivo não pertence a este sistema`);
  if (typeof t.schemaVersion != `number` || t.schemaVersion > 4)
    throw Error(`Versão de esquema não suportada`);
  if (!t.data) throw Error(`Backup sem dados`);
  if ((await Qt(JSON.stringify(t.data))) !== t.checksum)
    throw Error(
      `Falha de integridade: o arquivo foi alterado ou está corrompido`,
    );
  for (let e of be) {
    t.data[e] === void 0 && t.schemaVersion < 4 && (t.data[e] = []);
    let n = t.data[e];
    if (!Array.isArray(n) || n.some((e) => typeof e?.id != `string`))
      throw Error(`Tabela inválida: ${e}`);
  }
  let n = JSON.stringify(t.data);
  if (/"(metaToken|utmifyToken|capiToken)"\s*:\s*"[^"]/.test(n))
    throw Error(`Backup contém token em texto puro e foi recusado`);
  return t;
}
async function gn(e, t) {
  let n = await hn(t);
  return (
    await e.replaceAll(n.data),
    await e.setMeta(`lastRestoreAt`, new Date().toISOString()),
    n
  );
}
async function _n(e) {
  await e.setMeta(`lastBackupAt`, new Date().toISOString());
}
function vn(e, t = new Date(), n = 7) {
  return !e || (t.getTime() - new Date(e).getTime()) / 864e5 > n;
}
var H = `demo-`,
  yn = (e, t) => {
    let n = new Date(e + `T00:00:00Z`);
    return (n.setUTCDate(n.getUTCDate() + t), n.toISOString().slice(0, 10));
  };
async function bn(e) {
  let t = new Date().toISOString().slice(0, 10),
    n = [
      {
        id: H + `bm`,
        kind: `bm`,
        name: `BM Exemplo (FICTÍCIO)`,
        externalId: `000000000000001`,
        accountLimit: 3,
      },
      {
        id: H + `acc1`,
        kind: `account`,
        name: `Conta 1 Exemplo (FICTÍCIO)`,
        externalId: `act_000000001`,
        bmId: H + `bm`,
        disabled: !1,
        note: ``,
      },
      {
        id: H + `acc2`,
        kind: `account`,
        name: `Conta 2 Exemplo (FICTÍCIO)`,
        externalId: `act_000000002`,
        bmId: H + `bm`,
        disabled: !0,
        note: `Desativada, ficou saldo de $37,21`,
      },
      {
        id: H + `bm2`,
        kind: `bm`,
        name: `BM Cheia (FICTÍCIO)`,
        externalId: `000000000000002`,
        accountLimit: 1,
      },
      {
        id: H + `acc3`,
        kind: `account`,
        name: `Conta 3 Exemplo (FICTÍCIO)`,
        externalId: `act_000000003`,
        bmId: H + `bm2`,
        disabled: !0,
        note: ``,
      },
      {
        id: H + `card`,
        kind: `card`,
        name: `Cartão Exemplo (FICTÍCIO)`,
        externalId: ``,
      },
    ],
    r = (e, t, n, r, i, a) => {
      let o = _e({
        id: H + e,
        name: `${t} (FICTÍCIO)`,
        country: n,
        language: r,
        miningId: H + `m1`,
        tracking: { ..._e({ name: `` }).tracking, active: a },
        page: {
          ..._e({ name: `` }).page,
          domainId: H + `dom`,
          publicUrl: `https://exemplo-ficticio.com/` + e,
          version: `V1`,
        },
      });
      return (
        (o.tasks = o.tasks.map((e) => ({
          ...e,
          status: i[e.key ?? ``] ?? e.status,
        }))),
        o
      );
    },
    i = `Concluído`,
    a = r(
      `pa`,
      `Produto A`,
      `Portugal`,
      `Português (PT)`,
      { "min.aprovado": i, "min.destino": i, "oferta.main": `Em andamento` },
      !0,
    );
  a.tasks = a.tasks.map((e) =>
    e.key === `oferta.main`
      ? { ...e, due: yn(t, 3), note: `Falta enviar a capa ao Drive` }
      : e,
  );
  let o = r(
    `pb`,
    `Produto B`,
    `Espanha`,
    `Espanhol`,
    { "min.aprovado": i, "min.destino": `Travado` },
    !1,
  );
  o.tasks = o.tasks.map((e) =>
    e.key === `min.destino`
      ? {
          ...e,
          due: yn(t, -2),
          note: `Aguardando pesquisa da biblioteca de anúncios`,
        }
      : e,
  );
  let s = [
      {
        id: H + `l1`,
        productId: a.id,
        accountId: H + `acc1`,
        pixelName: `Pixel A (FICTÍCIO)`,
        pixelId: `000000000000000`,
        cardId: H + `card`,
        startDate: yn(t, -6),
        createdAt: ``,
        snapshots: [
          { date: yn(t, -6), invested: 0, sales: 0 },
          { date: yn(t, -3), invested: 120, sales: 90 },
          {
            date: yn(t, -1),
            invested: 260,
            sales: 410.5,
            note: `Escalou o criativo 2`,
          },
        ],
      },
      {
        id: H + `l2`,
        productId: o.id,
        accountId: H + `acc2`,
        pixelName: `Pixel B (FICTÍCIO)`,
        pixelId: ``,
        cardId: H + `card`,
        startDate: yn(t, -4),
        createdAt: ``,
        snapshots: [{ date: yn(t, -4), invested: 80, sales: 0 }],
      },
      {
        id: H + `l3`,
        productId: a.id,
        accountId: H + `acc3`,
        pixelName: `Pixel A2 (FICTÍCIO)`,
        pixelId: `000000000000003`,
        startDate: yn(t, -10),
        createdAt: ``,
        snapshots: [{ date: yn(t, -8), invested: 50, sales: 20 }],
      },
    ],
    c = {
      id: H + `dom`,
      host: `exemplo-ficticio.com`,
      productIds: [a.id, o.id],
    },
    l = [
      {
        id: H + `m1`,
        foundAt: yn(t, -3),
        originalUrl: `https://exemplo.com/oferta-a`,
        audience: `Exemplo: professores (FICTÍCIO)`,
        ticketBRL: 27,
        activeAds: 3,
        daysRunning: 12,
        adLibraryUrl: `https://exemplo.com/biblioteca`,
        destCountry: `Portugal`,
        isVisual: !0,
        isNiche: !0,
        isLowTicket: !0,
        runsInDestination: `nao`,
        productId: a.id,
        createdAt: ``,
      },
      {
        id: H + `m2`,
        foundAt: yn(t, -1),
        originalUrl: `https://exemplo.com/oferta-b`,
        audience: `Exemplo: cozinheiros (FICTÍCIO)`,
        ticketBRL: 37,
        activeAds: 20,
        daysRunning: 9,
        adLibraryUrl: ``,
        destCountry: `Espanha`,
        isVisual: !1,
        isNiche: !0,
        isLowTicket: !0,
        runsInDestination: `pendente`,
        createdAt: ``,
      },
      {
        id: H + `m3`,
        foundAt: yn(t, -2),
        originalUrl: `https://exemplo.com/oferta-c`,
        audience: `Exemplo: costureiras (FICTÍCIO)`,
        ticketBRL: 29,
        activeAds: 2,
        daysRunning: 15,
        adLibraryUrl: ``,
        destCountry: `Itália`,
        isVisual: !0,
        isNiche: !1,
        isLowTicket: !0,
        runsInDestination: `pendente`,
        createdAt: ``,
      },
    ];
  for (let t of n) await e.put(`assets`, t);
  for (let t of [a, o]) await e.put(`products`, t);
  for (let t of s) await e.put(`links`, t);
  await e.put(`domains`, c);
  for (let t of l) await e.put(`miningItems`, t);
}
async function xn(e) {
  let t = new Set();
  for (let n of be)
    for (let r of await e.list(n)) {
      let i = r.id;
      i.startsWith(H) && (t.add(i), await e.remove(n, i));
    }
  for (let n of await e.list(`domains`))
    await e.put(`domains`, {
      ...n,
      productIds: n.productIds.filter((e) => !t.has(e)),
    });
}
function Sn() {
  let { repo: e, refresh: t, lastBackupAt: n } = F(),
    [r, i] = (0, v.useState)(``),
    a = (0, v.useRef)(null);
  async function o() {
    let n = await mn(e),
      r = URL.createObjectURL(
        new Blob([JSON.stringify(n, null, 2)], { type: `application/json` }),
      ),
      a = document.createElement(`a`);
    ((a.href = r),
      (a.download = `infoprodutos-${n.exportedAt.slice(0, 10)}.backup.json`),
      a.click(),
      URL.revokeObjectURL(r),
      await _n(e),
      await t(),
      i(`Backup exportado. Guarde o arquivo em um repositório privado.`));
  }
  async function s(n) {
    if (
      window.confirm(
        `Restaurar substitui TODOS os dados atuais pelos do arquivo. Continuar?`,
      )
    )
      try {
        let r = await gn(e, await n.text());
        (await t(),
          i(
            `Restaurado. Backup de ${new Date(r.exportedAt).toLocaleString(`pt-BR`)}.`,
          ));
      } catch (e) {
        i(`Erro: ` + e.message);
      }
  }
  return (0, P.jsxs)(P.Fragment, {
    children: [
      (0, P.jsx)(`header`, {
        className: `top`,
        children: (0, P.jsx)(`h1`, { children: `Backups e configurações` }),
      }),
      (0, P.jsxs)(`section`, {
        className: `card`,
        children: [
          (0, P.jsxs)(`p`, {
            className: vn(n) ? `verdict reprovado` : `muted`,
            children: [
              `Último backup: `,
              n ? new Date(n).toLocaleString(`pt-BR`) : `nunca`,
              vn(n) && ` (faça um backup agora)`,
            ],
          }),
          (0, P.jsxs)(`div`, {
            className: `row`,
            children: [
              (0, P.jsx)(`button`, {
                className: `btn`,
                onClick: o,
                children: `Exportar backup`,
              }),
              (0, P.jsx)(`button`, {
                className: `btn ghost`,
                onClick: () => a.current?.click(),
                children: `Importar backup`,
              }),
              (0, P.jsx)(`input`, {
                ref: a,
                type: `file`,
                accept: `application/json,.json`,
                hidden: !0,
                onChange: (e) => {
                  let t = e.target.files?.[0];
                  (t && s(t), (e.target.value = ``));
                },
              }),
            ],
          }),
          r && (0, P.jsx)(`p`, { children: r }),
        ],
      }),
      (0, P.jsxs)(`section`, {
        className: `card`,
        children: [
          (0, P.jsx)(`h2`, { children: `Dados de exemplo (fictícios)` }),
          (0, P.jsx)(`p`, {
            className: `muted`,
            children: `Servem só para testar. Todos levam o rótulo FICTÍCIO e podem ser removidos sem afetar seus dados reais.`,
          }),
          (0, P.jsxs)(`div`, {
            className: `row`,
            children: [
              (0, P.jsx)(`button`, {
                className: `btn ghost`,
                onClick: async () => {
                  (await bn(e), await t(), i(`Exemplos fictícios carregados.`));
                },
                children: `Carregar exemplos`,
              }),
              (0, P.jsx)(`button`, {
                className: `btn ghost`,
                onClick: async () => {
                  window.confirm(`Remover todos os dados de exemplo?`) &&
                    (await xn(e), await t(), i(`Exemplos removidos.`));
                },
                children: `Remover exemplos`,
              }),
            ],
          }),
        ],
      }),
      (0, P.jsxs)(`section`, {
        className: `card`,
        children: [
          (0, P.jsx)(`h2`, { children: `Limites desta versão` }),
          (0, P.jsxs)(`ul`, {
            children: [
              (0, P.jsx)(`li`, {
                children: `O GitHub Pages não oferece banco de dados na nuvem. Os dados ficam neste navegador.`,
              }),
              (0, P.jsx)(`li`, {
                children: `Os dados não sincronizam entre dispositivos.`,
              }),
              (0, P.jsx)(`li`, {
                children: `Limpar os dados do navegador apaga os registros se não houver backup.`,
              }),
              (0, P.jsx)(`li`, {
                children: `A interface publicada pode ser pública. Nenhum dado seu vai no código nem no repositório.`,
              }),
              (0, P.jsx)(`li`, {
                children: `Tokens são cifrados com sua frase-senha, que não é gravada. O backup leva apenas o texto cifrado. Sem a frase-senha eles não podem ser recuperados.`,
              }),
            ],
          }),
        ],
      }),
    ],
  });
}
var Cn = (e) =>
  e === null || !Number.isFinite(e)
    ? `—`
    : e.toLocaleString(`pt-BR`, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }) + `%`;
function wn({ go: e }) {
  let { data: t, lastBackupAt: n, ready: r, requestOpen: i } = F(),
    [a, o] = (0, v.useState)(`ativos`),
    [s, c] = (0, v.useState)(null),
    l = (e) => e.tracking.active,
    u = {
      ativos: t.products.filter(l).length,
      todos: t.products.length,
      inativos: t.products.filter((e) => !l(e)).length,
    },
    d = t.products
      .filter((e) => a === `todos` || (a === `ativos`) === l(e))
      .map((e) => {
        let n = t.links.filter((t) => t.productId === e.id);
        return { p: e, links: n, t: Ye(n) };
      }),
    f = d.reduce(
      (e, t) => ({
        invested: e.invested + t.t.invested,
        sales: e.sales + t.t.sales,
      }),
      { invested: 0, sales: 0 },
    ),
    p = it(t.products, t.assets, t.links, Ot(), t.domains);
  r &&
    vn(n) &&
    p.push(
      n ? `Backup vencido. Exporte um novo.` : `Nenhum backup feito ainda.`,
    );
  let m = Xe(f),
    h =
      a === `ativos`
        ? `Produtos ativos`
        : a === `inativos`
          ? `Produtos inativos`
          : `Todos os produtos`;
  return (0, P.jsxs)(P.Fragment, {
    children: [
      (0, P.jsx)(Mt, {
        title: `Dashboard`,
        children: (0, P.jsx)(`span`, {
          className: `muted`,
          children: new Date().toLocaleDateString(`pt-BR`, {
            dateStyle: `long`,
          }),
        }),
      }),
      (0, P.jsx)(`div`, {
        className: `ptabs`,
        children: [`ativos`, `todos`, `inativos`].map((e) =>
          (0, P.jsxs)(
            `button`,
            {
              className: `btn sm ` + (a === e ? `` : `ghost`),
              onClick: () => {
                (o(e), c(null));
              },
              children: [
                e === `ativos`
                  ? `Ativos`
                  : e === `todos`
                    ? `Todos os produtos`
                    : `Inativos`,
                ` (`,
                u[e],
                `)`,
              ],
            },
            e,
          ),
        ),
      }),
      (0, P.jsxs)(`div`, {
        className: `sumcards`,
        children: [
          (0, P.jsxs)(`div`, {
            className: `sum blue`,
            children: [(0, P.jsx)(`b`, { children: d.length }), h],
          }),
          (0, P.jsxs)(`div`, {
            className: `sum purple`,
            children: [
              (0, P.jsx)(`b`, { children: z(f.invested) }),
              `Investido`,
            ],
          }),
          (0, P.jsxs)(`div`, {
            className: `sum orange`,
            children: [
              (0, P.jsx)(`b`, { children: z(f.sales) }),
              `Faturamento (líquido)`,
            ],
          }),
          (0, P.jsxs)(`div`, {
            className: `sum ` + (m >= 0 ? `green` : `red`),
            children: [
              (0, P.jsx)(`b`, { children: z(m) }),
              `Resultado (ROI `,
              Cn(Qe(f)),
              `)`,
            ],
          }),
        ],
      }),
      (0, P.jsxs)(`div`, {
        className: `dash2`,
        children: [
          (0, P.jsxs)(`section`, {
            children: [
              t.products.length === 0 &&
                (0, P.jsxs)(`section`, {
                  className: `card`,
                  children: [
                    (0, P.jsx)(`p`, {
                      className: `muted`,
                      children: `Nenhum produto ainda.`,
                    }),
                    (0, P.jsx)(`button`, {
                      className: `btn`,
                      onClick: () => e(`mining`),
                      children: `Ir para Mineração`,
                    }),
                  ],
                }),
              t.products.length > 0 &&
                d.length === 0 &&
                (0, P.jsx)(`section`, {
                  className: `card`,
                  children: (0, P.jsx)(`p`, {
                    className: `muted`,
                    children:
                      a === `ativos`
                        ? `Nenhum produto ativo. Marque o status do produto como Ativo dentro do produto.`
                        : `Nenhum produto nesta lista.`,
                  }),
                }),
              (0, P.jsx)(`div`, {
                className: `dcards`,
                children: d.map(({ p: t, links: n, t: r }) =>
                  (0, P.jsx)(
                    Tn,
                    {
                      p: t,
                      links: n,
                      t: r,
                      open: s === t.id,
                      toggle: () => c(s === t.id ? null : t.id),
                      onOpenProduct: () => {
                        (i(t.id), e(`products`));
                      },
                      go: e,
                    },
                    t.id,
                  ),
                ),
              }),
            ],
          }),
          (0, P.jsx)(`aside`, {
            children: (0, P.jsxs)(`div`, {
              className: `card`,
              children: [
                (0, P.jsx)(`h2`, { children: `Alertas` }),
                p.length === 0
                  ? (0, P.jsx)(`p`, {
                      className: `muted`,
                      children: `Nenhum alerta.`,
                    })
                  : (0, P.jsx)(`ul`, {
                      children: p.map((e, t) =>
                        (0, P.jsx)(`li`, { children: e }, t),
                      ),
                    }),
              ],
            }),
          }),
        ],
      }),
      (0, P.jsx)(Pt, {
        title: `Domínios`,
        color: `#00c875`,
        defaultOpen: !1,
        children: (0, P.jsx)(Ht, {}),
      }),
    ],
  });
}
function Tn({
  p: e,
  links: t,
  t: n,
  open: r,
  toggle: i,
  onOpenProduct: a,
  go: o,
}) {
  let { data: s } = F(),
    c = Xe(n),
    l = et(t),
    u = j(t),
    d = e.tracking.active && (!l || tt(l, Ot()) >= 3),
    f = s.domains.find((t) => t.id === e.page.domainId);
  return (0, P.jsxs)(`article`, {
    className:
      `dcard lx-click ` +
      (e.tracking.active ? `on` : `off`) +
      (r ? ` wide` : ``),
    onClick: (ev) => {
      ev.target.closest(`button,input,select,textarea,a,label,.form`) || a();
    },
    children: [
      (0, P.jsxs)(`div`, {
        className: `row`,
        style: { justifyContent: `space-between`, margin: 0 },
        children: [
          (0, P.jsxs)(`div`, {
            children: [
              (0, P.jsx)(`b`, { className: `pname`, children: e.name }),
              (0, P.jsxs)(`div`, {
                className: `muted`,
                children: [
                  e.country || `País?`,
                  ` · `,
                  e.language || `Idioma?`,
                ],
              }),
            ],
          }),
          (0, P.jsx)(`span`, {
            className: `pill ` + (e.tracking.active ? `st-done` : `st-none`),
            children: e.tracking.active ? `Ativo` : `Inativo`,
          }),
        ],
      }),
      (0, P.jsxs)(`div`, {
        className: `kpis`,
        children: [
          (0, P.jsxs)(`div`, {
            children: [
              (0, P.jsx)(`span`, { className: `k`, children: `Investido` }),
              (0, P.jsx)(`b`, { children: z(n.invested) }),
            ],
          }),
          (0, P.jsxs)(`div`, {
            children: [
              (0, P.jsx)(`span`, { className: `k`, children: `Faturamento` }),
              (0, P.jsx)(`b`, { children: z(n.sales) }),
            ],
          }),
          (0, P.jsxs)(`div`, {
            children: [
              (0, P.jsx)(`span`, { className: `k`, children: `Resultado` }),
              (0, P.jsx)(`b`, {
                className: c < 0 ? `neg` : `pos`,
                children: z(c),
              }),
            ],
          }),
          (0, P.jsxs)(`div`, {
            children: [
              (0, P.jsx)(`span`, { className: `k`, children: `ROI` }),
              (0, P.jsx)(`b`, {
                className: c < 0 ? `neg` : `pos`,
                children: Cn(Qe(n)),
              }),
            ],
          }),
          (0, P.jsxs)(`div`, {
            children: [
              (0, P.jsx)(`span`, { className: `k`, children: `ROAS` }),
              (0, P.jsx)(`b`, { children: Ft(Ze(n)) }),
            ],
          }),
          (0, P.jsxs)(`div`, {
            children: [
              (0, P.jsx)(`span`, { className: `k`, children: `Margem` }),
              (0, P.jsx)(`b`, { children: Cn($e(n)) }),
            ],
          }),
        ],
      }),
      (0, P.jsx)(Lx_CardDates, { p: e, links: t }),
      (0, P.jsxs)(`div`, {
        className: `row`,
        children: [
          (0, P.jsx)(`button`, {
            className: `btn sm`,
            onClick: i,
            children: r ? `Fechar` : `Atualizar valores`,
          }),
          (0, P.jsx)(`button`, {
            className: `btn ghost sm`,
            onClick: a,
            children: `Abrir produto`,
          }),
        ],
      }),
      r && (0, P.jsx)(En, { p: e, links: t, go: o }),
    ],
  });
}
function En({ p: e, links: t, go: n }) {
  let { repo: r, data: i, refresh: a } = F(),
    [o, s] = (0, v.useState)(t[0]?.id ?? ``),
    [c, l] = (0, v.useState)(Ot()),
    [u, d] = (0, v.useState)(``),
    [f, p] = (0, v.useState)(``),
    [m, h] = (0, v.useState)(``),
    [g, _] = (0, v.useState)(``),
    y = t.find((e) => e.id === o);
  if (t.length === 0)
    return (0, P.jsxs)(`div`, {
      className: `card form`,
      children: [
        (0, P.jsx)(`p`, {
          className: `muted`,
          children: `Vincule o produto a uma conta de anúncios (em Onde roda, dentro do produto) para lançar valores.`,
        }),
        (0, P.jsx)(`button`, {
          className: `btn sm`,
          onClick: () => n(),
          children: `Abrir produto`,
        }),
      ],
    });
  let b = (e) => {
      let t = i.assets.find((t) => t.id === e.accountId);
      return `${i.assets.find((e) => e.id === t?.bmId)?.name ?? `Sem BM`} / ${t?.name ?? `Conta removida`}`;
    },
    x = y ? qe(y) : void 0;
  async function S() {
    try {
      (_(``),
        await _t(r, o, {
          date: c,
          invested: Number(u),
          sales: Number(f),
          note: m.trim() || void 0,
        }),
        d(``),
        p(``),
        h(``),
        await a());
    } catch (e) {
      _(e.message);
    }
  }
  return (0, P.jsxs)(`div`, {
    className: `card form`,
    children: [
      (0, P.jsxs)(`h3`, { children: [`Atualizar valores de `, e.name] }),
      (0, P.jsx)(`p`, {
        className: `muted`,
        children: `Informe o total acumulado até a data: quanto já foi investido e quanto já faturou desde o início. O sistema calcula sozinho o que mudou entre uma atualização e outra.`,
      }),
      (0, P.jsxs)(`div`, {
        className: `grid`,
        children: [
          t.length > 1 &&
            (0, P.jsxs)(`label`, {
              className: `field`,
              children: [
                (0, P.jsx)(`span`, { children: `Vínculo (BM e conta)` }),
                (0, P.jsx)(`select`, {
                  value: o,
                  onChange: (e) => s(e.target.value),
                  children: t.map((e) =>
                    (0, P.jsx)(`option`, { value: e.id, children: b(e) }, e.id),
                  ),
                }),
              ],
            }),
          (0, P.jsxs)(`label`, {
            className: `field`,
            children: [
              (0, P.jsx)(`span`, { children: `Data da atualização` }),
              (0, P.jsx)(`input`, {
                type: `date`,
                value: c,
                onChange: (e) => l(e.target.value),
              }),
            ],
          }),
          (0, P.jsxs)(`label`, {
            className: `field`,
            children: [
              (0, P.jsx)(`span`, {
                children: `Total investido até agora (R$)`,
              }),
              (0, P.jsx)(`input`, {
                type: `number`,
                min: 0,
                step: `0.01`,
                value: u,
                onChange: (e) => d(e.target.value),
              }),
            ],
          }),
          (0, P.jsxs)(`label`, {
            className: `field`,
            children: [
              (0, P.jsx)(`span`, {
                children: `Total de vendas até agora (R$ líquido)`,
              }),
              (0, P.jsx)(`input`, {
                type: `number`,
                min: 0,
                step: `0.01`,
                value: f,
                onChange: (e) => p(e.target.value),
              }),
            ],
          }),
          (0, P.jsxs)(`label`, {
            className: `field`,
            children: [
              (0, P.jsx)(`span`, { children: `Observação (opcional)` }),
              (0, P.jsx)(`input`, {
                value: m,
                onChange: (e) => h(e.target.value),
              }),
            ],
          }),
        ],
      }),
      x &&
        (0, P.jsxs)(`p`, {
          className: `muted`,
          children: [
            `Última atualização (`,
            R(x.date),
            `): investido `,
            z(x.invested),
            `, vendas `,
            z(x.sales),
            `.`,
          ],
        }),
      g && (0, P.jsx)(`p`, { className: `verdict reprovado`, children: g }),
      (0, P.jsx)(`button`, {
        className: `btn sm`,
        disabled: u === `` || f === ``,
        onClick: S,
        children: `Salvar atualização`,
      }),
      y &&
        y.snapshots.length > 0 &&
        (0, P.jsx)(`div`, {
          className: `scroll`,
          children: (0, P.jsxs)(`table`, {
            className: `tasks plain`,
            children: [
              (0, P.jsx)(`thead`, {
                children: (0, P.jsxs)(`tr`, {
                  children: [
                    (0, P.jsx)(`th`, { children: `Data` }),
                    (0, P.jsx)(`th`, { children: `Investido acumulado` }),
                    (0, P.jsx)(`th`, { children: `Vendas acumuladas` }),
                    (0, P.jsx)(`th`, { children: `Desde a anterior` }),
                    (0, P.jsx)(`th`, { children: `Obs.` }),
                    (0, P.jsx)(`th`, {}),
                  ],
                }),
              }),
              (0, P.jsx)(`tbody`, {
                children: [...nt(y)].reverse().map((e) =>
                  (0, P.jsxs)(
                    `tr`,
                    {
                      children: [
                        (0, P.jsx)(`td`, { children: R(e.date) }),
                        (0, P.jsx)(`td`, { children: z(e.invested) }),
                        (0, P.jsx)(`td`, { children: z(e.sales) }),
                        (0, P.jsx)(`td`, {
                          children: e.from
                            ? `${R(e.from)} a ${R(e.date)}: investiu ${z(e.dInvested)}, vendeu ${z(e.dSales)}`
                            : `Primeiro lançamento`,
                        }),
                        (0, P.jsx)(`td`, { children: e.note ?? `—` }),
                        (0, P.jsx)(`td`, {
                          children: (0, P.jsxs)(`div`, {
                            className: `row`,
                            children: [
                              (0, P.jsx)(`button`, {
                                className: `link`,
                                onClick: () => {
                                  (l(e.date),
                                    d(String(e.invested)),
                                    p(String(e.sales)),
                                    h(e.note ?? ``));
                                },
                                children: `Editar`,
                              }),
                              (0, P.jsx)(`button`, {
                                className: `link danger`,
                                onClick: async () => {
                                  kt(`o lançamento de ${R(e.date)}`) &&
                                    (await N(r, y.id, e.date), await a());
                                },
                                children: `Excluir`,
                              }),
                            ],
                          }),
                        }),
                      ],
                    },
                    e.date,
                  ),
                ),
              }),
            ],
          }),
        }),
    ],
  });
}
var Lx_F = P.Fragment;
var Lx_Jt = jt,
  Lx_Nn = nn,
  Lx_En = en,
  Lx_Fn = fn,
  Lx_Pn = pn,
  Lx_Pass = $t;
function Lx_h(t, p, ...c) {
  const props = { ...(p || {}) };
  const kids = c.flat().filter((x) => x !== void 0);
  if (kids.length === 1) props.children = kids[0];
  else if (kids.length > 1) props.children = kids;
  const key = props.key;
  delete props.key;
  return key === void 0 ? (0, P.jsx)(t, props) : (0, P.jsx)(t, props, key);
}
function Lx_Copy({ value }) {
  const [ok, setOk] = (0, v.useState)(false);
  return Lx_h(
    "button",
    {
      type: "button",
      className: "link",
      disabled: !value,
      onClick: async () => {
        await navigator.clipboard.writeText(value);
        setOk(true);
        setTimeout(() => setOk(false), 1200);
      },
    },
    ok ? "Copiado" : "Copiar",
  );
}
function Lx_Area({ label, value, onChange, placeholder }) {
  return Lx_h(
    Dt,
    { label },
    Lx_h(
      "div",
      { className: "lx-area" },
      Lx_h("textarea", {
        rows: 3,
        value,
        placeholder: placeholder || "",
        onChange: (e) => onChange(e.target.value),
      }),
      Lx_h(Lx_Copy, { value }),
    ),
  );
}
const Lx_item = (o) => ({
  name: o?.name ?? "",
  description: o?.description ?? "",
  priceEUR: o?.priceEUR ?? 0,
  hotmartUrl: o?.hotmartUrl ?? "",
  materialsUrl: o?.materialsUrl ?? "",
});
function Lx_draftOf(p) {
  return {
    name: p.name ?? "",
    country: p.country ?? "",
    language: p.language ?? "",
    currency: p.currency || "EUR",
    main: Lx_item(p.offer.main),
    bump1: Lx_item(p.offer.bump1),
    bump2: Lx_item(p.offer.bump2),
    bump3: Lx_item(p.offer.bump3),
    publicUrl: p.page.publicUrl ?? "",
    utmPixel: p.tracking.utmPixel || p.tracking.utmPixelGen || "",
    pixelId: p.tracking.pixelId ?? "",
    pixelName: p.tracking.pixelName ?? "",
    appUrl: p.appUrl ?? "",
  };
}
function Lx_ItemFields({ it, set, withName, cur, onClear }) {
  const up = (k, val) => set({ ...it, [k]: val });
  return Lx_h(
    Lx_F,
    null,
    Lx_h(
      "div",
      { className: "grid" },
      withName &&
        Lx_h(I, {
          label: "Nome do produto",
          value: it.name,
          onChange: (e) => up("name", e),
        }),
      Lx_h(I, {
        label: `Valor (${Lx_SYM[cur] || "\u20AC"})`,
        type: "number",
        value: it.priceEUR,
        onChange: (e) => up("priceEUR", Number(e)),
      }),
      Lx_h(Lx_Jt, {
        label: "Link do produto na Hotmart",
        value: it.hotmartUrl,
        onChange: (e) => up("hotmartUrl", e),
      }),
      Lx_h(Lx_Jt, {
        label: "Materiais no Drive (capa, logo, criativos)",
        value: it.materialsUrl,
        onChange: (e) => up("materialsUrl", e),
      }),
    ),
    Lx_h(I, {
      label: "Descri\xE7\xE3o do produto",
      area: true,
      value: it.description,
      onChange: (e) => up("description", e),
    }),
    onClear &&
      Lx_h(
        "button",
        {
          type: "button",
          className: "link danger",
          onClick: () => {
            if (
              window.confirm(
                "Limpar os campos deste order bump? Clique em Salvar para confirmar.",
              )
            )
              onClear();
          },
        },
        "Limpar order bump",
      ),
  );
}
function Lx_Product({ id, onBack }) {
  const { repo, data, refresh } = F();
  const p0 = data.products.find((x) => x.id === id);
  const p =
    p0 && !p0.tracking.pixelId && !p0.tracking.pixelName
      ? (() => {
          const l = data.links.find(
            (l2) => l2.productId === p0.id && (l2.pixelId || l2.pixelName),
          );
          return l
            ? {
                ...p0,
                tracking: {
                  ...p0.tracking,
                  pixelId: l.pixelId || "",
                  pixelName: l.pixelName || "",
                },
              }
            : p0;
        })()
      : p0;
  const site0 = Lx_siteUtm(data);
  const [d, setD, dirty] = At(p ? { ...Lx_draftOf(p), utmSite: site0 } : {});
  const [msg, setMsg] = (0, v.useState)("");
  const [task, setTask] = (0, v.useState)(null);
  if (!p) return null;
  const { done, total } = Pe(p);
  async function save() {
    const cur = (await repo.list("products")).find((x) => x.id === id);
    const merge = (o, n) => ({ ...o, ...n });
    await repo.put("products", {
      ...cur,
      appUrl: (d.appUrl || "").trim(),
      name: d.name.trim() || cur.name,
      country: d.country,
      language: d.language,
      currency: d.currency,
      offer: {
        ...cur.offer,
        main: merge(cur.offer.main, {
          ...d.main,
          name: d.name.trim() || cur.name,
        }),
        bump1: merge(cur.offer.bump1, d.bump1),
        bump2: merge(cur.offer.bump2, d.bump2),
        bump3: merge(cur.offer.bump3 || {}, d.bump3),
      },
      page: { ...cur.page, publicUrl: d.publicUrl },
      tracking: {
        ...cur.tracking,
        utmPixel: d.utmPixel,
        pixelId: d.pixelId.trim(),
        pixelName: d.pixelName.trim(),
      },
    });
    const cfg = (await repo.list("assets")).find((a) => a.id === Lx_CFG_SITE);
    if (!cfg || cfg.value !== d.utmSite)
      await repo.put("assets", {
        id: Lx_CFG_SITE,
        kind: "config",
        name: "UTM do site",
        value: d.utmSite,
      });
    await refresh();
    setMsg("Salvo.");
    setTimeout(() => setMsg(""), 2e3);
  }
  const saveBar = Lx_h(Nt, { dirty, msg, onSave: save });
  const setK = (k) => (val) => setD((o) => ({ ...o, [k]: val }));
  async function duplicate() {
    const country = window.prompt("Pa\xEDs do novo produto", "");
    if (country === null) return;
    const language = window.prompt("Idioma do novo produto", "");
    if (language === null) return;
    const np = _e({
      name: `${p.name} (${country || "novo"})`,
      country,
      language,
      miningId: p.miningId,
      sourceProductId: p.id,
      offer: JSON.parse(JSON.stringify(p.offer)),
      page: {
        ..._e({ name: "" }).page,
        htmlSourceUrl: p.page.htmlSourceUrl,
        version: p.page.version,
        deliverableSourceUrl: p.page.deliverableSourceUrl,
        bump1SourceUrl: p.page.bump1SourceUrl,
        bump2SourceUrl: p.page.bump2SourceUrl,
        originalLanguage: p.page.originalLanguage || p.language,
        destCountry: country,
      },
      creativesOriginalUrl: p.creativesOriginalUrl,
    });
    await repo.put("products", np);
    await refresh();
    onBack();
  }
  async function remove() {
    if (!kt(`o produto "${p.name}", suas tarefas, v\xEDnculos e tokens`))
      return;
    for (const c of data.creatives.filter((c2) => c2.productId === p.id))
      await repo.remove("creatives", c.id);
    for (const l of data.links.filter((l2) => l2.productId === p.id))
      await repo.remove("links", l.id);
    for (const s of data.secrets.filter((s2) => s2.id.startsWith(p.id + ":")))
      await repo.remove("secrets", s.id);
    for (const dm of data.domains.filter((dm2) =>
      dm2.productIds.includes(p.id),
    ))
      await repo.put("domains", {
        ...dm,
        productIds: dm.productIds.filter((x) => x !== p.id),
      });
    for (const m of data.miningItems.filter((m2) => m2.productId === p.id))
      await repo.put("miningItems", { ...m, productId: void 0 });
    await repo.remove("products", p.id);
    await refresh();
    onBack();
  }
  return Lx_h(
    Lx_F,
    null,
    Lx_h(
      Mt,
      { title: p.name },
      Lx_h(
        "button",
        { className: "btn ghost", onClick: onBack },
        "Fechar",
      ),
    ),
    Lx_h(
      "section",
      { className: "card" },
      Lx_h(
        "div",
        { className: "top" },
        Lx_h("h2", null, "Produto principal"),
        Lx_h(
          "label",
          { className: "row", style: { margin: 0 } },
          "Status",
          Lx_h(
            "select",
            {
              className: "pill " + (p.tracking.active ? "st-done" : "st-none"),
              value: p.tracking.active ? "Ativo" : "Inativo",
              "aria-label": "Status do produto",
              onChange: async (e) => {
                const on = e.target.value === "Ativo";
                const cur = (await repo.list("products")).find(
                  (x) => x.id === id,
                );
                await repo.put("products", {
                  ...cur,
                  tracking: { ...cur.tracking, active: on },
                });
                await refresh();
              },
            },
            Lx_h("option", null, "Ativo"),
            Lx_h("option", null, "Inativo"),
          ),
          Lx_h("span", { style: { marginLeft: 12 } }, "Fase"),
          Lx_h(Lx_StageSel, { p, cls: "pill lx-stage" }),
        ),
      ),
      Lx_h(
        "div",
        { className: "grid" },
        Lx_h(I, { label: "Nome", value: d.name, onChange: setK("name") }),
        Lx_h(I, {
          label: "Pa\xEDs",
          value: d.country,
          onChange: setK("country"),
          list: "lx-paises",
        }),
        Lx_h(I, {
          label: "Idioma",
          value: d.language,
          onChange: setK("language"),
        }),
        Lx_h(I, {
          label: "C\xF3digo da campanha (ex.: P01)",
          value: d.campaignCode || "",
          onChange: setK("campaignCode"),
        }),
        Lx_h(
          Dt,
          { label: "Moeda dos produtos" },
          Lx_h(
            "select",
            {
              value: d.currency,
              onChange: (e) => setK("currency")(e.target.value),
              "aria-label": "Moeda",
            },
            Lx_h("option", { value: "EUR" }, "Euro (\u20AC)"),
            Lx_h("option", { value: "USD" }, "D\xF3lar (US$)"),
            Lx_h("option", { value: "BRL" }, "Real (R$)"),
          ),
        ),
      ),
      Lx_h(Lx_ItemFields, { it: d.main, set: setK("main"), cur: d.currency }),
      Lx_h(Lx_Jt, {
        label:
          "Link do aplicativo de entrega (onde o cliente acessa o produto)",
        value: d.appUrl,
        onChange: setK("appUrl"),
      }),
      saveBar,
    ),
    Lx_h(Lx_Where, { p }),
    Lx_h(Ut, { p }),
    Lx_h(
      "section",
      { className: "card" },
      Lx_h("h2", null, "P\xE1gina e rastreamento"),
      Lx_h(Lx_Jt, {
        label: "Link p\xFAblico da p\xE1gina de vendas",
        value: d.publicUrl,
        onChange: setK("publicUrl"),
      }),
      Lx_h(
        "div",
        { className: "grid" },
        Lx_h(I, {
          label: "ID do pixel",
          value: d.pixelId,
          onChange: setK("pixelId"),
        }),
        Lx_h(I, {
          label: "Nome do pixel",
          value: d.pixelName,
          onChange: setK("pixelName"),
        }),
      ),
      Lx_h(Lx_Area, {
        label: "UTM do pixel (UTMify), deste produto",
        value: d.utmPixel,
        onChange: setK("utmPixel"),
      }),
      Lx_h(Lx_Area, {
        label: "UTM do site (UTMify), fixa para todos os produtos",
        value: d.utmSite,
        onChange: setK("utmSite"),
      }),
      saveBar,
      Lx_h("h3", null, "Token da Meta"),
      Lx_h(
        "p",
        { className: "muted" },
        "Cifrado com sua frase-senha antes de gravar. N\xE3o vai em texto puro para o backup.",
      ),
      Lx_h(Lx_Pass, null),
      Lx_h(Lx_En, { secretId: `${p.id}:meta-capi`, label: "Token da Meta" }),
    ),
    Lx_h(
      "section",
      { className: "card" },
      Lx_h("h2", null, "Order bump 1"),
      Lx_h(Lx_ItemFields, {
        it: d.bump1,
        set: setK("bump1"),
        withName: true,
        cur: d.currency,
        onClear: () => setK("bump1")(Lx_item({})),
      }),
      saveBar,
    ),
    Lx_h(
      "section",
      { className: "card" },
      Lx_h("h2", null, "Order bump 2"),
      Lx_h(Lx_ItemFields, {
        it: d.bump2,
        set: setK("bump2"),
        withName: true,
        cur: d.currency,
        onClear: () => setK("bump2")(Lx_item({})),
      }),
      saveBar,
    ),
    Lx_h(
      "section",
      { className: "card" },
      Lx_h(
        "h2",
        null,
        "Order bump 3 ",
        Lx_h(
          "span",
          { className: "muted", style: { fontWeight: 400, fontSize: 13 } },
          "(opcional, para testes)",
        ),
      ),
      Lx_h(Lx_ItemFields, {
        it: d.bump3,
        set: setK("bump3"),
        withName: true,
        cur: d.currency,
        onClear: () => setK("bump3")(Lx_item({})),
      }),
      saveBar,
    ),
    Lx_h(
      "div",
      { className: "row" },
      Lx_h(
        "button",
        { className: "btn ghost sm", onClick: duplicate },
        "Duplicar para outro pa\xEDs ou idioma",
      ),
      Lx_h(
        "button",
        { className: "link danger", onClick: remove },
        "Excluir produto",
      ),
    ),
  );
}
function Lx_Dash() {
  const { repo, data, refresh } = F();
  const [tab, setTab] = (0, v.useState)("ativos");
  const [openVals, setOpenVals] = (0, v.useState)(null);
  const [openId, setOpenId] = (0, v.useState)(null);
  const [form, setForm] = (0, v.useState)(null);
  if (openId && data.products.some((x) => x.id === openId))
    return Lx_h(Lx_Product, { id: openId, onBack: () => setOpenId(null) });
  const isOn = (p) => p.tracking.active;
  const counts = {
    ativos: data.products.filter(isOn).length,
    todos: data.products.length,
    inativos: data.products.filter((p) => !isOn(p)).length,
  };
  const rows = data.products
    .filter((p) => tab === "todos" || (tab === "ativos") === isOn(p))
    .map((p) => {
      const links = data.links.filter((l) => l.productId === p.id);
      return { p, links, t: Ye(links) };
    });
  const tot = rows.reduce(
    (a, r) => ({
      invested: a.invested + r.t.invested,
      sales: a.sales + r.t.sales,
    }),
    { invested: 0, sales: 0 },
  );
  const res = Xe(tot);
  const title =
    tab === "ativos"
      ? "Produtos ativos"
      : tab === "inativos"
        ? "Produtos inativos"
        : "Todos os produtos";
  async function create() {
    const np = _e({
      name: form.name.trim(),
      country: form.country.trim(),
      language: form.language.trim(),
    });
    np.offer = { ...np.offer, main: { ...np.offer.main, name: np.name } };
    await repo.put("products", np);
    await refresh();
    setForm(null);
    setOpenId(np.id);
  }
  return Lx_h(
    Lx_F,
    null,
    Lx_h(
      Mt,
      { title: "Dashboard" },
      Lx_h(
        "div",
        { className: "row", style: { margin: 0 } },
        Lx_h(
          "span",
          { className: "muted" },
          new Date().toLocaleDateString("pt-BR", { dateStyle: "long" }),
        ),
        Lx_h(
          "button",
          {
            className: "btn",
            onClick: () => setForm({ name: "", country: "", language: "" }),
          },
          "Novo produto",
        ),
      ),
    ),
    form &&
      Lx_h(
        "section",
        { className: "card form" },
        Lx_h("h2", null, "Novo produto"),
        Lx_h(
          "div",
          { className: "grid" },
          Lx_h(I, {
            label: "Nome do produto",
            value: form.name,
            onChange: (e) => setForm({ ...form, name: e }),
          }),
          Lx_h(I, {
            label: "Pa\xEDs de destino",
            value: form.country,
            onChange: (e) => setForm({ ...form, country: e }),
          }),
          Lx_h(I, {
            label: "Idioma",
            value: form.language,
            onChange: (e) => setForm({ ...form, language: e }),
          }),
        ),
        Lx_h(
          "div",
          { className: "row" },
          Lx_h(
            "button",
            {
              className: "btn sm",
              disabled: !form.name.trim(),
              onClick: create,
            },
            "Criar e abrir",
          ),
          Lx_h(
            "button",
            { className: "btn ghost sm", onClick: () => setForm(null) },
            "Cancelar",
          ),
        ),
      ),
    Lx_h(
      "div",
      { className: "ptabs" },
      ["ativos", "todos", "inativos"].map((k) =>
        Lx_h(
          "button",
          {
            key: k,
            className: "btn sm " + (tab === k ? "" : "ghost"),
            onClick: () => {
              setTab(k);
              setOpenVals(null);
            },
          },
          k === "ativos"
            ? "Ativos"
            : k === "todos"
              ? "Todos os produtos"
              : "Inativos",
          " (",
          counts[k],
          ")",
        ),
      ),
    ),
    Lx_h(
      "div",
      { className: "sumcards" },
      Lx_h(
        "div",
        { className: "sum blue" },
        Lx_h("b", null, rows.length),
        title,
      ),
      Lx_h(
        "div",
        { className: "sum purple" },
        Lx_h("b", null, z(tot.invested)),
        "Investido",
      ),
      Lx_h(
        "div",
        { className: "sum orange" },
        Lx_h("b", null, z(tot.sales)),
        "Faturamento (l\xEDquido)",
      ),
      Lx_h(
        "div",
        { className: "sum " + (res >= 0 ? "green" : "red") },
        Lx_h("b", null, z(res)),
        "Resultado (ROI ",
        Cn(Qe(tot)),
        ")",
      ),
    ),
    data.products.length === 0 &&
      Lx_h(
        "section",
        { className: "card" },
        Lx_h(
          "p",
          { className: "muted" },
          "Nenhum produto ainda. Clique em Novo produto.",
        ),
      ),
    data.products.length > 0 &&
      rows.length === 0 &&
      Lx_h(
        "section",
        { className: "card" },
        Lx_h(
          "p",
          { className: "muted" },
          tab === "ativos"
            ? "Nenhum produto ativo. Marque o status do produto como Ativo dentro do produto."
            : "Nenhum produto nesta lista.",
        ),
      ),
    Lx_h(
      "div",
      { className: "dcards lxg-cards" },
      rows.map(({ p, links, t }) =>
        Lx_h(Lx_Card, {
          key: p.id,
          p,
          links,
          t,
          open: openVals === p.id,
          toggle: () => setOpenVals(openVals === p.id ? null : p.id),
          onOpen: () => setOpenId(p.id),
        }),
      ),
    ),
  );
}
function Lx_Settings() {
  return Lx_h(
    Lx_F,
    null,
    Lx_h(Sn, null),
    Lx_h(
      "section",
      { className: "card" },
      Lx_h("h2", null, "Dom\xEDnios"),
      Lx_h(
        "p",
        { className: "muted" },
        "Cada dom\xEDnio aceita at\xE9 5 produtos. Para vincular, use o campo Dom\xEDnio dentro do produto.",
      ),
      Lx_h(Ht, null),
    ),
    Lx_h(Lx_Assets, null),
  );
}
var Lx_STAGES = [
  ["teste", "Em teste"],
  ["tracao", "Em tra\xE7\xE3o"],
  ["validado", "Validado"],
];
var Lx_stageOf = (p) => p.stage || "teste";
var Lx_CFG_SITE = "cfg:utmSite";
function Lx_siteUtm(data) {
  const c = data.assets.find((a) => a.id === Lx_CFG_SITE);
  if (c) return c.value ?? "";
  const p = data.products.find((x) => (x.tracking?.utmSite || "").trim());
  return p ? p.tracking.utmSite : "";
}
async function Lx_setStage(repo, id, stage) {
  const cur = (await repo.list("products")).find((x) => x.id === id);
  await repo.put("products", { ...cur, stage });
}
function Lx_StageSel({ p, onDone, cls }) {
  const { repo, refresh } = F();
  const st = Lx_stageOf(p);
  return Lx_h(
    "select",
    {
      className: (cls || "lx-stage") + " st-" + st,
      value: st,
      "aria-label": "Fase do produto",
      title: "Fase do produto",
      onClick: (e) => e.stopPropagation(),
      onChange: async (e) => {
        await Lx_setStage(repo, p.id, e.target.value);
        await refresh();
        onDone && onDone();
      },
    },
    Lx_STAGES.map(([k, l]) => Lx_h("option", { key: k, value: k }, l)),
  );
}
var Lx_SYM = { EUR: "\u20AC", USD: "US$", BRL: "R$" };
var Lx_BRANDS = [
  "Visa",
  "Mastercard",
  "Elo",
  "American Express",
  "Hipercard",
  "Outra",
];
var Lx_eq = (a, b) =>
  (a || "").trim().toLowerCase() === (b || "").trim().toLowerCase();
var Lx_ago = (n) =>
  n <= 0 ? "hoje" : n === 1 ? "h\xE1 1 dia" : `h\xE1 ${n} dias`;
function Lx_activeUse(data, accIds) {
  const names = data.links
    .filter((l) => accIds.includes(l.accountId))
    .map((l) => data.products.find((x) => x.id === l.productId))
    .filter((x) => x && x.tracking.active)
    .map((x) => x.name);
  return [...new Set(names)];
}
function Lx_CardDates({ p, links }) {
  const last = et(links);
  const start = links
    .map((l) => l.startDate)
    .filter(Boolean)
    .sort()[0];
  const today = Ot();
  const ref = last || start;
  const late = p.tracking.active && ref && tt(ref, today) >= 3;
  return Lx_h(
    "p",
    { className: "lx-dates" + (late ? " late" : "") },
    "In\xEDcio ",
    start ? R(start) : "n\xE3o definido",
    Lx_h("br", null),
    last
      ? `\xDAltima atualiza\xE7\xE3o ${R(last)} (${Lx_ago(tt(last, today))})`
      : "Sem atualiza\xE7\xE3o ainda",
  );
}
function Lx_Where({ p }) {
  const { repo, data, refresh } = F();
  const links = data.links.filter((l) => l.productId === p.id);
  const find = (id) => data.assets.find((a) => a.id === id);
  const blank = () => ({
    id: de(),
    bmName: "",
    accName: "",
    startDate: Ot(),
    note: "",
    orig: "",
  });
  const [f, setF] = (0, v.useState)(links.length === 0 ? blank() : null);
  const [err, setErr] = (0, v.useState)("");
  const [busy, setBusy] = (0, v.useState)(false);
  const up = (k) => (val) => setF((o) => ({ ...o, [k]: val }));
  const bms = data.assets.filter((a) => a.kind === "bm" && !a.closedAt);
  const typedBm = f && bms.find((b) => Lx_eq(b.name, f.bmName));
  const accs = typedBm
    ? data.assets.filter(
        (a) => a.kind === "account" && a.bmId === typedBm.id && !a.disabled,
      )
    : [];
  const cards = data.assets.filter((a) => a.kind === "card");
  const isNewBm =
    f &&
    f.bmName.trim() &&
    !data.assets.some((a) => a.kind === "bm" && Lx_eq(a.name, f.bmName));
  const isNewAcc =
    f &&
    f.accName.trim() &&
    !(
      typedBm &&
      data.assets.some(
        (a) =>
          a.kind === "account" &&
          a.bmId === typedBm.id &&
          Lx_eq(a.name, f.accName),
      )
    );
  function edit(l) {
    const ac = find(l.accountId);
    const bm = ac && find(ac.bmId);
    setErr("");
    setF({
      id: l.id,
      bmName: bm?.name ?? "",
      accName: ac?.name ?? "",
      startDate: l.startDate ?? "",
      note: l.note ?? "",
      orig: l.accountId,
    });
  }
  async function save() {
    setErr("");
    setBusy(true);
    try {
      const bmName = f.bmName.trim();
      const accName = f.accName.trim();
      if (!bmName) throw Error("Informe o nome da BM.");
      if (!accName) throw Error("Informe o nome da conta de an\xFAncios.");
      let assets = await repo.list("assets");
      const bm = assets.find((a) => a.kind === "bm" && Lx_eq(a.name, bmName));
      if (bm && bm.closedAt)
        throw Error(
          `A BM "${bm.name}" est\xE1 desativada. Reative em Backups e configura\xE7\xF5es.`,
        );
      const bmId = bm ? bm.id : await yt(repo, bmName, "", 3);
      assets = await repo.list("assets");
      const ac = assets.find(
        (a) =>
          a.kind === "account" && a.bmId === bmId && Lx_eq(a.name, accName),
      );
      if (ac && ac.disabled && ac.id !== f.orig)
        throw Error(
          `A conta "${ac.name}" est\xE1 desativada. Reative em Backups e configura\xE7\xF5es.`,
        );
      let accountId;
      try {
        accountId = ac ? ac.id : await dt(repo, bmId, accName, "");
      } catch (e) {
        throw Error(
          e.message === "Limite atingido"
            ? "Limite de contas desta BM atingido. Aumente o limite em Backups e configura\xE7\xF5es ou use outra BM."
            : e.message,
        );
      }
      const old = links.find((l) => l.id === f.id);
      await ht(repo, {
        id: f.id,
        productId: p.id,
        accountId,
        pixelName: old?.pixelName ?? "",
        pixelId: old?.pixelId ?? "",
        cardId: old?.cardId,
        startDate: f.startDate || void 0,
        note: f.note.trim(),
      });
      await refresh();
      setF(null);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }
  return Lx_h(
    "section",
    { className: "card whereruns" },
    Lx_h(
      "div",
      { className: "top" },
      Lx_h("h2", null, "Onde roda"),
      !f &&
        links.length > 0 &&
        Lx_h(
          "button",
          {
            className: "link",
            onClick: () => {
              setErr("");
              setF(blank());
            },
          },
          "+ adicionar outra BM/conta",
        ),
      !f &&
        links.length === 0 &&
        Lx_h(
          "button",
          {
            className: "btn sm",
            onClick: () => {
              setErr("");
              setF(blank());
            },
          },
          "Adicionar BM e conta",
        ),
    ),
    links.length > 0 &&
      Lx_h(
        "div",
        { className: "scroll" },
        Lx_h(
          "table",
          { className: "tasks plain" },
          Lx_h(
            "thead",
            null,
            Lx_h(
              "tr",
              null,
              Lx_h("th", null, "Perfil"),
              Lx_h("th", null, "BM"),
              Lx_h("th", null, "Conta de an\xFAncios"),
              Lx_h("th", null, "In\xEDcio"),
              Lx_h("th", null),
            ),
          ),
          Lx_h(
            "tbody",
            null,
            links.map((l) => {
              const ac = find(l.accountId);
              const bm = ac && find(ac.bmId);
              const use = bm ? We(bm, data.assets) : null;
              return Lx_h(
                "tr",
                { key: l.id },
                Lx_h("td", { className: "note" }, l.note || "\u2014"),
                Lx_h(
                  "td",
                  null,
                  bm?.name ?? "\u2014",
                  bm?.closedAt &&
                    Lx_h("span", { className: "muted" }, " (desativada)"),
                  use &&
                    Lx_h(
                      "div",
                      null,
                      Lx_h(
                        "span",
                        { className: "chip " + (use.full ? "reprovado" : "") },
                        use.used,
                        "/",
                        use.limit,
                        " contas",
                      ),
                    ),
                ),
                Lx_h(
                  "td",
                  null,
                  Lx_h(It, { ok: !ac?.disabled }),
                  " ",
                  ac?.name ?? "Conta removida",
                  ac?.disabled &&
                    Lx_h("span", { className: "muted" }, " (desativada)"),
                ),
                Lx_h("td", null, R(l.startDate)),
                Lx_h(
                  "td",
                  null,
                  Lx_h(
                    "div",
                    { className: "row", style: { margin: 0 } },
                    Lx_h(
                      "button",
                      { className: "link", onClick: () => edit(l) },
                      "Editar",
                    ),
                    Lx_h(
                      "button",
                      {
                        className: "link danger",
                        onClick: async () => {
                          if (
                            kt(
                              "este v\xEDnculo e o hist\xF3rico de valores dele",
                            )
                          ) {
                            await gt(repo, l.id);
                            await refresh();
                          }
                        },
                      },
                      "Excluir",
                    ),
                  ),
                ),
              );
            }),
          ),
        ),
      ),
    f &&
      Lx_h(
        "div",
        { className: "card form" },
        Lx_h(
          "p",
          { className: "muted" },
          "Digite os nomes. Se a BM ou a conta ainda n\xE3o existirem, s\xE3o cadastradas sozinhas ao salvar.",
        ),
        Lx_h(
          "div",
          { className: "grid" },
          Lx_h(I, { label: "Perfil", value: f.note, onChange: up("note") }),
          Lx_h(
            Dt,
            { label: "BM" + (isNewBm ? " (nova, ser\xE1 cadastrada)" : "") },
            Lx_h("input", {
              list: `lx-bm-${p.id}`,
              value: f.bmName,
              onChange: (e) => up("bmName")(e.target.value),
              placeholder: "Nome da BM",
              "aria-label": "BM",
            }),
          ),
          Lx_h(
            Dt,
            {
              label:
                "Conta de an\xFAncios" +
                (isNewAcc ? " (nova, ser\xE1 cadastrada)" : ""),
            },
            Lx_h("input", {
              list: `lx-acc-${p.id}`,
              value: f.accName,
              onChange: (e) => up("accName")(e.target.value),
              placeholder: "Nome da conta",
              "aria-label": "Conta de an\xFAncios",
            }),
          ),
          Lx_h(I, {
            label: "In\xEDcio da campanha",
            type: "date",
            value: f.startDate,
            onChange: up("startDate"),
          }),
        ),
        Lx_h(
          "datalist",
          { id: `lx-bm-${p.id}` },
          bms.map((b) => Lx_h("option", { key: b.id, value: b.name })),
        ),
        Lx_h(
          "datalist",
          { id: `lx-acc-${p.id}` },
          accs.map((a) => Lx_h("option", { key: a.id, value: a.name })),
        ),
        err && Lx_h("p", { className: "verdict reprovado" }, err),
        Lx_h(
          "div",
          { className: "row" },
          Lx_h(
            "button",
            { className: "btn sm", disabled: busy, onClick: save },
            "Salvar",
          ),
          (links.length > 0 || f.orig) &&
            Lx_h(
              "button",
              {
                className: "btn ghost sm",
                onClick: () => {
                  setF(null);
                  setErr("");
                },
              },
              "Cancelar",
            ),
        ),
      ),
  );
}
function Lx_NameRow({ a, extra, children }) {
  const { repo, data, refresh } = F();
  const [d, setD, dirty] = At({
    name: a.name ?? "",
    externalId: a.externalId ?? "",
    brand: a.brand ?? "",
  });
  const [err, setErr] = (0, v.useState)("");
  async function save() {
    setErr("");
    if (!d.name.trim()) return setErr("Informe o nome.");
    if (a.kind === "card" && ze(d.name))
      return setErr("Use apenas o apelido do cart\xE3o.");
    const dup = data.assets.some(
      (x) =>
        x.id !== a.id &&
        x.kind === a.kind &&
        (a.kind !== "account" || x.bmId === a.bmId) &&
        Lx_eq(x.name, d.name),
    );
    if (dup) return setErr("J\xE1 existe um cadastro com esse nome.");
    const cur = data.assets.find((x) => x.id === a.id);
    await repo.put("assets", {
      ...cur,
      name: d.name.trim(),
      externalId: d.externalId.trim(),
      ...(a.kind === "card" ? { brand: d.brand } : {}),
    });
    await refresh();
  }
  return Lx_h(
    "div",
    { className: "lx-arow" },
    Lx_h(
      "div",
      { className: "row", style: { margin: 0 } },
      extra,
      Lx_h("input", {
        value: d.name,
        "aria-label": "Nome",
        onChange: (e) => {
          const t = e.target.value;
          setD((o) => ({ ...o, name: t }));
        },
      }),
      a.kind !== "card" &&
        Lx_h("input", {
          value: d.externalId,
          placeholder: "ID (opcional)",
          "aria-label": "ID",
          style: { maxWidth: 180 },
          onChange: (e) => {
            const t = e.target.value;
            setD((o) => ({ ...o, externalId: t }));
          },
        }),
      a.kind === "card" &&
        Lx_h(
          "select",
          {
            value: d.brand,
            "aria-label": "Bandeira",
            onChange: (e) => {
              const t = e.target.value;
              setD((o) => ({ ...o, brand: t }));
            },
          },
          Lx_h("option", { value: "" }, "Bandeira"),
          Lx_BRANDS.map((b) => Lx_h("option", { key: b }, b)),
        ),
      Lx_h(
        "button",
        { className: "link", disabled: !dirty, onClick: save },
        "Atualizar",
      ),
      children,
    ),
    err && Lx_h("p", { className: "verdict reprovado" }, err),
  );
}
function Lx_Assets() {
  const { repo, data, refresh } = F();
  const [msg, setMsg] = (0, v.useState)("");
  const bms = data.assets
    .filter((a) => a.kind === "bm")
    .sort(
      (a, b) => !!a.closedAt - !!b.closedAt || a.name.localeCompare(b.name),
    );
  const cards = data.assets.filter((a) => a.kind === "card");
  const accsOf = (id) =>
    data.assets.filter((a) => a.kind === "account" && a.bmId === id);
  const run = async (fn2) => {
    setMsg("");
    try {
      await fn2();
      await refresh();
    } catch (e) {
      setMsg(e.message);
    }
  };
  async function toggleBm(bm) {
    if (bm.closedAt) return run(() => pt(repo, bm.id));
    const use = Lx_activeUse(
      data,
      accsOf(bm.id).map((a) => a.id),
    );
    if (use.length)
      return setMsg(
        `N\xE3o d\xE1 para desativar a BM "${bm.name}": est\xE1 em uso no produto ativo ${use.join(", ")}. Marque o produto como Inativo ou troque a BM dele.`,
      );
    if (
      window.confirm(
        `Desativar a BM "${bm.name}"? Ela sai das sugest\xF5es, mas continua no hist\xF3rico. Voc\xEA pode reativar depois.`,
      )
    )
      run(() => ft(repo, bm.id));
  }
  async function toggleAcc(ac) {
    if (!ac.disabled) {
      const use = Lx_activeUse(data, [ac.id]);
      if (use.length)
        return setMsg(
          `N\xE3o d\xE1 para desativar a conta "${ac.name}": est\xE1 em uso no produto ativo ${use.join(", ")}.`,
        );
      if (
        !window.confirm(
          `Desativar a conta "${ac.name}"? Ela continua ocupando a vaga na BM.`,
        )
      )
        return;
    }
    run(() => repo.put("assets", { ...ac, disabled: !ac.disabled }));
  }
  async function delCard(cd) {
    const used = data.links
      .filter((l) => l.cardId === cd.id)
      .map((l) => data.products.find((x) => x.id === l.productId)?.name)
      .filter(Boolean);
    if (used.length)
      return setMsg(
        `N\xE3o d\xE1 para excluir o cart\xE3o "${cd.name}": est\xE1 em uso em ${[...new Set(used)].join(", ")}.`,
      );
    if (kt(`o cart\xE3o "${cd.name}"`)) run(() => repo.remove("assets", cd.id));
  }
  return Lx_h(
    "section",
    { className: "card" },
    Lx_h("h2", null, "BMs, contas e cart\xF5es"),
    Lx_h(
      "p",
      { className: "muted" },
      "BM e conta n\xE3o s\xE3o apagadas: ao desativar, saem das sugest\xF5es e ficam no hist\xF3rico. N\xE3o d\xE1 para desativar o que est\xE1 em uso num produto ativo.",
    ),
    msg && Lx_h("p", { className: "verdict reprovado" }, msg),
    bms.length === 0 &&
      Lx_h(
        "p",
        { className: "muted" },
        "Nenhuma BM ainda. Elas s\xE3o cadastradas sozinhas dentro do produto, em Onde roda.",
      ),
    bms.map((bm) => {
      const use = We(bm, data.assets);
      return Lx_h(
        "div",
        {
          key: bm.id,
          className:
            "bmmini " + (bm.closedAt ? "closed" : use.full ? "full" : ""),
        },
        Lx_h(
          Lx_NameRow,
          { a: bm, extra: Lx_h("b", null, "BM") },
          Lx_h(
            "span",
            { className: "chip" },
            use.used,
            "/",
            use.limit,
            " contas",
          ),
          Lx_h(Lx_Limit, { bm, onErr: setMsg }),
          Lx_h(
            "button",
            { className: "btn ghost sm", onClick: () => toggleBm(bm) },
            bm.closedAt ? "Reativar" : "Desativar",
          ),
          bm.closedAt &&
            Lx_h("span", { className: "pill st-none" }, "Desativada"),
        ),
        accsOf(bm.id).map((ac) =>
          Lx_h(
            Lx_NameRow,
            {
              key: ac.id,
              a: ac,
              extra: Lx_h(
                "span",
                { className: "lx-indent" },
                Lx_h(It, { ok: !ac.disabled }),
                " Conta",
              ),
            },
            Lx_h(
              "button",
              { className: "link", onClick: () => toggleAcc(ac) },
              ac.disabled ? "Reativar" : "Desativar",
            ),
            ac.disabled &&
              Lx_h("span", { className: "pill st-none" }, "Desativada"),
          ),
        ),
      );
    }),
    Lx_h("h3", null, "Cart\xF5es"),
    cards.length === 0 &&
      Lx_h("p", { className: "muted" }, "Nenhum cart\xE3o ainda."),
    cards.map((cd) =>
      Lx_h(
        Lx_NameRow,
        { key: cd.id, a: cd },
        Lx_h(
          "button",
          { className: "link danger", onClick: () => delCard(cd) },
          "Excluir",
        ),
      ),
    ),
  );
}
function Lx_Limit({ bm, onErr }) {
  const { repo, data, refresh } = F();
  const lim = We(bm, data.assets).limit;
  const [val, setVal] = (0, v.useState)(String(lim));
  return Lx_h(
    "label",
    { className: "row", style: { margin: 0 } },
    "Limite",
    Lx_h("input", {
      type: "number",
      min: 1,
      style: { width: 60 },
      value: val,
      onChange: (e) => setVal(e.target.value),
      "aria-label": `Limite de contas de ${bm.name}`,
    }),
    Lx_h(
      "button",
      {
        className: "link",
        disabled: Number(val) === lim,
        onClick: async () => {
          onErr("");
          try {
            await mt(repo, bm.id, Number(val));
            await refresh();
          } catch (e) {
            onErr(e.message);
          }
        },
      },
      "Salvar limite",
    ),
  );
}
function Lx_Card({ p, links, t, open, toggle, onOpen }) {
  const on = p.tracking.active;
  const res = Xe(t);
  return Lx_h(
    "article",
    {
      className: "lxg " + (on ? "on" : "off") + (open ? " wide" : ""),
      onClick: (ev) => {
        ev.target.closest("button,input,select,textarea,a,label,.form") ||
          onOpen();
      },
    },
    Lx_h(
      "div",
      { className: "lxg-top" },
      Lx_h(
        "div",
        null,
        Lx_h("b", { className: "lxg-name" }, p.name),
        Lx_h(
          "div",
          { className: "lxg-sub" },
          p.country || "Pa\xEDs?",
          " \xB7 ",
          p.language || "Idioma?",
        ),
        Lx_h(Lx_StageSel, { p, cls: "lxg-stage" }),
      ),
      Lx_h(
        "span",
        { className: "lxg-pill " + (on ? "on" : "") },
        on ? "Ativo" : "Inativo",
      ),
    ),
    Lx_h("div", { className: "lxg-label" }, "Resultado"),
    Lx_h("div", { className: "lxg-big" + (res < 0 ? " neg" : "") }, z(res)),
    Lx_h(
      "div",
      { className: "lxg-glass" },
      Lx_h(
        "div",
        { className: "lxg-grid" },
        Lx_h(
          "div",
          null,
          Lx_h("span", null, "Investido"),
          Lx_h("b", null, z(t.invested)),
        ),
        Lx_h(
          "div",
          null,
          Lx_h("span", null, "Faturamento"),
          Lx_h("b", null, z(t.sales)),
        ),
        Lx_h(
          "div",
          null,
          Lx_h("span", null, "ROI"),
          Lx_h("b", null, Cn(Qe(t))),
        ),
        Lx_h(
          "div",
          null,
          Lx_h("span", null, "ROAS"),
          Lx_h("b", null, Ft(Ze(t))),
        ),
        Lx_h(
          "div",
          null,
          Lx_h("span", null, "Margem"),
          Lx_h("b", null, Cn($e(t))),
        ),
      ),
    ),
    Lx_h(
      "div",
      { className: "lxg-btns" },
      Lx_h(
        "button",
        { className: "lxg-btn light", onClick: toggle },
        open ? "Fechar" : "Atualizar valores",
      ),
      Lx_h(
        "button",
        { className: "lxg-btn glass", onClick: onOpen },
        "Abrir produto",
      ),
    ),
    open &&
      Lx_h(
        "div",
        { className: "lxg-form" },
        Lx_h(Lx_CardDates, { p, links }),
        Lx_h(En, { p, links, go: onOpen }),
      ),
  );
}

var Dn = [
  { id: `dash`, label: `Dashboard`, icon: `▦` },
  { id: `backups`, label: `Backups e configurações`, icon: `⚙` },
];
function On({ repo: e } = {}) {
  let [t, n] = (0, v.useState)(`dash`),
    [r, i] = (0, v.useState)(!1);
  return (0, P.jsx)(Tt, {
    repo: e,
    children: (0, P.jsxs)(`div`, {
      className: `shell`,
      children: [
        (0, P.jsx)(`button`, {
          className: `burger`,
          onClick: () => i(!r),
          "aria-label": `Menu`,
          children: `☰`,
        }),
        (0, P.jsxs)(`aside`, {
          className: `side` + (r ? ` open` : ``),
          children: [
            (0, P.jsxs)(`div`, {
              className: `brand`,
              children: [
                (0, P.jsx)(`img`, {
                  className: `logo`,
                  src: `./logo.png`,
                  alt: `Nexxt`,
                }),
                `Infoprodutos`,
              ],
            }),
            (0, P.jsx)(`nav`, {
              children: Dn.map((e) =>
                (0, P.jsxs)(
                  `button`,
                  {
                    className: t === e.id ? `on` : ``,
                    onClick: () => {
                      (n(e.id), i(!1));
                    },
                    children: [
                      (0, P.jsx)(`span`, { children: e.icon }),
                      e.label,
                    ],
                  },
                  e.id,
                ),
              ),
            }),
            (0, P.jsx)(`small`, {
              className: `ver`,
              children: `Versão 04/12 · centro de comando`,
            }),
          ],
        }),
        (0, P.jsxs)(`main`, {
          children: [
            t === `mining` && (0, P.jsx)(Rt, { go: n }),
            t === `dash` && (0, P.jsx)(Lx_Dash, {}),
            t === `products` && (0, P.jsx)(ln, { go: n }),
            t === `backups` && (0, P.jsx)(Lx_Settings, {}),
          ],
        }),
      ],
    }),
  });
}
export { On as LegacyApp }
export {
  F as useData, Ye as sumLinks, Xe as resultOf, Qe as roiOf, Ze as roasOf, z as brl, Cn as pct,
  et as lastSnapDate, tt as daysBetween, Ot as todayIso, Ke as byDate, R as fmtDate,
  Lx_Card, Lx_Product, Lx_stageOf, Lx_STAGES, _e as newProduct, I as Field, Lx_activeUse, He as accountLimit,
  Tt as DataProvider, Sn as BackupPanel, Ht as DomainsPanel, Lx_Assets as AssetsPanel,
}
