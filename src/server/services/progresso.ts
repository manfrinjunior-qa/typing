/**
 * Trilha e regras de desbloqueio (RF-008, RF-009, T018).
 *
 * `calcularTrilha` é pura e testada por tabela; `carregarTrilha` busca os dados.
 *
 * P-09 sem tabela extra: o servidor só aceita tentativa em lição disponível, logo
 * qualquer tentativa numa lição prova que ela (e o nível dela) já foi liberada.
 * Isso torna o desbloqueio monotônico: uma lição publicada depois que o aluno
 * avançou não o bloqueia de volta.
 */
import { db } from "@/server/db";
import type { TipoLicao } from "@/generated/prisma/enums";

export type LicaoTrilhaEntrada = {
  id: string;
  titulo: string;
  tipo: TipoLicao;
  ordem: number;
  metaPpm: number;
  metaPrecisao: number;
  tempoLimiteS: number | null;
  exigeAnterior: boolean;
  teclasFoco: string[];
  conteudo: string;
  /** Só nas lições do tipo MUSICA */
  musicaId?: string | null;
};

export type NivelTrilhaEntrada = {
  id: string;
  nome: string;
  descricao: string | null;
  ordem: number;
  licoes: LicaoTrilhaEntrada[];
};

export type DesempenhoLicao = { aprovada: boolean; melhorPpm: number; melhorPrecisao: number };

export type EstadoLicao = "aprovada" | "disponivel" | "bloqueada";
export type EstadoNivel = "concluido" | "disponivel" | "bloqueado";

export type LicaoTrilha = Omit<LicaoTrilhaEntrada, "conteudo"> & {
  /** Posição de exibição (1, 2, 3…) entre as publicadas do nível */
  numero: number;
  estado: EstadoLicao;
  melhor: { ppm: number; precisao: number } | null;
  previa: string;
};

export type NivelTrilha = Omit<NivelTrilhaEntrada, "licoes"> & {
  numero: number;
  estado: EstadoNivel;
  aprovadas: number;
  percentual: number;
  licoes: LicaoTrilha[];
};

export type Trilha = {
  niveis: NivelTrilha[];
  nivelAtual: NivelTrilha | null;
  proximaLicao: (LicaoTrilha & { nivel: NivelTrilha }) | null;
  totalLicoes: number;
  totalAprovadas: number;
};

const TAMANHO_PREVIA = 40;

export function calcularTrilha(niveisEntrada: NivelTrilhaEntrada[], desempenho: Map<string, DesempenhoLicao>): Trilha {
  // Níveis sem lição publicada não aparecem para o aluno.
  const niveisComLicoes = [...niveisEntrada]
    .filter((n) => n.licoes.length > 0)
    .sort((a, b) => a.ordem - b.ordem);

  const tentou = (licaoId: string) => desempenho.has(licaoId);
  const aprovou = (licaoId: string) => desempenho.get(licaoId)?.aprovada === true;

  // Índice do nível mais adiantado em que o aluno já fez alguma tentativa.
  let ultimoNivelTentado = -1;
  niveisComLicoes.forEach((n, i) => {
    if (n.licoes.some((l) => tentou(l.id))) ultimoNivelTentado = i;
  });

  const niveis: NivelTrilha[] = [];
  let anteriorCompleto = true;

  niveisComLicoes.forEach((nivel, i) => {
    const licoesOrdenadas = [...nivel.licoes].sort((a, b) => a.ordem - b.ordem);
    const nivelDisponivel = i === 0 || anteriorCompleto || i <= ultimoNivelTentado;

    const licoes: LicaoTrilha[] = [];
    licoesOrdenadas.forEach((licao, j) => {
      const d = desempenho.get(licao.id);
      let estado: EstadoLicao;
      if (!nivelDisponivel) estado = "bloqueada";
      else if (d?.aprovada) estado = "aprovada";
      else {
        const anterior = licoesOrdenadas[j - 1];
        const livre = j === 0 || !licao.exigeAnterior || (anterior !== undefined && aprovou(anterior.id)) || tentou(licao.id);
        estado = livre ? "disponivel" : "bloqueada";
      }
      const { conteudo, ...resto } = licao;
      const primeira = conteudo.split(/\n[ \t]*\n/)[0]?.replace(/\s+/g, " ").trim() ?? "";
      licoes.push({
        ...resto,
        numero: j + 1,
        estado,
        melhor: d ? { ppm: d.melhorPpm, precisao: d.melhorPrecisao } : null,
        previa: primeira.length > TAMANHO_PREVIA ? `${primeira.slice(0, TAMANHO_PREVIA).trimEnd()}…` : primeira,
      });
    });

    const aprovadas = licoes.filter((l) => l.estado === "aprovada").length;
    const completo = aprovadas === licoes.length;
    const { licoes: _ignorado, ...dadosNivel } = nivel;
    void _ignorado;
    niveis.push({
      ...dadosNivel,
      numero: i + 1,
      estado: !nivelDisponivel ? "bloqueado" : completo ? "concluido" : "disponivel",
      aprovadas,
      percentual: Math.round((aprovadas / licoes.length) * 100),
      licoes,
    });
    anteriorCompleto = nivelDisponivel && completo;
  });

  const nivelAtual =
    niveis.find((n) => n.estado === "disponivel") ??
    [...niveis].reverse().find((n) => n.estado === "concluido") ??
    null;

  let proximaLicao: Trilha["proximaLicao"] = null;
  for (const n of niveis) {
    const l = n.licoes.find((x) => x.estado === "disponivel");
    if (l) {
      proximaLicao = { ...l, nivel: n };
      break;
    }
  }

  return {
    niveis,
    nivelAtual,
    proximaLicao,
    totalLicoes: niveis.reduce((s, n) => s + n.licoes.length, 0),
    totalAprovadas: niveis.reduce((s, n) => s + n.aprovadas, 0),
  };
}

