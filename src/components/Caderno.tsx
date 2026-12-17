import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { BookOpen, Copy, Printer, Search, X } from 'lucide-react'
import type { Note } from '../lib/types'
import { notaVazia } from '../lib/defaults'
import { cnpjClean } from '../lib/cnpj'
import { gerarTexto } from '../lib/generate'
import { copiarTexto } from '../lib/actions'
import { janela } from '../lib/janela'
import { fmtDate, parseISO } from '../lib/dates'
import { agruparPorDia, diaDaNota, diaDe, diaPorExtenso, inicioMes, inicioSemana, plural, rotuloDia } from '../lib/dias'
import { useNotes } from '../store/notes'
import { useModelo } from '../store/modelo'
import { useUi } from '../store/ui'
import { fecharCaderno, useCaderno } from '../store/caderno'
import { toast } from '../store/toast'
import { Button, IconButton, Tag, cx } from './ui'

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const SITUACAO: Record<Note['situacao'], { label: string; tone: 'ok' | 'warn' | 'muted' }> = {
  finalizada: { label: 'Finalizada', tone: 'ok' },
  aguardando: { label: 'Em aguardo', tone: 'warn' },
  analise: { label: 'Em análise', tone: 'muted' },
}

const feita = (n: Note) => n.situacao === 'finalizada'
const hora = (ts: number) => new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
const nome = (n: Note) => n.razaoSocial.trim() || 'Sem razão social'
const identificacao = (n: Note) => [n.proposta.trim() && `Proposta ${n.proposta.trim()}`, n.cnpj && `CNPJ ${n.cnpj}`].filter(Boolean).join(' · ')

/** No dia: primeiro as feitas, na ordem em que foram finalizadas; depois as em aberto. */
const ordemNoDia = (a: Note, b: Note) =>
  feita(a) !== feita(b) ? (feita(a) ? -1 : 1) : feita(a) ? a.finalizadaEm - b.finalizadaEm : a.createdAt - b.createdAt

