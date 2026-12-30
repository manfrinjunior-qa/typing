/**
 * Sessão de música (spec-musicas RF-018, RF-021, RF-024, RF-025): linhas, etapas e
 * modos. Funções puras sobre o motor de digitação: cada etapa de cada linha é uma
 * sequência separada do motor, e as fórmulas de PPM, precisão e aprovação são as dele.
 */
import {
  aplicar,
  criar,
  metricas,
  plausivel,
  type ErrosPorTecla,
  type Estado,
  type Toque,
  type ToqueCompacto,
} from "./motor";
import { MAX_TOQUES_REGISTRO, aprovou, calcularPpm, calcularPrecisao, estrelas } from "./regras";
import { normalizarTecla } from "./teclas";

export const MODOS_INGLES = ["INGLES", "VER", "DIGITAR"] as const;
export type ModoIngles = (typeof MODOS_INGLES)[number];

export type LinhaMusica = { texto: string; traducao: string | null };
export type ConfigMusica = { linhas: readonly LinhaMusica[]; digitarTraducao: boolean; semAcento: boolean };
export type Etapa = { linha: number; tipo: "original" | "traducao"; texto: string };

export type Sessao = {
  readonly etapas: readonly Etapa[];
  readonly totalLinhas: number;
  /** Etapas já terminadas; a etapa atual é `etapas[concluidas.length]`. */
  readonly concluidas: readonly Estado[];
  /** Nulo quando a música acabou. */
  readonly atual: Estado | null;
};

export type MetricasMusica = {
  ppm: number;
  precisao: number;
  /** Nula quando a tradução não foi digitada. */
  precisaoTraducao: number | null;
  erros: number;
  duracaoMs: number;
  toquesTotal: number;
  toquesCorretos: number;
  errosPorTecla: ErrosPorTecla;
};

/** RF-018: a linha repetida (ignorando maiúsculas e espaços nas pontas) só aparece na primeira vez. */
export function linhasParaPraticar<T extends { texto: string }>(linhas: readonly T[], pularRefrao: boolean): T[] {
  if (!pularRefrao) return [...linhas];
  const vistas = new Set<string>();
  return linhas.filter(({ texto }) => {
    const chave = texto.trim().toLocaleLowerCase("pt-BR");
    return !vistas.has(chave) && !!vistas.add(chave);
  });
}

const config = (texto: string) => ({ texto, permiteBackspace: false });
const semDiacritico = (c: string) => c.normalize("NFD").replace(/\p{M}/gu, "");

export function criarSessao({ linhas, digitarTraducao }: ConfigMusica): Sessao {
  const etapas = linhas.flatMap((l, linha): Etapa[] => [
    { linha, tipo: "original", texto: l.texto },
    ...(digitarTraducao && l.traducao ? [{ linha, tipo: "traducao" as const, texto: l.traducao }] : []),
  ]);
  return { etapas, totalLinhas: linhas.length, concluidas: [], atual: etapas[0] ? criar(config(etapas[0].texto)) : null };
}

export const etapaAtual = (s: Sessao): Etapa | null => s.etapas[s.concluidas.length] ?? null;
/** RF-024: a linha só conta depois de todas as etapas dela. */
export const linhasConcluidas = (s: Sessao): number => etapaAtual(s)?.linha ?? s.totalLinhas;

/** Devolve a mesma sessão quando a tecla não tem efeito. */
export function aplicarNaSessao(s: Sessao, toque: Toque, semAcento: boolean): Sessao {
  const etapa = etapaAtual(s);
  if (!s.atual || !etapa) return s;
  const esperado = s.atual.caracteres[s.atual.pos] ?? "";
  const key = semAcento && normalizarTecla(toque.key) === semDiacritico(esperado) ? esperado : toque.key;
  const novo = aplicar(s.atual, { t: toque.t, key }, config(etapa.texto));
  if (novo === s.atual) return s;
  if (novo.fim === null) return { ...s, atual: novo };
  const seguinte = s.etapas[s.concluidas.length + 1];
  return { ...s, concluidas: [...s.concluidas, novo], atual: seguinte ? criar(config(seguinte.texto)) : null };
}

