/**
 * Motor de digitação: funções puras, sem DOM e sem React (plan.md, seção 8).
 *
 * O mesmo código roda no navegador (feedback a cada toque, RNF-04) e no servidor
 * (recalcular a tentativa a partir do registro de toques, RF-012 / ADR-04).
 *
 * Tempo: todo `t` é em ms de tempo ATIVO desde o primeiro toque. Pausas são
 * descontadas pelo cliente antes de registrar o toque, então o primeiro toque
 * tem t = 0 e o motor não precisa conhecer pausas.
 */
import {
  FOLGA_TEMPO_LIMITE_MS,
  INTERVALO_MEDIO_MINIMO_MS,
  MAX_TOQUES_REGISTRO,
  calcularPpm,
  calcularPrecisao,
} from "./regras";
import { BACKSPACE, normalizarTecla } from "./teclas";

export type Config = {
  texto: string;
  permiteBackspace: boolean;
  tempoLimiteMs?: number | null;
  /** Desafio de tempo: o texto se repete até o tempo acabar. */
  ciclico?: boolean;
};

export type Toque = { t: number; key: string };
/** Formato compacto de transporte: [ms desde o primeiro toque, tecla]. */
export type ToqueCompacto = [number, string];

export type Marca = "ok" | "erro" | null;

/** errosPorTecla[esperado][digitado] = quantidade */
export type ErrosPorTecla = Record<string, Record<string, number>>;

export type Estado = {
  readonly caracteres: readonly string[];
  readonly pos: number;
  readonly ciclo: number;
  readonly marcas: readonly Marca[];
  readonly toquesTotal: number;
  readonly toquesCorretos: number;
  readonly erros: number;
  /** Caracteres corretos atualmente marcados no ciclo em curso. */
  readonly corretosNoCiclo: number;
  /** Caracteres corretos de ciclos já completados (modo cíclico). */
  readonly corretosAnteriores: number;
  readonly errosPorTecla: ErrosPorTecla;
  readonly inicio: number | null;
  readonly ultimoT: number | null;
  readonly fim: number | null;
  readonly encerradoPor: "texto" | "tempo" | null;
};

export type Metricas = {
  ppm: number;
  precisao: number;
  erros: number;
  duracaoMs: number;
  toquesTotal: number;
  toquesCorretos: number;
  caracteresCorretos: number;
  /** 0–1, progresso no texto (no modo cíclico, no ciclo atual) */
  progresso: number;
};

export function criar(config: Config): Estado {
  const caracteres = [...config.texto.normalize("NFC")];
  return {
    caracteres,
    pos: 0,
    ciclo: 0,
    marcas: new Array<Marca>(caracteres.length).fill(null),
    toquesTotal: 0,
    toquesCorretos: 0,
    erros: 0,
    corretosNoCiclo: 0,
    corretosAnteriores: 0,
    errosPorTecla: {},
    inicio: null,
    ultimoT: null,
    fim: null,
    encerradoPor: null,
  };
}

export function terminou(estado: Estado): boolean {
  return estado.fim !== null;
}

/** Encerra a tentativa no tempo limite (Desafio de tempo ou lição com limite). */
export function encerrarPorTempo(estado: Estado, config: Config): Estado {
  if (estado.fim !== null || !config.tempoLimiteMs) return estado;
  return { ...estado, fim: config.tempoLimiteMs, encerradoPor: "tempo" };
}

/** Aplica um toque e devolve um novo estado. Teclas não reconhecidas devolvem o mesmo estado. */
export function aplicar(estado: Estado, toque: Toque, config: Config): Estado {
  if (estado.fim !== null) return estado;
  if (config.tempoLimiteMs && toque.t >= config.tempoLimiteMs) {
    return encerrarPorTempo(estado, config);
  }

  const key = normalizarTecla(toque.key);
  if (key === null) return estado;

  if (key === BACKSPACE) {
    // AC-015: sem permissão, Backspace não muda nada.
    if (!config.permiteBackspace) return estado;
    // Travado num erro: apagar só limpa a marca, porque a letra errada não ocupou posição.
    if (estado.marcas[estado.pos] === "erro") {
      const marcas = estado.marcas.slice();
      marcas[estado.pos] = null;
      return { ...estado, marcas };
    }
    if (estado.pos === 0) return estado;
    const pos = estado.pos - 1;
    const marcas = estado.marcas.slice();
    const eraOk = marcas[pos] === "ok";
    marcas[pos] = null;
    // O erro já contado não é descontado (RF-010).
    return { ...estado, pos, marcas, corretosNoCiclo: estado.corretosNoCiclo - (eraOk ? 1 : 0) };
  }

  const esperado = estado.caracteres[estado.pos];
  if (esperado === undefined) return estado; // texto vazio

  const certo = key === esperado;
  const marcas = estado.marcas.slice();
  marcas[estado.pos] = certo ? "ok" : "erro";

  let errosPorTecla = estado.errosPorTecla;
  if (!certo) {
    const daTecla = errosPorTecla[esperado] ?? {};
    errosPorTecla = { ...errosPorTecla, [esperado]: { ...daTecla, [key]: (daTecla[key] ?? 0) + 1 } };
  }

  let proximo: Estado = {
    ...estado,
    // P-04: o cursor fica na letra até ela ser digitada certa; o tempo continua correndo
    pos: estado.pos + (certo ? 1 : 0),
    marcas,
    toquesTotal: estado.toquesTotal + 1,
    toquesCorretos: estado.toquesCorretos + (certo ? 1 : 0),
    erros: estado.erros + (certo ? 0 : 1),
    corretosNoCiclo: estado.corretosNoCiclo + (certo ? 1 : 0),
    errosPorTecla,
    inicio: estado.inicio ?? toque.t,
    ultimoT: toque.t,
  };

  if (proximo.pos >= proximo.caracteres.length) {
    proximo = config.ciclico
      ? {
          ...proximo,
          pos: 0,
          ciclo: proximo.ciclo + 1,
          marcas: new Array<Marca>(proximo.caracteres.length).fill(null),
          corretosAnteriores: proximo.corretosAnteriores + proximo.corretosNoCiclo,
          corretosNoCiclo: 0,
        }
      : { ...proximo, fim: toque.t, encerradoPor: "texto" };
  }
  return proximo;
}

