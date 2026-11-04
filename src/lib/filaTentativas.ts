/**
 * Fila local de tentativas (RF-012, AC-022, T035).
 *
 * A tentativa é gravada no navegador ANTES do envio. Se a rede falhar, ela é
 * reenviada com espera crescente (1 s, 2 s, 4 s… até 60 s) e também ao reabrir
 * qualquer página do aluno. O servidor é idempotente pelo id, então reenviar
 * nunca duplica.
 */
import type { ToqueCompacto } from "@/typing-engine";

export type ItemFila = {
  id: string;
  licaoId: string;
  variacao: number;
  versao: number;
  registro: ToqueCompacto[];
  criadoEm: number;
};

export type Envio =
  | { ok: true; corpo: unknown }
  | { ok: false; definitivo: true; status: number; mensagem: string }
  | { ok: false; definitivo: false };

const CHAVE = "teclar:fila-tentativas";
const ESPERA_MAX_MS = 60_000;
/** Tentativas antigas demais são descartadas (o servidor também as recusaria). */
const VALIDADE_MS = 7 * 24 * 3600_000;

type Armazenamento = Pick<Storage, "getItem" | "setItem">;

function armazenamento(): Armazenamento | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function lerFila(s: Armazenamento | null = armazenamento()): ItemFila[] {
  if (!s) return [];
  try {
    const itens = JSON.parse(s.getItem(CHAVE) ?? "[]") as ItemFila[];
    return Array.isArray(itens) ? itens.filter((i) => Date.now() - i.criadoEm < VALIDADE_MS) : [];
  } catch {
    return [];
  }
}

function gravar(itens: ItemFila[], s: Armazenamento | null = armazenamento()) {
  try {
    s?.setItem(CHAVE, JSON.stringify(itens));
  } catch {
    // armazenamento cheio ou bloqueado: segue só com o envio direto
  }
}

export function enfileirar(item: ItemFila, s = armazenamento()) {
  const itens = lerFila(s).filter((i) => i.id !== item.id);
  itens.push(item);
  gravar(itens, s);
}

export function remover(id: string, s = armazenamento()) {
  gravar(
    lerFila(s).filter((i) => i.id !== id),
    s,
  );
}

export function esperaParaTentativa(n: number): number {
  return Math.min(ESPERA_MAX_MS, 1000 * 2 ** n);
}

export async function enviarItem(item: ItemFila, fetcher: typeof fetch = fetch): Promise<Envio> {
  let r: Response;
  try {
    r = await fetcher("/api/tentativas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        id: item.id,
        licaoId: item.licaoId,
        variacao: item.variacao,
        versao: item.versao,
        registro: item.registro,
      }),
    });
  } catch {
    return { ok: false, definitivo: false };
  }
  // 5xx e 429 são temporários; 4xx restantes são definitivos (ex.: 422 implausível).
  if (r.status >= 500 || r.status === 429 || r.status === 408) return { ok: false, definitivo: false };
  const corpo = await r.json().catch(() => null);
  if (!r.ok) {
    return { ok: false, definitivo: true, status: r.status, mensagem: corpo?.erro?.mensagem ?? "Não foi possível salvar a tentativa." };
  }
  return { ok: true, corpo };
}

/**
 * Envia um item insistindo com espera crescente até conseguir ou receber um
 * erro definitivo. `cancelado` permite parar quando a tela é desmontada.
 */
export async function enviarComReenvio(
  item: ItemFila,
  opcoes: { cancelado?: () => boolean; aoFalharTemporariamente?: (tentativa: number) => void; fetcher?: typeof fetch; dormir?: (ms: number) => Promise<void> } = {},
): Promise<Envio> {
  const dormir = opcoes.dormir ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  for (let n = 0; ; n++) {
    if (opcoes.cancelado?.()) return { ok: false, definitivo: false };
    const r = await enviarItem(item, opcoes.fetcher);
    if (r.ok || r.definitivo) {
      remover(item.id);
      return r;
    }
    opcoes.aoFalharTemporariamente?.(n);
    await dormir(esperaParaTentativa(n));
  }
}

/** Reenvia o que ficou pendente de visitas anteriores. Uma passada; sem bloquear a página. */
export async function sincronizarPendentes(fetcher: typeof fetch = fetch): Promise<number> {
  let enviados = 0;
  for (const item of lerFila()) {
    const r = await enviarItem(item, fetcher);
    if (r.ok || r.definitivo) {
      remover(item.id);
      if (r.ok) enviados++;
    }
  }
  return enviados;
}
