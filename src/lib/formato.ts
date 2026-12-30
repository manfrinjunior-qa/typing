/** Formatação de números para a tela (pt-BR). */
export const formatarNumero = (n: number, casas = 0) => n.toLocaleString("pt-BR", { maximumFractionDigits: casas });

/** Precisão: arredonda na tela, mas mostra uma casa se o arredondamento esconderia que a meta não foi batida. */
export function formatarPrecisao(p: number, meta: number): string {
  return Math.round(p) >= meta && p < meta ? formatarNumero(p, 1) : formatarNumero(Math.round(p));
}