/** Métricas no instante `agoraMs` (tempo ativo). Depois do fim, usa o instante do fim. */
export function metricas(estado: Estado, agoraMs?: number): Metricas {
  const inicio = estado.inicio ?? 0;
  const referencia = estado.fim ?? agoraMs ?? estado.ultimoT ?? inicio;
  const duracaoMs = estado.inicio === null && estado.fim === null ? 0 : Math.max(0, referencia - inicio);
  const caracteresCorretos = estado.corretosAnteriores + estado.corretosNoCiclo;
  const total = estado.caracteres.length;
  return {
    ppm: calcularPpm(caracteresCorretos, duracaoMs),
    precisao: calcularPrecisao(estado.toquesCorretos, estado.toquesTotal),
    erros: estado.erros,
    duracaoMs,
    toquesTotal: estado.toquesTotal,
    toquesCorretos: estado.toquesCorretos,
    caracteresCorretos,
    progresso: estado.fim !== null && estado.encerradoPor === "texto" ? 1 : total === 0 ? 0 : estado.pos / total,
  };
}

export type ResultadoPlausibilidade = { ok: true } | { ok: false; motivo: string };

/** P-06 e checagens estruturais do registro de toques. */
export function plausivel(registro: readonly Toque[], maxToques = MAX_TOQUES_REGISTRO): ResultadoPlausibilidade {
  if (registro.length === 0) return { ok: false, motivo: "registro vazio" };
  if (registro.length > maxToques) return { ok: false, motivo: "registro grande demais" };
  if (registro[0]!.t !== 0) return { ok: false, motivo: "o primeiro toque deve ter t = 0" };
  for (let i = 1; i < registro.length; i++) {
    const t = registro[i]!.t;
    if (!Number.isInteger(t) || t < registro[i - 1]!.t) {
      return { ok: false, motivo: "instantes fora de ordem" };
    }
  }
  if (registro.length >= 2) {
    const ultimo = registro[registro.length - 1]!.t;
    const media = ultimo / (registro.length - 1);
    if (media < INTERVALO_MEDIO_MINIMO_MS) {
      return { ok: false, motivo: `intervalo médio entre toques abaixo de ${INTERVALO_MEDIO_MINIMO_MS} ms` };
    }
  }
  return { ok: true };
}

export type ResultadoReproducao = { ok: true; estado: Estado } | { ok: false; motivo: string };

/**
 * Reproduz um registro de toques sobre o texto (servidor, RF-012).
 * Rejeita registros implausíveis, incompletos ou com toques depois do fim.
 */
export function reproduzir(config: Config, registro: readonly Toque[]): ResultadoReproducao {
  const p = plausivel(registro);
  if (!p.ok) return p;

  const limite = config.tempoLimiteMs ?? null;
  if (limite !== null && registro[registro.length - 1]!.t > limite + FOLGA_TEMPO_LIMITE_MS) {
    return { ok: false, motivo: "toques depois do tempo limite" };
  }

  let estado = criar(config);
  let depoisDoFim = 0;
  for (const toque of registro) {
    if (estado.fim !== null) {
      if (normalizarTecla(toque.key) !== null) depoisDoFim++;
      continue;
    }
    estado = aplicar(estado, toque, config);
  }

  if (depoisDoFim > 0 && estado.encerradoPor === "texto") {
    return { ok: false, motivo: "registro não corresponde ao texto (toques depois do fim)" };
  }
  if (estado.fim === null) {
    if (limite === null) return { ok: false, motivo: "registro não corresponde ao texto (incompleto)" };
    estado = encerrarPorTempo(estado, config);
  }
  if (estado.toquesTotal === 0) return { ok: false, motivo: "nenhum toque válido" };
  // P-06 vale também só para os toques que contam: teclas sem efeito (ex.: Backspace
  // desativado) não podem adiar o início nem inflar o intervalo médio.
  if (estado.inicio !== 0) return { ok: false, motivo: "o primeiro toque válido deve ter t = 0" };
  if (estado.toquesTotal >= 2 && estado.ultimoT! / (estado.toquesTotal - 1) < INTERVALO_MEDIO_MINIMO_MS) {
    return { ok: false, motivo: `intervalo médio entre toques abaixo de ${INTERVALO_MEDIO_MINIMO_MS} ms` };
  }
  return { ok: true, estado };
}

/** Converte o formato de transporte para o formato do motor. */
export function descompactar(registro: readonly ToqueCompacto[]): Toque[] {
  return registro.map(([t, key]) => ({ t, key }));
}

/** Erros totais por tecla esperada, em ordem decrescente, com a troca mais frequente. */
export function teclasComMaisErros(
  errosPorTecla: ErrosPorTecla,
  limite = 3,
): Array<{ tecla: string; erros: number; trocouPor: string }> {
  return Object.entries(errosPorTecla)
    .map(([tecla, trocas]) => {
      const lista = Object.entries(trocas).sort((a, b) => b[1] - a[1]);
      return {
        tecla,
        erros: lista.reduce((s, [, n]) => s + n, 0),
        trocouPor: lista[0]?.[0] ?? "",
      };
    })
    .sort((a, b) => b.erros - a.erros || a.tecla.localeCompare(b.tecla))
    .slice(0, limite);
}
