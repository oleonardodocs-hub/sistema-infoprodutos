import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { loadCloud, useCloudSession, type CloudData } from './cloud'

export type Cloud = { data: CloudData | null; error: string | null; reload: () => void; session: ReturnType<typeof useCloudSession> }
export const CloudCtx = createContext<Cloud>(null as any)
export const useCloud = () => useContext(CloudCtx)

/** Carrega os dados reais uma vez para o sistema todo (Centro de Comando e Dashboard Sales) e renova a cada 10 minutos. */
export function CloudProvider({ children }: { children: ReactNode }) {
  const session = useCloudSession()
  const [data, setData] = useState<CloudData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!session.signedIn) { setData(null); return }
    let live = true
    setError(null)
    loadCloud().then((d) => live && setData(d)).catch((e) => live && setError(e.message || String(e)))
    const t = setInterval(() => setN((x) => x + 1), 10 * 60 * 1000)
    return () => { live = false; clearInterval(t) }
  }, [session.signedIn, n])
  return <CloudCtx.Provider value={{ data, error, reload: () => setN((x) => x + 1), session }}>{children}</CloudCtx.Provider>
}

export function ago(iso: string | null) {
  if (!iso) return 'ainda não sincronizado'
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  return m < 1 ? 'agora há pouco' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.floor(m / 60)} h` : `há ${Math.floor(m / 1440)} dia(s)`
}
