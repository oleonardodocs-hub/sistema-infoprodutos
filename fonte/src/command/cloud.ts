/* Conexão com o banco na nuvem (Supabase), só para LEITURA dos dados da UTMify.
   A URL e a chave abaixo são PÚBLICAS por natureza (feitas para ficar no navegador).
   Quem protege os dados são as regras de segurança do banco (RLS): sem login autorizado, nada é lido.
   A chave secreta nunca aparece aqui. */
import { useEffect, useState } from 'react'
import { createClient, type Session } from '@supabase/supabase-js'

export const SUPABASE_URL = 'https://soffzuhfxpwxdaqrvzhc.supabase.co'
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_ErkLvJRlI1gt2Kb0041mxQ_6XEV1wz-'

export type CampaignRow = {
  date: string; campaign_id: string; account_id: string | null; account_name: string | null; campaign_name: string | null
  product_code: string | null; country_flag: string | null; status: string | null; daily_budget: number | null
  spend: number; impressions: number; frequency: number | null; clicks: number; lpv: number; checkouts: number
  orders_total: number; orders_approved: number; orders_individual: number; revenue: number; profit: number
}
export type HourlyRow = { date: string; hour: number; investment: number; revenue: number; profit: number }
export type BreakRow = { date: string; dimension: string; key: string; orders: number; revenue: number | null }
export type CloudData = { campaigns: CampaignRow[]; hourly: HourlyRow[]; breakdown: BreakRow[]; lastSync: string | null; lastStatus: string | null }

/** Prévia: dados reais copiados do banco, sem login (usado só para mostrar a prévia). */
declare global { interface Window { __CC_SNAPSHOT__?: CloudData } }
// Só existe na prévia (build com VITE_PREVIEW=1). No sistema publicado esse atalho não existe: sempre exige login.
const snapshot = () => (import.meta.env.VITE_PREVIEW === '1' && typeof window !== 'undefined' ? window.__CC_SNAPSHOT__ : undefined)

let client: ReturnType<typeof createClient> | null = null
function sb() {
  if (!client) client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: true, autoRefreshToken: true } })
  return client
}

const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v))

async function all<T>(table: string, cols: string, since: string): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb().from(table).select(cols).gte('date', since).order('date').range(from, from + 999)
    if (error) throw error
    out.push(...((data as T[]) ?? []))
    if (!data || data.length < 1000) break
  }
  return out
}

export async function loadCloud(days = 90): Promise<CloudData> {
  const snap = snapshot()
  if (snap) return snap
  const d = new Date(); d.setDate(d.getDate() - days)
  const since = d.toISOString().slice(0, 10)
  const [campaigns, hourly, breakdown, sync] = await Promise.all([
    all<CampaignRow>('ads_campaign_daily', 'date,campaign_id,account_id,account_name,campaign_name,product_code,country_flag,status,daily_budget,spend,impressions,frequency,clicks,lpv,checkouts,orders_total,orders_approved,orders_individual,revenue,profit', since),
    all<HourlyRow>('sales_hourly', 'date,hour,investment,revenue,profit', since),
    all<BreakRow>('sales_breakdown', 'date,dimension,key,orders,revenue', since),
    sb().from('sync_runs').select('ran_at,status').order('id', { ascending: false }).limit(1),
  ])
  const fix = <T extends Record<string, any>>(rows: T[], keys: string[]) => rows.map((r) => { const o: any = { ...r }; for (const k of keys) if (k in o && o[k] !== null) o[k] = num(o[k]); return o as T })
  return {
    campaigns: fix(campaigns, ['daily_budget', 'spend', 'impressions', 'frequency', 'clicks', 'lpv', 'checkouts', 'orders_total', 'orders_approved', 'orders_individual', 'revenue', 'profit']),
    hourly: fix(hourly, ['hour', 'investment', 'revenue', 'profit']),
    breakdown: fix(breakdown, ['orders', 'revenue']),
    lastSync: (sync.data?.[0] as any)?.ran_at ?? null,
    lastStatus: (sync.data?.[0] as any)?.status ?? null,
  }
}

/** Sessão de login (e-mail e senha criados no Supabase). */
export function useCloudSession() {
  const snap = !!snapshot()
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(snap)
  useEffect(() => {
    if (snap) return
    sb().auth.getSession().then(({ data }) => { setSession(data.session); setReady(true) })
    const { data } = sb().auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [snap])
  return {
    ready,
    signedIn: snap || !!session,
    email: snap ? 'prévia' : session?.user.email ?? null,
    signIn: async (email: string, password: string) => {
      const { error } = await sb().auth.signInWithPassword({ email, password })
      if (error) throw new Error(error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos.' : error.message)
    },
    signOut: async () => { await sb().auth.signOut() },
  }
}
