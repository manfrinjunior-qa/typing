/** Lista de alunos com progresso para o dono (RF-014, T019). Somente leitura. */
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { calcularTrilha, carregarConteudoPublicado, carregarDesempenho } from "./progresso";

export const ALUNOS_POR_PAGINA = 25;

export type LinhaAluno = {
  id: string;
  nome: string;
  email: string;
  nivelAtual: string | null;
  licoesAprovadas: number;
  ppmMedio: number | null;
  precisaoMedia: number | null;
  ultimoAcesso: string | null;
};

export async function listarAlunos(params: { busca?: string; pagina?: number }) {
  const pagina = Math.max(1, Math.floor(params.pagina ?? 1));
  const busca = params.busca?.trim().slice(0, 100);
  const where: Prisma.UsuarioWhereInput = {
    papel: "ALUNO",
    ...(busca
      ? { OR: [{ nome: { contains: busca, mode: "insensitive" } }, { email: { contains: busca.toLowerCase() } }] }
      : {}),
  };

  const [total, alunos] = await Promise.all([
    db.usuario.count({ where }),
    db.usuario.findMany({
      where,
      orderBy: [{ nome: "asc" }, { id: "asc" }],
      skip: (pagina - 1) * ALUNOS_POR_PAGINA,
      take: ALUNOS_POR_PAGINA,
      select: { id: true, nome: true, email: true, ultimoAcesso: true },
    }),
  ]);

  const ids = alunos.map((a) => a.id);
  const [conteudo, desempenho, medias] = await Promise.all([
    carregarConteudoPublicado(),
    carregarDesempenho(ids),
    ids.length
      ? db.$queryRaw<Array<{ usuarioId: string; ppm: string; precisao: string }>>`
          SELECT "usuarioId", avg("ppm")::text AS "ppm", avg("precisao")::text AS "precisao"
          FROM (
            SELECT "usuarioId", "ppm", "precisao",
                   row_number() OVER (PARTITION BY "usuarioId" ORDER BY "criadoEm" DESC) AS rn
            FROM "Tentativa" WHERE "usuarioId" = ANY(${ids}::uuid[])
          ) t
          WHERE rn <= 20
          GROUP BY "usuarioId"`
      : Promise.resolve([]),
  ]);
  const mediaPor = new Map(medias.map((m) => [m.usuarioId, m]));

  const linhas: LinhaAluno[] = alunos.map((a) => {
    const trilha = calcularTrilha(conteudo, desempenho.get(a.id) ?? new Map());
    const m = mediaPor.get(a.id);
    return {
      id: a.id,
      nome: a.nome,
      email: a.email,
      nivelAtual: trilha.nivelAtual ? `Nível ${trilha.nivelAtual.numero} · ${trilha.nivelAtual.nome}` : null,
      licoesAprovadas: trilha.totalAprovadas,
      ppmMedio: m ? Math.round(Number(m.ppm)) : null,
      precisaoMedia: m ? Math.round(Number(m.precisao)) : null,
      ultimoAcesso: a.ultimoAcesso?.toISOString() ?? null,
    };
  });

  return {
    alunos: linhas,
    pagina,
    porPagina: ALUNOS_POR_PAGINA,
    total,
    totalPaginas: Math.max(1, Math.ceil(total / ALUNOS_POR_PAGINA)),
  };
}

/** Indicadores da visão geral do dono. */
export async function indicadoresAdmin(agora = new Date()) {
  const desde = new Date(agora.getTime() - 24 * 3600_000);
  const [alunos, publicadas, rascunhos, niveis, tentativas24h, ativos24h] = await Promise.all([
    db.usuario.count({ where: { papel: "ALUNO" } }),
    db.licao.count({ where: { status: "PUBLICADA", nivel: { arquivadoEm: null } } }),
    db.licao.count({ where: { status: "RASCUNHO" } }),
    db.nivel.count({ where: { arquivadoEm: null } }),
    db.tentativa.count({ where: { criadoEm: { gte: desde } } }),
    db.tentativa.groupBy({ by: ["usuarioId"], where: { criadoEm: { gte: desde } } }).then((r) => r.length),
  ]);
  return { alunos, publicadas, rascunhos, niveis, tentativas24h, ativos24h };
}
