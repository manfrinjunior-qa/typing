/** Músicas começadas e modo bilíngue preferido, guardados só no navegador. */
import type { ModoIngles, ToqueCompacto } from "@/typing-engine";
import { CHAVE_MUSICAS, EVENTO } from "./progressoLocal";

export type Andamento = { versao: number; modo: ModoIngles | null; registro: ToqueCompacto[]; linhaAtual: number; em: number };
export type MusicasLocal = { andamento: Record<string, Andamento>; modo: ModoIngles | null };
export const SEM_MUSICAS: MusicasLocal = { andamento: {}, modo: null };

let brutoLido: string | null = null;
let lido = SEM_MUSICAS;

/** Mesmo objeto enquanto nada mudar (useSyncExternalStore, junto com `assinarProgresso`). */
export function lerMusicas(): MusicasLocal {
  let bruto: string | null = null;
  try {
    bruto = localStorage.getItem(CHAVE_MUSICAS);
  } catch {
    // armazenamento bloqueado: segue sem progresso
  }
  if (bruto === brutoLido) return lido;
  brutoLido = bruto;
  try {
    const d = JSON.parse(bruto ?? "null") as Partial<MusicasLocal> | null;
    lido = d && typeof d.andamento === "object" && d.andamento ? { ...SEM_MUSICAS, ...d } : SEM_MUSICAS;
  } catch {
    lido = SEM_MUSICAS;
  }
  return lido;
}

function gravar(m: MusicasLocal) {
  try {
    localStorage.setItem(CHAVE_MUSICAS, JSON.stringify(m));
  } catch {
    // bloqueado ou cheio: a prática continua, só não fica salva
  }
  window.dispatchEvent(new Event(EVENTO));
}

export function guardarAndamento(musicaId: string, a: Andamento | null) {
  const m = lerMusicas();
  const andamento = { ...m.andamento };
  if (a) andamento[musicaId] = a;
  else if (musicaId in andamento) delete andamento[musicaId];
  else return;
  gravar({ ...m, andamento });
}
export const guardarModo = (modo: ModoIngles) => gravar({ ...lerMusicas(), modo });
