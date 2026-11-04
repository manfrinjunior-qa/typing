/** Chamadas do navegador para a API, com o formato de erro padrão (plan §7). */
export type ErroApi = { status: number; codigo: string; mensagem: string; campos: Record<string, string> };

export class FalhaApi extends Error {
  constructor(readonly erro: ErroApi) {
    super(erro.mensagem);
  }
}

export async function api<T>(caminho: string, init: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  let r: Response;
  try {
    r = await fetch(caminho, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers: init.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      credentials: "same-origin",
      signal: init.signal,
    });
  } catch {
    throw new FalhaApi({ status: 0, codigo: "REDE", mensagem: "Sem conexão. Verifique a internet e tente de novo.", campos: {} });
  }
  const texto = await r.text();
  const corpo = texto ? JSON.parse(texto) : null;
  if (!r.ok) {
    throw new FalhaApi({
      status: r.status,
      codigo: corpo?.erro?.codigo ?? "INTERNO",
      mensagem: corpo?.erro?.mensagem ?? "Ocorreu um erro inesperado.",
      campos: corpo?.erro?.campos ?? {},
    });
  }
  return corpo as T;
}
