/** Gestão de níveis pelo dono (RF-004, T014). */
import { db } from "@/server/db";
import { ehViolacaoUnicidade, erros } from "@/server/http/erros";
import type { NivelEntrada } from "@/server/validation/conteudo";
import { auditar } from "./auditoria";

const POSICAO_OCUPADA = "Já existe um nível nesta posição.";

export async function listarNiveis() {
  const niveis = await db.nivel.findMany({
    orderBy: [{ arquivadoEm: { sort: "asc", nulls: "first" } }, { ordem: "asc" }],
    include: { _count: { select: { licoes: { where: { status: { not: "ARQUIVADA" } } } } } },
  });
  return niveis.map(({ _count, ...n }) => ({ ...n, totalLicoes: _count.licoes }));
}

export async function proximaOrdemNivel(): Promise<number> {
  const max = await db.nivel.aggregate({ where: { arquivadoEm: null }, _max: { ordem: true } });
  return (max._max.ordem ?? 0) + 1;
}

export async function criarNivel(usuarioId: string, entrada: NivelEntrada) {
  try {
    return await db.$transaction(async (tx) => {
      const nivel = await tx.nivel.create({ data: entrada });
      await auditar(tx, usuarioId, "Nivel", nivel.id, "criar");
      return nivel;
    });
  } catch (e) {
    if (ehViolacaoUnicidade(e)) throw erros.conflito(POSICAO_OCUPADA, { ordem: POSICAO_OCUPADA });
    throw e;
  }
}

export type NivelPatch = { nome?: string; descricao?: string | null; ordem?: number; arquivado?: boolean };

/**
 * Edita, move ou arquiva um nível. Mover para uma posição ocupada por outro
 * nível ativo troca os dois de lugar, numa transação.
 */
export async function atualizarNivel(usuarioId: string, id: string, patch: NivelPatch) {
  try {
    return await db.$transaction(async (tx) => {
      const atual = await tx.nivel.findUnique({ where: { id } });
      if (!atual) throw erros.naoEncontrado("Nível não encontrado.");

      if (patch.arquivado === true && !atual.arquivadoEm) {
        const n = await tx.nivel.update({ where: { id }, data: { arquivadoEm: new Date() } });
        await auditar(tx, usuarioId, "Nivel", id, "arquivar");
        return n;
      }

      const desarquivando = patch.arquivado === false && atual.arquivadoEm !== null;
      const novaOrdem = patch.ordem ?? atual.ordem;
      const ativo = !atual.arquivadoEm || desarquivando;

      if (ativo && (novaOrdem !== atual.ordem || desarquivando)) {
        const ocupante = await tx.nivel.findFirst({ where: { ordem: novaOrdem, arquivadoEm: null, NOT: { id } } });
        if (ocupante) {
          if (desarquivando) throw erros.conflito(POSICAO_OCUPADA, { ordem: POSICAO_OCUPADA });
          // troca: libera a posição, move o ocupante, assume a posição
          await tx.nivel.update({ where: { id }, data: { ordem: 1_000_000 + atual.ordem } });
          await tx.nivel.update({ where: { id: ocupante.id }, data: { ordem: atual.ordem } });
          await auditar(tx, usuarioId, "Nivel", ocupante.id, "mover");
        }
      }

      const n = await tx.nivel.update({
        where: { id },
        data: {
          nome: patch.nome,
          descricao: patch.descricao,
          ordem: novaOrdem,
          ...(desarquivando ? { arquivadoEm: null } : {}),
        },
      });
      await auditar(
        tx,
        usuarioId,
        "Nivel",
        id,
        desarquivando ? "desarquivar" : novaOrdem !== atual.ordem ? "mover" : "editar",
      );
      return n;
    });
  } catch (e) {
    if (ehViolacaoUnicidade(e)) throw erros.conflito(POSICAO_OCUPADA, { ordem: POSICAO_OCUPADA });
    throw e;
  }
}