export function metricasDaSessao(s: Sessao, agoraMs?: number): MetricasMusica {
  const estados = s.atual ? [...s.concluidas, s.atual] : s.concluidas;
  const soma = { corretos: 0, original: [0, 0], traducao: [0, 0], erros: 0, fim: 0 };
  const errosPorTecla: ErrosPorTecla = {};
  estados.forEach((e, i) => {
    const m = metricas(e);
    const daEtapa = soma[s.etapas[i]!.tipo] as [number, number];
    daEtapa[0] += m.toquesCorretos;
    daEtapa[1] += m.toquesTotal;
    soma.corretos += m.caracteresCorretos;
    soma.erros += m.erros;
    soma.fim = e.ultimoT ?? soma.fim;
    for (const [tecla, trocas] of Object.entries(e.errosPorTecla)) {
      const alvo = (errosPorTecla[tecla] ??= {});
      for (const [digitada, n] of Object.entries(trocas)) alvo[digitada] = (alvo[digitada] ?? 0) + n;
    }
  });
  const [corretosO, totalO] = soma.original as [number, number];
  const [corretosT, totalT] = soma.traducao as [number, number];
  const inicio = estados[0]?.inicio ?? null;
  const duracaoMs = inicio === null ? 0 : Math.max(0, (s.atual ? Math.max(agoraMs ?? 0, soma.fim) : soma.fim) - inicio);
  return {
    ppm: calcularPpm(soma.corretos, duracaoMs),
    precisao: calcularPrecisao(corretosO, totalO),
    precisaoTraducao: s.etapas.some((e) => e.tipo === "traducao") ? calcularPrecisao(corretosT, totalT) : null,
    erros: soma.erros,
    duracaoMs,
    toquesTotal: totalO + totalT,
    toquesCorretos: corretosO + corretosT,
    errosPorTecla,
  };
}

/** PM-03: a meta de precisão vale para o inglês e para a tradução. */
export function avaliar(m: Pick<MetricasMusica, "ppm" | "precisao" | "precisaoTraducao">, metaPpm: number, metaPrecisao: number) {
  const precisao = Math.min(m.precisao, m.precisaoTraducao ?? 100);
  return { aprovada: aprovou(m.ppm, precisao, metaPpm, metaPrecisao), estrelas: estrelas(m.ppm, precisao, metaPpm, metaPrecisao) };
}

/** Toques das linhas concluídas: o que se guarda para continuar depois do começo da linha atual. */
export function registroConcluido(s: Sessao, registro: readonly ToqueCompacto[]): ToqueCompacto[] {
  const linha = linhasConcluidas(s);
  // inclui os toques errados, que não avançam o cursor
  const n = s.concluidas.reduce((total, e, i) => total + (s.etapas[i]!.linha < linha ? e.toquesTotal : 0), 0);
  return registro.slice(0, n);
}

/**
 * Reproduz o registro (servidor, ADR-04; navegador, ao continuar). Todo toque precisa ter
 * efeito, então a checagem de ritmo do motor vale para o registro inteiro. `parcial`
 * aceita uma música incompleta, desde que pare no fim de uma linha.
 */
export function reproduzirSessao(
  cfg: ConfigMusica,
  registro: readonly ToqueCompacto[],
  parcial = false,
): { ok: true; sessao: Sessao } | { ok: false; motivo: string } {
  let sessao = criarSessao(cfg);
  const total = sessao.etapas.reduce((n, e) => n + [...e.texto].length, 0);
  const toques = registro.map(([t, key]) => ({ t, key }));
  // cada letra pode ter alguns erros antes do acerto
  const p = plausivel(toques, Math.max(MAX_TOQUES_REGISTRO, total * 2));
  if (!p.ok) return p;
  for (const toque of toques) {
    const nova = aplicarNaSessao(sessao, toque, cfg.semAcento);
    if (nova === sessao) return { ok: false, motivo: "registro não corresponde à letra" };
    sessao = nova;
  }
  if (parcial ? registroConcluido(sessao, registro).length !== registro.length : sessao.atual) {
    return { ok: false, motivo: "registro não corresponde à letra (incompleto)" };
  }
  return { ok: true, sessao };
}
