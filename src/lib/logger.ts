/**
 * Logger JSON estruturado (RNF-08). Uma linha por evento, sem dados sensíveis:
 * campos com nomes de segredo são mascarados por segurança.
 */
type Nivel = "debug" | "info" | "warn" | "error";
const PESO: Record<Nivel, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const SENSIVEIS = /senha|password|token|cookie|registro|authorization/i;

function limpar(dados: Record<string, unknown>): Record<string, unknown> {
  const saida: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(dados)) {
    if (SENSIVEIS.test(k)) saida[k] = "[omitido]";
    else if (v instanceof Error) saida[k] = { nome: v.name, mensagem: v.message, stack: v.stack };
    else saida[k] = v;
  }
  return saida;
}

function emitir(nivel: Nivel, msg: string, dados: Record<string, unknown> = {}) {
  const minimo = (process.env.LOG_LEVEL as Nivel | undefined) ?? "info";
  if (PESO[nivel] < (PESO[minimo] ?? 20)) return;
  if (process.env.NODE_ENV === "test" && nivel !== "error") return;
  const linha = JSON.stringify({ nivel, hora: new Date().toISOString(), msg, ...limpar(dados) });
  if (nivel === "error" || nivel === "warn") console.error(linha);
  else console.log(linha);
}

export const logger = {
  debug: (msg: string, dados?: Record<string, unknown>) => emitir("debug", msg, dados),
  info: (msg: string, dados?: Record<string, unknown>) => emitir("info", msg, dados),
  warn: (msg: string, dados?: Record<string, unknown>) => emitir("warn", msg, dados),
  error: (msg: string, dados?: Record<string, unknown>) => emitir("error", msg, dados),
};
