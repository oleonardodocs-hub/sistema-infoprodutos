declare module '*/legacy/app.jsx' {
  import type { FC } from 'react'
  export const LegacyApp: FC<{ repo?: unknown }>
  /* Helpers do código legado (sem tipagem). */
  export const useData: any, sumLinks: any, resultOf: any, roiOf: any, roasOf: any, brl: any, pct: any
  export const lastSnapDate: any, daysBetween: any, todayIso: any, byDate: any, fmtDate: any
  export const Lx_Card: any, Lx_Product: any, Lx_stageOf: any, Lx_STAGES: any, newProduct: any, Field: any
  export const Lx_activeUse: any, accountLimit: any, DataProvider: any, BackupPanel: any, DomainsPanel: any, AssetsPanel: any
}