/** Resumo do dia em texto, para mandar para a gestão. */
function resumoDoDia(dia: string, itens: Note[]) {
  const feitas = itens.filter(feita)
  const abertas = itens.filter((n) => !feita(n))
  const L = [`Resumo de ${fmtDate(parseISO(dia))} (${diaPorExtenso(dia).split(',')[0]})`, `Feitas: ${feitas.length}`]
  if (feitas.length) L.push('', ...feitas.map((n, i) => `${i + 1}. ${nome(n)}${identificacao(n) ? ` · ${identificacao(n)}` : ''}`))
  if (abertas.length)
    L.push('', `Em aberto: ${abertas.length}`, ...abertas.map((n) => `- ${nome(n)}${identificacao(n) ? ` · ${identificacao(n)}` : ''} (${SITUACAO[n.situacao].label.toLowerCase()})`))
  return L.join('\n')
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** Abre o dia numa página limpa e chama a impressão (dá para salvar em PDF). */
function imprimirDia(dia: string, itens: Note[]) {
  const w = window.open('', '_blank')
  if (!w) {
    toast('O navegador bloqueou a janela de impressão. Permita pop-ups para este site.', { type: 'warn' })
    return
  }
  const feitas = itens.filter(feita).length
  const corpo = itens
    .map(
      (n, i) => `<article>
  <h2>${i + 1}. ${esc(nome(n))}</h2>
  <p class="meta">${esc([identificacao(n), SITUACAO[n.situacao].label + (feita(n) ? ` às ${hora(n.finalizadaEm)}` : '')].filter(Boolean).join(' · '))}</p>
  <pre>${esc(gerarTexto(n) || '(sem texto)')}</pre>
</article>`,
    )
    .join('\n')
  w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Caderno · ${esc(fmtDate(parseISO(dia)))}</title>
<style>
  body { font: 13px/1.55 system-ui, -apple-system, "Segoe UI", sans-serif; color: #111; margin: 32px; }
  h1 { font-size: 18px; margin: 0 0 2px; }
  .sub { color: #555; margin: 0 0 20px; }
  article { border-top: 1px solid #ccc; padding: 12px 0; break-inside: avoid; }
  h2 { font-size: 14px; margin: 0 0 2px; }
  .meta { color: #555; margin: 0 0 8px; font-size: 12px; }
  pre { font: 12.5px/1.55 ui-monospace, Consolas, monospace; white-space: pre-wrap; word-break: break-word; margin: 0; }
</style></head><body>
<h1>${esc(diaPorExtenso(dia))}</h1>
<p class="sub">${esc(plural(feitas, 'proposta feita', 'propostas feitas'))}${itens.length > feitas ? ` · ${itens.length - feitas} em aberto` : ''}</p>
${corpo}
</body></html>`)
  w.document.close()
  w.focus()
  w.setTimeout(() => w.print(), 150)
}

/** Caderno: as propostas organizadas por dia, cada uma por extenso. */
export function CadernoDialog() {
  const aberto = useCaderno((s) => s.aberto)
  const diaPedido = useCaderno((s) => s.dia)
  const notes = useNotes((s) => s.notes)
  useModelo((s) => s.modelo) // o texto segue o modelo atual
  const [q, setQ] = useState('')

  useEffect(() => {
    if (!aberto) {
      setQ('')
      return
    }
    const w = janela()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fecharCaderno()
    }
    w.addEventListener('keydown', onKey)
    return () => w.removeEventListener('keydown', onKey)
  }, [aberto])

  const ativas = useMemo(() => notes.filter((n) => !n.excluidaEm && !notaVazia(n)), [notes])

  const dias = useMemo(() => {
    const termo = semAcento(q.trim())
    const digitos = cnpjClean(q)
    const lista = termo
      ? ativas.filter(
          (n) =>
            semAcento(`${n.razaoSocial} ${n.proposta} ${n.cnpj} ${n.anotacoes} ${n.alinhamento}`).includes(termo) ||
            (digitos.length >= 3 && (cnpjClean(n.cnpj).includes(digitos) || n.filiais.some((f) => f.cnpj.includes(digitos)))),
        )
      : ativas
    return agruparPorDia([...lista].sort(ordemNoDia), diaDaNota)
  }, [ativas, q])

  // Totais de feitas (finalizadas): hoje, na semana e no mês.
  const totais = useMemo(() => {
    const hoje = diaDe(Date.now())
    const sem = inicioSemana()
    const mes = inicioMes()
    const t = { hoje: 0, semana: 0, mes: 0 }
    for (const n of ativas) {
      if (!feita(n) || !n.finalizadaEm) continue
      const d = diaDe(n.finalizadaEm)
      if (d === hoje) t.hoje++
      if (d >= sem) t.semana++
      if (d >= mes) t.mes++
    }
    return t
  }, [ativas])

  const sel = dias.some((d) => d.dia === diaPedido) ? diaPedido : (dias[0]?.dia ?? '')
  const buscando = !!q.trim()
  const visiveis = buscando ? dias : dias.filter((d) => d.dia === sel)
  const doDia = dias.find((d) => d.dia === sel)?.itens ?? []

  const abrirNota = (id: string) => {
    useNotes.getState().abrir(id)
    useUi.getState().setNav(false)
    fecharCaderno()
    janela().scrollTo({ top: 0 })
  }

  const copiarResumo = async () => {
    if (!sel) return
    const ok = await copiarTexto(resumoDoDia(sel, doDia))
    toast(ok ? `Resumo de ${rotuloDia(sel).toLowerCase()} copiado` : 'Não foi possível copiar', { type: ok ? 'success' : 'danger' })
  }

  return (
    <AnimatePresence>
      {aberto && (
        <motion.div
          className="fixed inset-0 z-[65] grid place-items-center bg-black/40 p-2 sm:p-5"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={fecharCaderno}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="caderno-titulo"
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full max-h-[920px] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-pop"
          >
            {/* Cabeçalho */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-5 py-3.5">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <BookOpen className="size-5 shrink-0 text-fg-3" />
                <div className="min-w-0">
                  <h2 id="caderno-titulo" className="text-[16px] font-semibold">
                    Caderno
                  </h2>
                  <p className="text-[12.5px] text-fg-3 tabular-nums">
                    Feitas: hoje <span className="font-semibold text-fg">{totais.hoje}</span> · semana{' '}
                    <span className="font-semibold text-fg">{totais.semana}</span> · mês <span className="font-semibold text-fg">{totais.mes}</span>
                  </p>
                </div>
              </div>
              <label className="flex h-9 w-full items-center gap-2 rounded-md border border-line-strong bg-surface px-2.5 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary sm:w-72">
                <Search className="size-4 shrink-0 text-fg-3" />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Buscar em todas: nome, CNPJ, proposta"
                  aria-label="Buscar no caderno"
                  className="h-full min-w-0 flex-1 bg-transparent text-[13.5px] text-fg outline-none placeholder:text-fg-3 [&::-webkit-search-cancel-button]:hidden"
                />
                {q && (
                  <button onClick={() => setQ('')} className="text-fg-3 hover:text-fg" aria-label="Limpar busca">
                    <X className="size-3.5" />
                  </button>
                )}
              </label>
              <IconButton label="Fechar caderno" onClick={fecharCaderno}>
                <X />
              </IconButton>
            </div>

            <div className="grid min-h-0 flex-1 md:grid-cols-[220px_minmax(0,1fr)]">
              {/* Dias */}
              <nav aria-label="Dias" className="min-h-0 overflow-y-auto border-line p-2 max-md:max-h-40 max-md:border-b md:border-r">
                {dias.length ? (
                  <ul className="grid gap-0.5">
                    {dias.map((d) => {
                      const f = d.itens.filter(feita).length
                      const a = d.itens.length - f
                      const ativo = !buscando && d.dia === sel
                      return (
                        <li key={d.dia}>
                          <button
                            type="button"
                            onClick={() => {
                              useCaderno.setState({ dia: d.dia })
                              setQ('')
                            }}
                            aria-current={ativo ? 'true' : undefined}
                            className={cx(
                              'relative grid w-full gap-0.5 rounded-sm px-3 py-2 text-left transition-colors',
                              ativo ? 'bg-surface-3' : 'hover:bg-surface-2',
                            )}
                          >
                            {ativo && <span className="absolute inset-y-0 left-0 w-0.5 bg-primary" />}
                            <span className="text-[13px] font-medium text-fg">{rotuloDia(d.dia)}</span>
                            <span className="text-[11.5px] text-fg-3 tabular-nums">
                              {plural(f, 'feita', 'feitas')}
                              {a > 0 && ` · ${a} em aberto`}
                            </span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <p className="px-3 py-6 text-center text-[12.5px] text-fg-3">{buscando ? 'Nada encontrado.' : 'Nenhuma proposta ainda.'}</p>
                )}
              </nav>

              {/* Propostas do dia, por extenso */}
              <div className="min-h-0 overflow-y-auto">
                {visiveis.map((g) => {
                  const f = g.itens.filter(feita).length
                  return (
                    <section key={g.dia} className="px-5 pt-4 pb-6 sm:px-7">
                      <div className="sticky top-0 z-10 -mx-5 mb-3 flex flex-wrap items-end gap-x-3 gap-y-2 border-b border-line bg-surface px-5 pt-1 pb-3 sm:-mx-7 sm:px-7">
                        <div className="min-w-0 flex-1">
                          <h3 className="text-[15px] font-semibold first-letter:uppercase">{diaPorExtenso(g.dia)}</h3>
                          <p className="text-[12.5px] text-fg-3 tabular-nums">
                            {plural(f, 'proposta feita', 'propostas feitas')}
                            {g.itens.length > f && ` · ${g.itens.length - f} em aberto`}
                          </p>
                        </div>
                        {!buscando && (
                          <div className="flex gap-1.5">
                            <Button size="sm" variant="outline" onClick={() => void copiarResumo()} title="Lista do dia, pronta para mandar">
                              <Copy /> Copiar resumo do dia
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => imprimirDia(g.dia, g.itens)} title="Imprimir ou salvar em PDF">
                              <Printer /> Imprimir / PDF
                            </Button>
                          </div>
                        )}
                      </div>
                      <ol className="grid gap-3">
                        {g.itens.map((n, i) => (
                          <Pagina key={n.id} n={n} i={i} onAbrir={() => abrirNota(n.id)} />
                        ))}
                      </ol>
                    </section>
                  )
                })}
                {!visiveis.length && (
                  <p className="px-6 py-16 text-center text-[13px] text-fg-3">
                    {buscando ? <>Nada encontrado para “{q}”.</> : 'As propostas aparecem aqui, separadas pelo dia em que foram finalizadas.'}
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Uma proposta por extenso, como uma página do caderno. */
function Pagina({ n, i, onAbrir }: { n: Note; i: number; onAbrir: () => void }) {
  const texto = gerarTexto(n)
  const s = SITUACAO[n.situacao]
  return (
    <li className="rounded-md border border-line">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-line px-4 py-2.5">
        <span className="text-[12px] font-semibold text-fg-3 tabular-nums">{i + 1}</span>
        <button
          type="button"
          onClick={onAbrir}
          title="Abrir esta anotação"
          className="min-w-0 truncate text-left text-[14px] font-semibold text-fg hover:text-primary-ink hover:underline"
        >
          {nome(n)}
        </button>
        <Tag tone={s.tone}>{s.label}</Tag>
        <span className="ml-auto text-[12px] whitespace-nowrap text-fg-3 tabular-nums">
          {feita(n) && n.finalizadaEm ? `finalizada às ${hora(n.finalizadaEm)}` : `criada às ${hora(n.createdAt)}`}
        </span>
      </div>
      <pre className="px-4 py-3 font-mono text-[12.5px] leading-[1.6] break-words whitespace-pre-wrap text-fg">{texto || 'Sem informações preenchidas.'}</pre>
    </li>
  )
}
