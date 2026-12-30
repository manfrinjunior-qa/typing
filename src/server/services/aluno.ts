/** Painel do aluno, resultado e histórico (RF-008, RF-013, T019). */
import { sequenciaDeDias } from "@/lib/datas";
import { db } from "@/server/db";
import { erros } from "@/server/http/erros";
import { teclasComMaisErros } from "@/typing-engine";
import { carregarTrilha, licaoSeguinte, localizarLicao } from "./progresso";
import { tentativaPublica, type TentativaPublica } from "./pratica";

/** P-05: médias usam as últimas 20 tentativas concluídas. */
export const TENTATIVAS_PARA_MEDIA = 20;

export type Resumo = {
  ppmMedio: number | null;
  precisaoMedia: number | null;
  tempoTotalMs: number;
  licoesAprovadas: number;
  licoesTotal: number;
  sequenciaDias: number;
};

export async function resumoDoAluno(usuarioId: string, agora = new Date()): Promise<Resumo> {
  const [ultimas, total, dias, trilha] = await Promise.all([
    db.tentativa.findMany({
      where: { usuarioId },
      orderBy: { criadoEm: "desc" },
      take: TENTATIVAS_PARA_MEDIA,
      select: { ppm: true, precisao: true },
    }),
    db.tentativa.aggregate({ where: { usuarioId }, _sum: { duracaoMs: true } }),
    sequenciaDoAluno(usuarioId, agora),
    carregarTrilha(usuarioId),
  ]);
  const media = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const ppm = media(ultimas.map((t) => Number(t.ppm)));
  const prec = media(ultimas.map((t) => Number(t.precisao)));
  return {
    ppmMedio: ppm === null ? null : Math.round(ppm),
    precisaoMedia: prec === null ? null : Math.round(prec),
    tempoTotalMs: total._sum.duracaoMs ?? 0,
    licoesAprovadas: trilha.totalAprovadas,
    licoesTotal: trilha.totalLicoes,
    sequenciaDias: dias,
  };
}

/** Dias seguidos com prática (RF-008). Uma linha por dia; 400 dias bastam para a sequência. */
export async function sequenciaDoAluno(usuarioId: string, agora = new Date()): Promise<number> {
  const dias = await db.$queryRaw<Array<{ instante: Date }>>`
    SELECT min("criadoEm") AS "instante" FROM "Tentativa"
    WHERE "usuarioId" = ${usuarioId}::uuid
    GROUP BY date_trunc('day', "criadoEm" AT TIME ZONE 'America/Sao_Paulo')
    ORDER BY 1 DESC LIMIT 400`;
  return sequenciaDeDias(
    dias.map((d) => d.instante),
    agora,
  );
}

export async function historicoNaLicao(usuarioId: string, licaoId: string, limite = 10) {
  const linhas = await db.tentativa.findMany({
    where: { usuarioId, licaoId },
    orderBy: { criadoEm: "desc" },
    take: limite,
  });
  return linhas.reverse().map(tentativaPublica);
}

export type DetalheResultado = {
  tentativa: TentativaPublica;
  licao: { id: string; titulo: string; numero: number | null; tempoLimiteS: number | null };
  nivel: { nome: string; numero: number | null };
  historico: TentativaPublica[];
  teclasReforco: Array<{ tecla: string; erros: number; trocouPor: string }>;
  sugestao: { licaoId: string; titulo: string; numero: number; tecla: string } | null;
  proxima: { id: string; titulo: string; numero: number } | null;
};

/** RF-013. AC-005: tentativa de outro aluno responde 404, sem vazar nada. */
export async function detalheResultado(usuarioId: string, tentativaId: string): Promise<DetalheResultado> {
  const t = await db.tentativa.findFirst({
    // música tem a própria tela de resultado
    where: { id: tentativaId, usuarioId, musicaId: null },
    include: { licao: { select: { id: true, titulo: true, tempoLimiteS: true, nivel: { select: { nome: true } } } } },
  });
  if (!t?.licao) throw erros.naoEncontrado("Tentativa não encontrada.");
  const { licao } = t;

  const [trilha, historico] = await Promise.all([carregarTrilha(usuarioId), historicoNaLicao(usuarioId, licao.id)]);
  const local = localizarLicao(trilha, licao.id);
  const teclasReforco = teclasComMaisErros((t.errosPorTecla ?? {}) as Record<string, Record<string, number>>);

  // Sugestão de reforço: tecla com 2+ erros → primeira lição de TECLAS com ela em foco.
  let sugestao: DetalheResultado["sugestao"] = null;
  for (const r of teclasReforco.filter((x) => x.erros >= 2)) {
    const alvo = r.tecla.toLowerCase();
    for (const n of trilha.niveis) {
      const l = n.licoes.find((x) => x.tipo === "TECLAS" && x.estado !== "bloqueada" && x.teclasFoco.includes(alvo));
      if (l) {
        sugestao = { licaoId: l.id, titulo: l.titulo, numero: l.numero, tecla: r.tecla };
        break;
      }
    }
    if (sugestao) break;
  }

  const seguinte = licaoSeguinte(trilha, licao.id);
  return {
    tentativa: tentativaPublica(t),
    licao: { id: licao.id, titulo: licao.titulo, numero: local?.licao.numero ?? null, tempoLimiteS: licao.tempoLimiteS },
    nivel: { nome: licao.nivel.nome, numero: local?.nivel.numero ?? null },
    historico,
    teclasReforco,
    sugestao,
    proxima: seguinte ? { id: seguinte.id, titulo: seguinte.titulo, numero: seguinte.numero } : null,
  };
}
