export const MODULES = {
  financeiro: { label: 'Financeiro', desc: 'Receitas e despesas, previsto x pago', fixed: true },
  clientes: { label: 'Clientes', desc: 'Cadastro de clientes' },
  contratos: { label: 'Contratos', desc: 'Valor, vigência, renovação e documento' },
  mensalidades: { label: 'Mensalidades', desc: 'Cobrança recorrente de cada contrato' },
  funil: { label: 'Funil comercial', desc: 'Leads e propostas em quadro' },
  entregas: { label: 'Entregas', desc: 'Tarefas e demandas por cliente' },
  ativos: { label: 'Ativos', desc: 'Itens que geram receita (ex.: totens)' },
  produtos: { label: 'Produtos', desc: 'Infoprodutos (sistema atual)' },
};

export const TEMPLATES = {
  simples: { label: 'Simples', desc: 'Receita recorrente e custo fixo', modules: ['financeiro'] },
  servicos: { label: 'Serviços com contrato', desc: 'Agência, consultoria', modules: ['financeiro', 'clientes', 'contratos', 'mensalidades', 'funil', 'entregas'] },
  locacao: { label: 'Locação', desc: 'Equipamentos com mensalidade', modules: ['financeiro', 'clientes', 'contratos', 'mensalidades', 'funil', 'ativos'] },
  infoproduto: { label: 'Infoproduto', desc: 'Vendas e anúncios automáticos (UTMify)', modules: ['financeiro', 'produtos'], auto_source: 'utmify' },
  personalizado: { label: 'Personalizado', desc: 'Escolha os módulos', modules: ['financeiro'] },
};

export const COLORS = ['#1fa8ff', '#00e5c3', '#ffb020', '#ff5c7a', '#a78bfa', '#4ade80', '#f472b6', '#38bdf8'];

export const STAGES = [
  ['lead', 'Lead'], ['contato', 'Em contato'], ['proposta', 'Proposta enviada'],
  ['negociacao', 'Negociação'], ['ganho', 'Fechado'], ['perdido', 'Perdido'],
];

export const CATEGORIES = {
  receita: ['Mensalidade', 'Venda', 'Locação', 'Implantação', 'Comissão', 'Outros'],
  despesa: ['Custo fixo', 'Anúncios', 'Equipe', 'Ferramentas', 'Impostos', 'Equipamento', 'Fornecedor', 'Outros'],
};

export const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const brlShort = (v) => {
  const n = Number(v) || 0;
  if (Math.abs(n) >= 1e6) return 'R$ ' + (n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi';
  if (Math.abs(n) >= 1e4) return 'R$ ' + (n / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil';
  return 'R$ ' + Math.round(n).toLocaleString('pt-BR');
};
export const pct = (v) => (isFinite(v) ? (v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%' : '0%');
export const dateBR = (d) => (d ? d.split('-').reverse().join('/') : '');

const iso = (d) => d.toISOString().slice(0, 10);
export const today = () => iso(new Date(Date.now() - 3 * 3600e3));

export function periodRange(key) {
  const now = new Date(Date.now() - 3 * 3600e3);
  const y = now.getUTCFullYear(), m = now.getUTCMonth();
  const d = (yy, mm, dd) => iso(new Date(Date.UTC(yy, mm, dd)));
  switch (key) {
    case 'mes_passado': return [d(y, m - 1, 1), d(y, m, 0)];
    case '90d': return [iso(new Date(now - 89 * 864e5)), iso(now)];
    case 'ano': return [d(y, 0, 1), d(y, 11, 31)];
    default: return [d(y, m, 1), d(y, m + 1, 0)];
  }
}
export const PERIODS = [['mes', 'Este mês'], ['mes_passado', 'Mês passado'], ['90d', '90 dias'], ['ano', 'Ano']];

export function lastMonths(n) {
  const now = new Date(Date.now() - 3 * 3600e3);
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const s = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const e = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth() + 1, 0));
    out.push({ key: iso(s).slice(0, 7), from: iso(s), to: iso(e), label: s.toLocaleString('pt-BR', { month: 'short', timeZone: 'UTC' }).replace('.', '') });
  }
  return out;
}
