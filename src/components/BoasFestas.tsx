import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { TreePine, X } from 'lucide-react'
import { toISO, today } from '../lib/dates'
import { contagemFestas, emFestas } from '../lib/festas'

const CHAVE = 'bloco-poderes:boas-festas'
const DURACAO_MS = 4500
const LUZES = ['bg-bad', 'bg-ok', 'bg-warn', 'bg-primary']

/** Mensagem de fim de ano: aparece na primeira abertura do dia, durante as festas, e some sozinha. */
export function BoasFestas() {
  const [aberta, setAberta] = useState(false)

  useEffect(() => {
    if (!emFestas()) return
    const hoje = toISO(today())
    try {
      if (localStorage.getItem(CHAVE) === hoje) return
    } catch {
      return
    }
    let timer = 0
    let fechar = 0
    // Espera a tela de carregamento (ou o aviso de novidades) sair.
    const tentar = () => {
      if (document.getElementById('splash')) {
        timer = window.setTimeout(tentar, 400)
        return
      }
      try {
        localStorage.setItem(CHAVE, hoje)
      } catch {
        /* sem armazenamento: mostra mesmo assim */
      }
      setAberta(true)
      fechar = window.setTimeout(() => setAberta(false), DURACAO_MS)
    }
    timer = window.setTimeout(tentar, 300)
    return () => {
      window.clearTimeout(timer)
      window.clearTimeout(fechar)
    }
  }, [])

  return (
    <AnimatePresence>
      {aberta && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: -16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, transition: { duration: 0.2 } }}
          transition={{ type: 'spring', stiffness: 320, damping: 26 }}
          className="fixed inset-x-0 top-4 z-[75] mx-auto w-[min(380px,calc(100%-2rem))] overflow-hidden rounded-2xl border border-line bg-surface shadow-pop"
        >
          {/* Pisca-pisca */}
          <div className="flex justify-center gap-3 pt-3" aria-hidden="true">
            {Array.from({ length: 9 }, (_, i) => (
              <motion.span
                key={i}
                className={`size-1.5 rounded-full ${LUZES[i % LUZES.length]}`}
                animate={{ opacity: [0.35, 1, 0.35] }}
                transition={{ duration: 1.4, repeat: Infinity, delay: (i % 3) * 0.45 }}
              />
            ))}
          </div>
          <div className="flex items-center gap-3.5 px-5 pt-2.5 pb-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-ok-soft text-ok">
              <TreePine className="size-6" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[17px] leading-tight font-semibold text-fg">Boas festas, equipe!</p>
              <p className="mt-0.5 text-[13px] text-fg-2">{contagemFestas()}</p>
            </div>
            <button
              type="button"
              onClick={() => setAberta(false)}
              aria-label="Fechar"
              className="grid size-7 shrink-0 place-items-center self-start rounded-lg text-fg-3 transition-colors hover:bg-surface-3 hover:text-fg"
            >
              <X className="size-3.5" />
            </button>
          </div>
          <motion.div
            className="h-0.5 origin-left bg-ok"
            initial={{ scaleX: 1 }}
            animate={{ scaleX: 0 }}
            transition={{ duration: DURACAO_MS / 1000, ease: 'linear' }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
