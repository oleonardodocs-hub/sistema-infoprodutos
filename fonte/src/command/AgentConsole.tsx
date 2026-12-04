import { useEffect, useRef, useState } from 'react'
import { brl, pct, lastSnapDate, daysBetween, todayIso } from '../legacy/app.jsx'
import { byCountry, isOn, result, roas, roi, sum, type Row } from './metrics'
import { sound } from './fx'

type Msg = { who: 'agent' | 'me'; lines: string[] }
const n2 = (v: number | null) => (v === null ? '—' : v.toFixed(2).replace('.', ','))

export function analyze(kind: string, rows: Row[], period: string, lastBackupAt?: string): string[] {
  const tot = sum(rows.map((r) => r.t))
  const withSpend = rows.filter((r) => r.t.invested > 0)
  const today = todayIso()
  if (kind === 'resumo') {
    const best = [...withSpend].sort((a, b) => result(b.t) - result(a.t))[0]
    const worst = [...withSpend].sort((a, b) => result(a.t) - result(b.t))[0]
    const countries = byCountry(rows)
    return [
      `Período: ${period}. Analisei ${rows.length} produto(s).`,
      `Investido ${brl(tot.invested)}, faturamento líquido ${brl(tot.sales)}.`,
      `Resultado ${brl(result(tot))}, ROI ${pct(roi(tot))}, ROAS ${n2(roas(tot))}.`,
      best ? `Melhor desempenho: ${best.p.name} com ${brl(result(best.t))}.` : 'Nenhum produto com investimento no período.',
      worst && worst !== best ? `Pior desempenho: ${worst.p.name} com ${brl(result(worst.t))}.` : '',
      countries.length ? `Operando em ${countries.length} país(es): ${countries.map((c) => c.name).join(', ')}.` : '',
    ].filter(Boolean)
  }
  if (kind === 'escalar') {
    const good = withSpend.filter((r) => isOn(r.p) && (roas(r.t) ?? 0) >= 1.5 && result(r.t) > 0).sort((a, b) => (roas(b.t) ?? 0) - (roas(a.t) ?? 0))
    if (!good.length) return ['Nenhum produto ativo com ROAS acima de 1,5 no período.', 'Sugestão: segure o orçamento e foque em testar novos criativos antes de escalar.']
    return [
      ...good.map((r) => `${r.p.name} (${r.p.country || 'sem país'}): ROAS ${n2(roas(r.t))}, resultado ${brl(result(r.t))}. Candidato a escala.`),
      'Regra de bolso: suba o orçamento aos poucos (20% a 30% por vez) e acompanhe 48h antes do próximo aumento.',
    ]
  }
  if (kind === 'atencao') {
    const out: string[] = []
    for (const r of rows) {
      const ro = roas(r.t)
      if (r.t.invested > 0 && r.t.sales === 0) out.push(`${r.p.name}: ${brl(r.t.invested)} investidos e nenhuma venda no período.`)
      else if (ro !== null && ro < 1) out.push(`${r.p.name}: ROAS ${n2(ro)}, abaixo do empate. Revise criativos e oferta ou pause.`)
      if (isOn(r.p)) {
        const start = r.links.map((l: any) => l.startDate).filter(Boolean).sort()[0]
        const ref = lastSnapDate(r.links) || start
        if (ref && daysBetween(ref, today) >= 3) out.push(`${r.p.name}: valores sem atualizar há ${daysBetween(ref, today)} dias.`)
      }
      if (!r.code && r.p.country) out.push(`${r.p.name}: país "${r.p.country}" não reconhecido no mapa.`)
    }
    const bd = lastBackupAt ? daysBetween(String(lastBackupAt).slice(0, 10), today) : null
    if (bd === null || bd > 7) out.push(bd === null ? 'Nenhum backup feito ainda. Faça um em Backups.' : `Último backup há ${bd} dias. Faça um novo.`)
    return out.length ? out : ['Nada crítico agora. Operação estável.']
  }
  if (kind === 'paises') {
    const cs = byCountry(rows)
    if (!cs.length) return ['Nenhum país com produto no filtro atual.']
    return cs.map((c, i) => `${i + 1}. ${c.name}: ${c.products.length} produto(s), faturamento ${brl(c.t.sales)}, resultado ${brl(result(c.t))}.`)
  }
  return [
    'Por enquanto eu respondo aos comandos abaixo, com base nos seus dados.',
    'Na Fase 4, com a chave da API conectada, você poderá me perguntar qualquer coisa.',
  ]
}

