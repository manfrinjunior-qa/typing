/** Gestão de lições pelo dono (RF-005, RF-006, T015). */
import type { Prisma } from "@/generated/prisma/client";
import type { StatusLicao } from "@/generated/prisma/enums";
import { db } from "@/server/db";
import { ehViolacaoUnicidade, erros } from "@/server/http/erros";
import type { LicaoEntrada } from "@/server/validation/conteudo";
import { auditar } from "./auditoria";

export const POSICAO_LICAO_OCUPADA = "Já existe uma lição nesta posição.";

export function conflitoPosicao(e: unknown): never {
  if (ehViolacaoUnicidade(e)) throw erros.conflito(POSICAO_LICAO_OCUPADA, { ordem: POSICAO_LICAO_OCUPADA });
  throw e;
}

export async function exigirNivelAtivo(tx: Prisma.TransactionClient, nivelId: string) {
  const nivel = await tx.nivel.findUnique({ where: { id: nivelId } });
  if (!nivel || nivel.arquivadoEm) throw erros.validacao("Escolha um nível ativo.", { nivelId: "Escolha um nível ativo." });
  return nivel;
}

/** O conteúdo e o estado de uma lição de música vêm do cadastro da música (spec-musicas RF-017). */
function recusarMusica(licao: { musicaId: string | null }) {
  if (licao.musicaId) throw erros.conflito("Esta lição é uma música. Altere-a pela tela Músicas.");
}

export async function listarLicoes(filtro: { nivelId?: string; status?: StatusLicao }) {
  return db.licao.findMany({
    where: { nivelId: filtro.nivelId, status: filtro.status },
    orderBy: [{ nivel: { ordem: "asc" } }, { status: "asc" }, { ordem: "asc" }],
    include: { nivel: { select: { id: true, nome: true, ordem: true } }, _count: { select: { tentativas: true } } },
  });
}

export async function obterLicao(id: string) {
  const licao = await db.licao.findUnique({ where: { id }, include: { nivel: true } });
  if (!licao) throw erros.naoEncontrado("Lição não encontrada.");
  return licao;
}

export async function proximaOrdemLicao(nivelId: string): Promise<number> {
  const max = await db.licao.aggregate({ where: { nivelId, status: { not: "ARQUIVADA" } }, _max: { ordem: true } });
  return (max._max.ordem ?? 0) + 1;
}

/** Cria a lição como rascunho ou já publicada (botão "Publicar lição" do protótipo). */
export async function criarLicao(usuarioId: string, entrada: LicaoEntrada, publicar = false) {
  try {
    return await db.$transaction(async (tx) => {
      await exigirNivelAtivo(tx, entrada.nivelId);
      const licao = await tx.licao.create({
        data: { ...entrada, status: publicar ? "PUBLICADA" : "RASCUNHO" },
      });
      await auditar(tx, usuarioId, "Licao", licao.id, "criar");
      if (publicar) await auditar(tx, usuarioId, "Licao", licao.id, "publicar");
      return licao;
    });
  } catch (e) {
    conflitoPosicao(e);
  }
}

/**
 * Edita a lição. Editar uma lição publicada incrementa a versão; as tentativas
 * antigas guardam texto e metas próprios e não mudam (AC-011).
 */
export async function atualizarLicao(usuarioId: string, id: string, entrada: LicaoEntrada, publicar = false) {
  try {
    return await db.$transaction(async (tx) => {
      const atual = await tx.licao.findUnique({ where: { id } });
      if (!atual) throw erros.naoEncontrado("Lição não encontrada.");
      recusarMusica(atual);
      if (atual.status === "ARQUIVADA") {
        throw erros.conflito("Lição arquivada. Volte-a para rascunho antes de editar.");
      }
      await exigirNivelAtivo(tx, entrada.nivelId);
      const licao = await tx.licao.update({
        where: { id },
        data: {
          ...entrada,
          versao: atual.status === "PUBLICADA" ? { increment: 1 } : undefined,
          status: publicar ? "PUBLICADA" : undefined,
        },
      });
      await auditar(tx, usuarioId, "Licao", id, "editar");
      if (publicar && atual.status !== "PUBLICADA") await auditar(tx, usuarioId, "Licao", id, "publicar");
      return licao;
    });
  } catch (e) {
    conflitoPosicao(e);
  }
}