/** Conteúdo publicado e ativo, na forma que `calcularTrilha` espera. */
export async function carregarConteudoPublicado(): Promise<NivelTrilhaEntrada[]> {
  return db.nivel.findMany({
    where: { arquivadoEm: null },
    orderBy: { ordem: "asc" },
    select: {
      id: true,
      nome: true,
      descricao: true,
      ordem: true,
      licoes: {
        where: { status: "PUBLICADA" },
        orderBy: { ordem: "asc" },
        select: {
          id: true,
          titulo: true,
          tipo: true,
          ordem: true,
          metaPpm: true,
          metaPrecisao: true,
          tempoLimiteS: true,
          exigeAnterior: true,
          teclasFoco: true,
          conteudo: true,
          musicaId: true,
        },
      },
    },
  });
}

export async function carregarDesempenho(usuarioIds: string[]): Promise<Map<string, Map<string, DesempenhoLicao>>> {
  const porUsuario = new Map<string, Map<string, DesempenhoLicao>>();
  if (usuarioIds.length === 0) return porUsuario;
  const linhas = await db.$queryRaw<
    Array<{ usuarioId: string; licaoId: string; aprovada: boolean; melhorPpm: string; melhorPrecisao: string }>
  >`
    SELECT "usuarioId", "licaoId", bool_or("aprovada") AS "aprovada",
           max("ppm")::text AS "melhorPpm", max("precisao")::text AS "melhorPrecisao"
    FROM "Tentativa"
    WHERE "usuarioId" = ANY(${usuarioIds}::uuid[]) AND "licaoId" IS NOT NULL
    GROUP BY "usuarioId", "licaoId"`;
  for (const l of linhas) {
    let mapa = porUsuario.get(l.usuarioId);
    if (!mapa) porUsuario.set(l.usuarioId, (mapa = new Map()));
    mapa.set(l.licaoId, { aprovada: l.aprovada, melhorPpm: Number(l.melhorPpm), melhorPrecisao: Number(l.melhorPrecisao) });
  }
  return porUsuario;
}

export async function carregarTrilha(usuarioId: string): Promise<Trilha> {
  const [conteudo, desempenho] = await Promise.all([carregarConteudoPublicado(), carregarDesempenho([usuarioId])]);
  return calcularTrilha(conteudo, desempenho.get(usuarioId) ?? new Map());
}

export function localizarLicao(trilha: Trilha, licaoId: string): { licao: LicaoTrilha; nivel: NivelTrilha } | null {
  for (const nivel of trilha.niveis) {
    const licao = nivel.licoes.find((l) => l.id === licaoId);
    if (licao) return { licao, nivel };
  }
  return null;
}

/** Próxima lição disponível depois de `licaoId` na ordem da trilha. */
export function licaoSeguinte(trilha: Trilha, licaoId: string): (LicaoTrilha & { nivel: NivelTrilha }) | null {
  const todas = trilha.niveis.flatMap((n) => n.licoes.map((l) => ({ ...l, nivel: n })));
  const i = todas.findIndex((l) => l.id === licaoId);
  if (i < 0) return null;
  return todas.slice(i + 1).find((l) => l.estado !== "bloqueada") ?? null;
}
