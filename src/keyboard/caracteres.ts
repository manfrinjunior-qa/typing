/**
 * Conjunto de caracteres permitido no conteúdo das lições (plan.md, seção 8.3)
 * e normalização do conteúdo em variações (RF-005, RF-015).
 */

const LETRAS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const ACENTUADAS = "çÇáàâãéêíóôõúüÁÀÂÃÉÊÍÓÔÕÚÜ";
const DIGITOS = "0123456789";
const SIMBOLOS = ".,;:!?-'\"()/@#$%&*+=_[]{}<>\\|~^´`";

export const CARACTERES_PERMITIDOS: ReadonlySet<string> = new Set(
  [...LETRAS, ...ACENTUADAS, ...DIGITOS, ...SIMBOLOS, " "],
);

export const LIMITES_CONTEUDO = {
  maxCaracteresPorVariacao: 2000,
  maxVariacoes: 20,
} as const;

export type ResultadoValidacao =
  | { ok: true; variacoes: string[] }
  | { ok: false; motivo: "caractere"; posicao: number; caractere: string }
  | { ok: false; motivo: "vazio" }
  | { ok: false; motivo: "muitas-variacoes"; quantidade: number }
  | { ok: false; motivo: "variacao-longa"; variacao: number; tamanho: number };

function normalizarQuebras(texto: string): string {
  return texto.normalize("NFC").replace(/\r\n?/g, "\n");
}

/**
 * Separa o conteúdo em variações: blocos separados por uma ou mais linhas em branco.
 * Dentro de cada variação, as quebras de linha viram um espaço e as bordas são aparadas.
 */
export function separarVariacoes(conteudo: string): string[] {
  return normalizarQuebras(conteudo)
    .split(/\n[ \t]*\n/)
    .map((bloco) =>
      bloco
        .split("\n")
        .map((linha) => linha.trim())
        .filter((linha) => linha.length > 0)
        .join(" "),
    )
    .filter((v) => v.length > 0);
}

/**
 * Valida o conteúdo de uma lição. A posição de um caractere inválido é 1-based
 * e conta sobre o texto como foi digitado (após normalizar quebras de linha).
 */
export function validarConteudo(conteudo: string): ResultadoValidacao {
  const texto = normalizarQuebras(conteudo);
  let posicao = 0;
  for (const caractere of texto) {
    posicao++;
    if (caractere === "\n") continue;
    if (!CARACTERES_PERMITIDOS.has(caractere)) {
      return { ok: false, motivo: "caractere", posicao, caractere };
    }
  }

  const variacoes = separarVariacoes(texto);
  if (variacoes.length === 0) return { ok: false, motivo: "vazio" };
  if (variacoes.length > LIMITES_CONTEUDO.maxVariacoes) {
    return { ok: false, motivo: "muitas-variacoes", quantidade: variacoes.length };
  }
  const longa = variacoes.findIndex((v) => [...v].length > LIMITES_CONTEUDO.maxCaracteresPorVariacao);
  if (longa >= 0) {
    return { ok: false, motivo: "variacao-longa", variacao: longa + 1, tamanho: [...variacoes[longa]!].length };
  }
  return { ok: true, variacoes };
}

export function mensagemValidacaoConteudo(r: Exclude<ResultadoValidacao, { ok: true }>): string {
  switch (r.motivo) {
    case "caractere": {
      const visivel = r.caractere === "\t" ? "tabulação" : `"${r.caractere}"`;
      return `Caractere não permitido (${visivel}) na posição ${r.posicao}.`;
    }
    case "vazio":
      return "Informe o texto da lição.";
    case "muitas-variacoes":
      return `São permitidas até ${LIMITES_CONTEUDO.maxVariacoes} variações (há ${r.quantidade}).`;
    case "variacao-longa":
      return `A variação ${r.variacao} tem ${r.tamanho} caracteres; o máximo é ${LIMITES_CONTEUDO.maxCaracteresPorVariacao}.`;
  }
}
