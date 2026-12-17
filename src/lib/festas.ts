import { daysBetween, today } from './dates'

/** Fim de ano: de 1º de dezembro a 6 de janeiro (Dia de Reis). Fora disso, nada aparece. */
export function emFestas(d = today()) {
  return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6)
}

/** "Faltam 8 dias para o Natal"; depois do Natal, a contagem para o Ano Novo. Fora das festas: null. */
export function contagemFestas(d = today()): string | null {
  if (!emFestas(d)) return null
  if (d.getMonth() === 0) return 'Feliz Ano Novo!'
  const natal = new Date(d.getFullYear(), 11, 25)
  const anoNovo = new Date(d.getFullYear() + 1, 0, 1)
  const faltam = (alvo: Date, nome: string) => {
    const n = daysBetween(d, alvo)
    return n === 1 ? `Amanhã é ${nome}!` : `Faltam ${n} dias para o ${nome}`
  }
  if (d < natal) return faltam(natal, 'Natal')
  if (d.getDate() === 25) return 'Feliz Natal!'
  return faltam(anoNovo, 'Ano Novo')
}
