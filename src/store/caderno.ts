import { create } from 'zustand'

/** Caderno: todas as propostas por dia, por extenso. `dia` vazio = o dia mais recente. */
export const useCaderno = create<{ aberto: boolean; dia: string }>(() => ({ aberto: false, dia: '' }))

export const abrirCaderno = (dia = '') => useCaderno.setState({ aberto: true, dia })
export const fecharCaderno = () => useCaderno.setState({ aberto: false })
