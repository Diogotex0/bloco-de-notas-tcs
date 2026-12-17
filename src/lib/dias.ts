import type { Note } from './types'
import { addDays, fmtDate, parseISO, toISO, today } from './dates'

/** Dia (AAAA-MM-DD) de um instante. */
export const diaDe = (ts: number) => toISO(new Date(ts))

/** Dia em que a anotação conta: o da finalização; se ainda não foi finalizada, o da criação. */
export const diaDaNota = (n: Note) => diaDe(n.situacao === 'finalizada' && n.finalizadaEm ? n.finalizadaEm : n.createdAt)

const SEMANA = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.']

/** "Hoje", "Ontem" ou "seg., 14/12" (com o ano, se não for o atual). */
export function rotuloDia(iso: string) {
  const d = parseISO(iso)
  if (!d) return iso
  const hoje = today()
  if (iso === toISO(hoje)) return 'Hoje'
  if (iso === toISO(addDays(hoje, -1))) return 'Ontem'
  const data = fmtDate(d)
  return `${SEMANA[d.getDay()]}, ${d.getFullYear() === hoje.getFullYear() ? data.slice(0, 5) : data}`
}

/** "quinta-feira, 17 de dezembro de 2026". */
export function diaPorExtenso(iso: string) {
  const d = parseISO(iso)
  if (!d) return iso
  return d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

/** Segunda-feira da semana atual (AAAA-MM-DD). */
export function inicioSemana() {
  const h = today()
  return toISO(addDays(h, -((h.getDay() + 6) % 7)))
}

/** Primeiro dia do mês atual (AAAA-MM-DD). */
export function inicioMes() {
  const h = today()
  return toISO(new Date(h.getFullYear(), h.getMonth(), 1))
}

/** Agrupa por dia, do mais recente para o mais antigo, mantendo a ordem de cada grupo. */
export function agruparPorDia<T>(itens: T[], dia: (x: T) => string): { dia: string; itens: T[] }[] {
  const mapa = new Map<string, T[]>()
  for (const x of itens) {
    const k = dia(x)
    const l = mapa.get(k)
    if (l) l.push(x)
    else mapa.set(k, [x])
  }
  return [...mapa.entries()].sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0)).map(([dia, itens]) => ({ dia, itens }))
}

export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`
