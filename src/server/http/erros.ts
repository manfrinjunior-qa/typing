/**
 * Erros de domínio e tratador central das rotas de API (plan.md, seção 12).
 * O cliente recebe só { erro: { codigo, mensagem, campos? } }, nunca stack trace.
 */
import { ZodError } from "zod";
import { logger } from "@/lib/logger";
import { camposDoZod } from "@/lib/zodCampos";

export { camposDoZod };

export type CodigoErro =
  | "VALIDACAO"
  | "NAO_AUTENTICADO"
  | "SEM_PERMISSAO"
  | "NAO_ENCONTRADO"
  | "CONFLITO"
  | "LIMITE_EXCEDIDO"
  | "IMPLAUSIVEL"
  | "CORPO_GRANDE"
  | "INTERNO";

const STATUS: Record<CodigoErro, number> = {
  VALIDACAO: 400,
  NAO_AUTENTICADO: 401,
  SEM_PERMISSAO: 403,
  NAO_ENCONTRADO: 404,
  CONFLITO: 409,
  CORPO_GRANDE: 413,
  IMPLAUSIVEL: 422,
  LIMITE_EXCEDIDO: 429,
  INTERNO: 500,
};

export class ErroDominio extends Error {
  constructor(
    readonly codigo: CodigoErro,
    mensagem: string,
    readonly campos?: Record<string, string>,
    readonly cabecalhos?: Record<string, string>,
  ) {
    super(mensagem);
    this.name = "ErroDominio";
  }
  get status() {
    return STATUS[this.codigo];
  }
}

export const erros = {
  validacao: (mensagem: string, campos?: Record<string, string>) => new ErroDominio("VALIDACAO", mensagem, campos),
  naoAutenticado: () => new ErroDominio("NAO_AUTENTICADO", "Faça login para continuar."),
  semPermissao: (mensagem = "Você não tem acesso a este recurso.") => new ErroDominio("SEM_PERMISSAO", mensagem),
  naoEncontrado: (mensagem = "Não encontrado.") => new ErroDominio("NAO_ENCONTRADO", mensagem),
  conflito: (mensagem: string, campos?: Record<string, string>) => new ErroDominio("CONFLITO", mensagem, campos),
  limite: (retryAfterS: number) =>
    new ErroDominio("LIMITE_EXCEDIDO", "Muitas tentativas. Aguarde um pouco e tente de novo.", undefined, {
      "Retry-After": String(retryAfterS),
    }),
  implausivel: (motivo: string) => new ErroDominio("IMPLAUSIVEL", `Tentativa recusada: ${motivo}.`),
};

function corpoErro(codigo: CodigoErro, mensagem: string, campos?: Record<string, string>) {
  return { erro: { codigo, mensagem, ...(campos ? { campos } : {}) } };
}

/** Violação de unicidade do Postgres vinda do Prisma (com ou sem driver adapter). */
export function ehViolacaoUnicidade(e: unknown): boolean {
  if (typeof e !== "object" || e === null) return false;
  const err = e as { code?: string; cause?: { code?: string }; meta?: { driverAdapterError?: { cause?: { originalCode?: string } } } };
  return (
    err.code === "P2002" ||
    err.code === "23505" ||
    err.cause?.code === "23505" ||
    err.meta?.driverAdapterError?.cause?.originalCode === "23505"
  );
}

export function respostaDeErro(e: unknown, reqId: string, rota: string): Response {
  const headers: Record<string, string> = { "x-request-id": reqId };
  if (e instanceof ErroDominio) {
    if (e.status >= 500) logger.error("erro de domínio", { reqId, rota, erro: e });
    return Response.json(corpoErro(e.codigo, e.message, e.campos), {
      status: e.status,
      headers: { ...headers, ...e.cabecalhos },
    });
  }
  if (e instanceof ZodError) {
    return Response.json(corpoErro("VALIDACAO", "Revise os campos destacados.", camposDoZod(e)), {
      status: 400,
      headers,
    });
  }
  if (e instanceof SyntaxError) {
    return Response.json(corpoErro("VALIDACAO", "Corpo da requisição inválido."), { status: 400, headers });
  }
  logger.error("erro inesperado", { reqId, rota, erro: e instanceof Error ? e : String(e) });
  return Response.json(corpoErro("INTERNO", "Ocorreu um erro inesperado. Tente de novo."), {
    status: 500,
    headers,
  });
}
