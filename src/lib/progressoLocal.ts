/**
 * Progresso de quem pratica sem conta. Fica só no navegador (localStorage):
 * nada é enviado ao servidor.
 */
import { diaSP } from "./datas";

export type ResultadoLicao = { ppm: number; precisao: number; duracaoMs: number; aprovada: boolean; estrelas: number };
export type Progresso = {
  licoes: Record<string, { aprovada: boolean; estrelas: number; ppm: number; precisao: number }>;
  /** Mais recentes no fim; base das médias (mesma regra P-05 das contas de aluno). */
  ultimas: Array<{ ppm: number; precisao: number }>;
  tempoTotalMs: number;
  dia: string;
  tempoDiaMs: number;
};

const CHAVE = "teclar:progresso";
export const EVENTO = "teclar:progresso-mudou";
const ULTIMAS = 20;
export const META_DIARIA_MS = 15 * 60 * 1000;
export const VAZIO: Progresso = { licoes: {}, ultimas: [], tempoTotalMs: 0, dia: "", tempoDiaMs: 0 };

export function somar(p: Progresso, licaoId: string, r: ResultadoLicao, agora = new Date()): Progresso {
  const antes = p.licoes[licaoId];
  const dia = diaSP(agora);
  return {
    licoes: {
      ...p.licoes,
      [licaoId]: {
        aprovada: r.aprovada || antes?.aprovada === true,
        estrelas: Math.max(r.estrelas, antes?.estrelas ?? 0),
        ppm: Math.max(r.ppm, antes?.ppm ?? 0),
        precisao: Math.max(r.precisao, antes?.precisao ?? 0),
      },
    },
    ultimas: [...p.ultimas, { ppm: r.ppm, precisao: r.precisao }].slice(-ULTIMAS),
    tempoTotalMs: p.tempoTotalMs + r.duracaoMs,
    dia,
    tempoDiaMs: (p.dia === dia ? p.tempoDiaMs : 0) + r.duracaoMs,
  };
}

export function medias(p: Progresso): { ppm: number; precisao: number } | null {
  const n = p.ultimas.length;
  if (n === 0) return null;
  return {
    ppm: Math.round(p.ultimas.reduce((s, u) => s + u.ppm, 0) / n),
    precisao: Math.round(p.ultimas.reduce((s, u) => s + u.precisao, 0) / n),
  };
}

export function interpretar(bruto: string | null): Progresso {
  try {
    const d = JSON.parse(bruto ?? "null") as Partial<Progresso> | null;
    if (!d || typeof d !== "object" || !Array.isArray(d.ultimas) || typeof d.licoes !== "object" || !d.licoes) return VAZIO;
    return { ...VAZIO, ...d };
  } catch {
    return VAZIO;
  }
}

let brutoLido: string | null = null;
let lido: Progresso = VAZIO;

/** Devolve sempre o mesmo objeto enquanto nada mudar (exigência do useSyncExternalStore). */
export function lerProgresso(): Progresso {
  let bruto: string | null = null;
  try {
    bruto = localStorage.getItem(CHAVE);
  } catch {
    // armazenamento bloqueado: segue sem progresso
  }
  if (bruto !== brutoLido) {
    brutoLido = bruto;
    lido = interpretar(bruto);
  }
  return lido;
}

function gravar(bruto: string | null) {
  try {
    if (bruto === null) localStorage.removeItem(CHAVE);
    else localStorage.setItem(CHAVE, bruto);
  } catch {
    // armazenamento bloqueado ou cheio: a prática continua, só não fica salva
  }
  window.dispatchEvent(new Event(EVENTO));
}

export const registrarLocal = (licaoId: string, r: ResultadoLicao) => gravar(JSON.stringify(somar(lerProgresso(), licaoId, r)));
export const CHAVE_MUSICAS = "teclar:musicas";
export function apagarProgresso() {
  try {
    localStorage.removeItem(CHAVE_MUSICAS);
  } catch {
    // armazenamento bloqueado: não há o que apagar
  }
  gravar(null);
}

export function assinarProgresso(aviso: () => void) {
  window.addEventListener("storage", aviso);
  window.addEventListener(EVENTO, aviso);
  return () => {
    window.removeEventListener("storage", aviso);
    window.removeEventListener(EVENTO, aviso);
  };
}
