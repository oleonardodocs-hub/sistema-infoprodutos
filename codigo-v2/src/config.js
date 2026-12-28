export const MODULES = {
  financeiro: { label: 'Financeiro', desc: 'Receitas e despesas, previsto x pago', fixed: true },
  clientes: { label: 'Clientes', desc: 'Cadastro de clientes' },
  contratos: { label: 'Contratos', desc: 'Valor, vigência, renovação e documento' },
  mensalidades: { label: 'Mensalidades', desc: 'Cobrança recorrente de cada contrato' },
  funil: { label: 'Comercial', desc: 'Leads e propostas em quadro' },
  entregas: { label: 'Tarefas', desc: 'Lista e quadro de tarefas' },
  ativos: { label: 'Ativos', desc: 'Itens que geram receita (ex.: totens)' },
  produtos: { label: 'Produtos', desc: 'Infoprodutos (sistema atual)' },
};

export const TEMPLATES = {
  simples: { label: 'Simples', desc: 'Faturamento, custos e tarefas', modules: ['financeiro', 'entregas'] },
  locacao: { label: 'Locação / equipamento', desc: 'Ex.: totem. Clientes, contratos, ativos', modules: ['financeiro', 'clientes', 'contratos', 'mensalidades', 'funil', 'ativos', 'entregas'] },
  servicos: { label: 'Serviço com contrato', desc: 'Clientes, contratos e comercial', modules: ['financeiro', 'clientes', 'contratos', 'mensalidades', 'funil', 'entregas'] },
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

export const COST_CATEGORIES = ['Ferramentas', 'Aluguel', 'Equipe', 'Impostos', 'Contabilidade', 'Internet e telefone', 'Energia e água', 'Marketing', 'Outros'];
export const PERSONAL_CATEGORIES = ['Moradia', 'Alimentação', 'Escola', 'Saúde', 'Transporte', 'Cartão de crédito', 'Assinaturas', 'Lazer', 'Outros'];
// Custos sem negócio definido valem para todos
export const GERAL = { id: 'geral', name: 'Geral (todos os negócios)', color: '#94a3b8' };
export const bizOf = (businesses, id) => (id && id !== 'geral' ? businesses.find((b) => b.id === id) : GERAL);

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

export const NATURES = [['variavel', 'Operacional / variável'], ['fixo', 'Fixo mensal'], ['investimento', 'Investimento (equipamento, implantação)']];
export const KINDS = { agencia: 'Agência', infoproduto: 'Infoproduto', outros: 'Negócio' };

// chave = nome em inglês (padrão UTMify), rótulo em português, coordenadas
export const COUNTRIES = {
  Brazil: ['Brasil', -14.2, -51.9], 'United States': ['Estados Unidos', 37.1, -95.7], Portugal: ['Portugal', 39.4, -8.2],
  Spain: ['Espanha', 40.4, -3.7], Italy: ['Itália', 41.9, 12.6], France: ['França', 46.2, 2.2], Germany: ['Alemanha', 51.2, 10.4],
  'United Kingdom': ['Reino Unido', 55.4, -3.4], Mexico: ['México', 23.6, -102.6], Colombia: ['Colômbia', 4.6, -74.3],
  Argentina: ['Argentina', -38.4, -63.6], Chile: ['Chile', -35.7, -71.5], Peru: ['Peru', -9.2, -75.0], Ecuador: ['Equador', -1.8, -78.2],
  Uruguay: ['Uruguai', -32.5, -55.8], Paraguay: ['Paraguai', -23.4, -58.4], Bolivia: ['Bolívia', -16.3, -63.6], Venezuela: ['Venezuela', 6.4, -66.6],
  Canada: ['Canadá', 56.1, -106.3], Switzerland: ['Suíça', 46.8, 8.2], Belgium: ['Bélgica', 50.5, 4.5], Netherlands: ['Holanda', 52.1, 5.3],
  Austria: ['Áustria', 47.5, 14.6], Ireland: ['Irlanda', 53.4, -8.2], Japan: ['Japão', 36.2, 138.3], Australia: ['Austrália', -25.3, 133.8],
  Angola: ['Angola', -11.2, 17.9], Mozambique: ['Moçambique', -18.7, 35.5], 'Dominican Republic': ['República Dominicana', 18.7, -70.2],
  'Costa Rica': ['Costa Rica', 9.7, -83.8], Guatemala: ['Guatemala', 15.8, -90.2], Panama: ['Panamá', 8.5, -80.8], Poland: ['Polônia', 51.9, 19.1],
  Romania: ['Romênia', 45.9, 24.9], 'United Arab Emirates': ['Emirados Árabes', 23.4, 53.8],
};
export const COUNTRY_OPTS = Object.entries(COUNTRIES).map(([k, v]) => [k, v[0]]).sort((a, b) => a[1].localeCompare(b[1]));
export const countryLabel = (k) => COUNTRIES[k]?.[0] || k;
export const monthLabel = (m) => { const [y, mo] = m.split('-').map(Number); const s = new Date(Date.UTC(y, mo - 1, 1)).toLocaleString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }); return s[0].toUpperCase() + s.slice(1); };
export const addMonths = (m, n) => { const [y, mo] = m.split('-').map(Number); return new Date(Date.UTC(y, mo - 1 + n, 1)).toISOString().slice(0, 7); };
export const monthEnd = (m) => { const [y, mo] = m.split('-').map(Number); return new Date(Date.UTC(y, mo, 0)).toISOString().slice(0, 10); };

// Código ISO de 2 letras (usado na busca de código postal fora do Brasil)
export const ISO2 = { Brazil: 'BR', 'United States': 'US', Portugal: 'PT', Spain: 'ES', Italy: 'IT', France: 'FR', Germany: 'DE', 'United Kingdom': 'GB', Mexico: 'MX', Colombia: 'CO', Argentina: 'AR', Chile: 'CL', Peru: 'PE', Ecuador: 'EC', Uruguay: 'UY', Paraguay: 'PY', Bolivia: 'BO', Venezuela: 'VE', Canada: 'CA', Switzerland: 'CH', Belgium: 'BE', Netherlands: 'NL', Austria: 'AT', Ireland: 'IE', Japan: 'JP', Australia: 'AU', Angola: 'AO', Mozambique: 'MZ', 'Dominican Republic': 'DO', 'Costa Rica': 'CR', Guatemala: 'GT', Panama: 'PA', Poland: 'PL', Romania: 'RO', 'United Arab Emirates': 'AE' };
