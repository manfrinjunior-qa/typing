/**
 * Envoltório comum das rotas de API: ID de requisição, log de acesso,
 * proteção CSRF por Origin nas mutações (RNF-01) e tratamento central de erros.
 */
import { randomUUID } from "node:crypto";
import type { z } from "zod";
import { logger } from "@/lib/logger";
import { ErroDominio, respostaDeErro } from "./erros";

const METODOS_MUTACAO = new Set(["POST", "PUT", "PATCH", "DELETE"]);
export const LIMITE_CORPO_PADRAO = 16 * 1024;

/**
 * CSRF: com SameSite=Lax o cookie já não vai em POST entre sites; além disso,
 * se o navegador informar Origin, ele precisa ser o da própria aplicação.
 */
export function origemPermitida(req: Request): boolean {
  if (!METODOS_MUTACAO.has(req.method)) return true;
  const origem = req.headers.get("origin");
  if (!origem) return true; // clientes fora do navegador não enviam Origin nem sofrem CSRF
  const permitidas = new Set<string>([new URL(req.url).origin]);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (host) {
    const proto = req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol.replace(":", "");
    permitidas.add(`${proto}://${host}`);
  }
  if (process.env.APP_URL) permitidas.add(new URL(process.env.APP_URL).origin);
  return permitidas.has(origem);
}

type Handler<C> = (req: Request, ctx: C, reqId: string) => Promise<Response>;

export function rota<C = unknown>(nome: string, handler: Handler<C>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    const reqId = req.headers.get("x-request-id") ?? randomUUID();
    const inicio = performance.now();
    let resposta: Response;
    try {
      if (!origemPermitida(req)) {
        throw new ErroDominio("SEM_PERMISSAO", "Origem da requisição não permitida.");
      }
      resposta = await handler(req, ctx, reqId);
      resposta.headers.set("x-request-id", reqId);
    } catch (e) {
      resposta = respostaDeErro(e, reqId, nome);
    }
    logger.info("requisicao", {
      reqId,
      rota: nome,
      metodo: req.method,
      status: resposta.status,
      duracaoMs: Math.round(performance.now() - inicio),
    });
    return resposta;
  };
}

/** Lê o corpo JSON respeitando um limite de tamanho e valida com Zod. */
export async function lerJson<T extends z.ZodType>(
  req: Request,
  esquema: T,
  limiteBytes = LIMITE_CORPO_PADRAO,
): Promise<z.infer<T>> {
  const declarado = Number(req.headers.get("content-length") ?? "0");
  if (declarado > limiteBytes) throw new ErroDominio("CORPO_GRANDE", "Requisição grande demais.");
  const texto = await req.text();
  if (Buffer.byteLength(texto, "utf8") > limiteBytes) {
    throw new ErroDominio("CORPO_GRANDE", "Requisição grande demais.");
  }
  const json: unknown = texto.length ? JSON.parse(texto) : {};
  return esquema.parse(json);
}

export function semConteudo(headers?: HeadersInit): Response {
  return new Response(null, { status: 204, headers });
}