const TRANSICOES: Record<"publicar" | "arquivar" | "desarquivar", { de: StatusLicao[]; para: StatusLicao }> = {
  publicar: { de: ["RASCUNHO"], para: "PUBLICADA" },
  arquivar: { de: ["RASCUNHO", "PUBLICADA"], para: "ARQUIVADA" },
  // spec RF-005: arquivada pode voltar para rascunho
  desarquivar: { de: ["ARQUIVADA"], para: "RASCUNHO" },
};

export async function mudarEstadoLicao(usuarioId: string, id: string, acao: keyof typeof TRANSICOES) {
  const { de, para } = TRANSICOES[acao];
  try {
    return await db.$transaction(async (tx) => {
      const atual = await tx.licao.findUnique({ where: { id }, include: { nivel: true } });
      if (!atual) throw erros.naoEncontrado("Lição não encontrada.");
      recusarMusica(atual);
      if (!de.includes(atual.status)) {
        throw erros.conflito(`Não é possível ${acao} uma lição com status ${atual.status.toLowerCase()}.`);
      }
      if (acao === "publicar" && atual.nivel.arquivadoEm) {
        throw erros.conflito("O nível desta lição está arquivado.");
      }
      const licao = await tx.licao.update({ where: { id }, data: { status: para } });
      await auditar(tx, usuarioId, "Licao", id, acao);
      return licao;
    });
  } catch (e) {
    conflitoPosicao(e);
  }
}

/** Duplica como rascunho, na última posição do nível. */
export async function duplicarLicao(usuarioId: string, id: string) {
  return db.$transaction(async (tx) => {
    const original = await tx.licao.findUnique({ where: { id } });
    if (!original) throw erros.naoEncontrado("Lição não encontrada.");
    recusarMusica(original);
    const max = await tx.licao.aggregate({
      where: { nivelId: original.nivelId, status: { not: "ARQUIVADA" } },
      _max: { ordem: true },
    });
    const sufixo = " (cópia)";
    const copia = await tx.licao.create({
      data: {
        nivelId: original.nivelId,
        titulo: original.titulo.slice(0, 80 - sufixo.length) + sufixo,
        tipo: original.tipo,
        ordem: (max._max.ordem ?? 0) + 1,
        conteudo: original.conteudo,
        teclasFoco: original.teclasFoco,
        metaPpm: original.metaPpm,
        metaPrecisao: original.metaPrecisao,
        tempoLimiteS: original.tempoLimiteS,
        exigeAnterior: original.exigeAnterior,
        mostraTeclado: original.mostraTeclado,
        permiteBackspace: original.permiteBackspace,
      },
    });
    await auditar(tx, usuarioId, "Licao", copia.id, "duplicar");
    return copia;
  });
}

/** Move a lição para outra posição do mesmo nível, trocando com a ocupante. */
export async function moverLicao(usuarioId: string, id: string, novaOrdem: number) {
  try {
    return await db.$transaction(async (tx) => {
      const atual = await tx.licao.findUnique({ where: { id } });
      if (!atual) throw erros.naoEncontrado("Lição não encontrada.");
      if (atual.status === "ARQUIVADA") throw erros.conflito("Lição arquivada não tem posição na trilha.");
      if (novaOrdem === atual.ordem) return atual;
      const ocupante = await tx.licao.findFirst({
        where: { nivelId: atual.nivelId, ordem: novaOrdem, status: { not: "ARQUIVADA" }, NOT: { id } },
      });
      if (ocupante) {
        await tx.licao.update({ where: { id }, data: { ordem: 1_000_000 + atual.ordem } });
        await tx.licao.update({ where: { id: ocupante.id }, data: { ordem: atual.ordem } });
      }
      const licao = await tx.licao.update({ where: { id }, data: { ordem: novaOrdem } });
      await auditar(tx, usuarioId, "Licao", id, "mover");
      return licao;
    });
  } catch (e) {
    conflitoPosicao(e);
  }
}