const CMDS: [string, string][] = [['resumo', 'Resumo do período'], ['escalar', 'Onde escalar?'], ['atencao', 'O que precisa de atenção?'], ['paises', 'Desempenho por país']]

function guess(text: string) {
  const t = text.toLowerCase()
  if (/escal|aument|crescer/.test(t)) return 'escalar'
  if (/aten|alert|problem|ruim|pausar/.test(t)) return 'atencao'
  if (/pa[ií]s|mapa|onde/.test(t)) return 'paises'
  if (/resum|como|geral|result/.test(t)) return 'resumo'
  return 'outro'
}

export function AgentConsole({ rows, period, lastBackupAt, onClose }: { rows: Row[]; period: string; lastBackupAt?: string; onClose: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [typing, setTyping] = useState<string[] | null>(null)
  const [shown, setShown] = useState(0)
  const [q, setQ] = useState('')
  const end = useRef<HTMLDivElement>(null)

  const ask = (kind: string, label: string) => {
    if (typing) return
    sound.play('think')
    setMsgs((m) => [...m, { who: 'me', lines: [label] }])
    setTyping(analyze(kind, rows, period, lastBackupAt)); setShown(0)
  }
  useEffect(() => { ask('resumo', 'Resumo do período') }, []) // eslint-disable-line
  useEffect(() => {
    if (!typing) return
    const total = typing.join('\n').length
    if (shown >= total) { setMsgs((m) => [...m, { who: 'agent', lines: typing }]); setTyping(null); return }
    const t = setTimeout(() => setShown((s) => s + 3), 12)
    return () => clearTimeout(t)
  }, [typing, shown])
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [msgs, shown])
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [onClose])

  const partial = typing ? typing.join('\n').slice(0, shown).split('\n') : null
  return (
    <div className="ac-wrap" onClick={onClose}>
      <div className="ac" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Console do agente">
        <header>
          <span className="ac-orb"><i /><i /></span>
          <div><b>Agente Central</b><small>{typing ? 'analisando seus dados…' : `online · ${period}`}</small></div>
          <button className="ac-x" onClick={onClose} aria-label="Fechar">×</button>
        </header>
        <div className="ac-wave" data-on={typing ? '1' : '0'}>{Array.from({ length: 48 }, (_, i) => <i key={i} style={{ animationDelay: `${(i % 12) * 0.07}s` }} />)}</div>
        <div className="ac-log">
          {msgs.map((m, i) => (
            <div key={i} className={`ac-msg ${m.who === 'agent' ? 'bot' : 'me'}`}>{m.lines.map((l, j) => <p key={j}>{l}</p>)}</div>
          ))}
          {partial && <div className="ac-msg bot">{partial.map((l, j) => <p key={j}>{l}{j === partial.length - 1 && <span className="caret" />}</p>)}</div>}
          <div ref={end} />
        </div>
        <div className="ac-cmds">{CMDS.map(([k, l]) => <button key={k} disabled={!!typing} onClick={() => ask(k, l)}>{l}</button>)}</div>
        <form className="ac-ask" onSubmit={(e) => { e.preventDefault(); if (q.trim()) { ask(guess(q), q.trim()); setQ('') } }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pergunte ao agente (ex.: onde escalar?)" aria-label="Pergunta ao agente" />
          <button type="submit" disabled={!!typing}>Enviar</button>
        </form>
      </div>
    </div>
  )
}
