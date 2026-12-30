/** Cadastro de músicas pelo dono (spec-musicas RF-016 a RF-018, RF-022, RF-026, RF-029). */
import { randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import type { StatusLicao } from "@/generated/prisma/enums";
import { db } from "@/server/db";
import { erros } from "@/server/http/erros";
import { faltaParaPublicar, type MusicaEntrada } from "@/server/validation/musica";
import { auditar } from "./auditoria";
import { conflitoPosicao, exigirNivelAtivo } from "./licoes";

const COMPLETA = {
  linhas: { orderBy: { ordem: "asc" }, include: { vocabulos: { orderBy: { ordem: "asc" } } } },
  licao: { select: { id: true, nivelId: true, ordem: true } },
} satisfies Prisma.MusicaInclude;

export async function listarMusicas() {
  return db.musica.findMany({
    orderBy: [{ status: "asc" }, { titulo: "asc" }],
    include: { _count: { select: { linhas: true } }, licao: { select: { ordem: true, nivel: { select: { nome: true, ordem: true } } } } },
  });
}

export async function obterMusica(id: string) {
  const musica = await db.musica.findUnique({ where: { id }, include: COMPLETA });
  if (!musica) throw erros.naoEncontrado("Música não encontrada.");
  return musica;
}

function exigirPublicavel(campos: Record<string, string>) {
  const primeiro = Object.values(campos)[0];
  if (primeiro) throw erros.validacao(primeiro, campos);
}

/** Cria (id nulo) ou edita. Editar uma música publicada exige que ela continue publicável. */
export async function salvarMusica(usuarioId: string, id: string | null, entrada: MusicaEntrada, publicar = false) {
  const { linhas, nivelId, ordem, direitos, ...campos } = entrada;
  try {
    return await db.$transaction(async (tx) => {
      const atual = id ? await tx.musica.findUnique({ where: { id } }) : null;
      if (id && !atual) throw erros.naoEncontrado("Música não encontrada.");
      if (atual?.status === "ARQUIVADA") throw erros.conflito("Música arquivada. Volte-a para rascunho antes de editar.");
      const estavaPublicada = atual?.status === "PUBLICADA";
      const status: StatusLicao = publicar || estavaPublicada ? "PUBLICADA" : "RASCUNHO";
      if (status === "PUBLICADA") exigirPublicavel(faltaParaPublicar(entrada));
      if (nivelId) await exigirNivelAtivo(tx, nivelId);
      if (campos.menuLiberaAposNivelId) await exigirNivelAtivo(tx, campos.menuLiberaAposNivelId);

      const confirmando = direitos && !atual?.direitosConfirmadosEm;
      const dados = {
        ...campos,
        status,
        naTrilha: nivelId !== null,
        ...(confirmando ? { direitosConfirmadosPor: usuarioId, direitosConfirmadosEm: new Date() } : {}),
        ...(direitos ? {} : { direitosConfirmadosPor: null, direitosConfirmadosEm: null }),
      };
      const musica = atual
        ? await tx.musica.update({ where: { id: atual.id }, data: { ...dados, versao: estavaPublicada ? { increment: 1 } : undefined } })
        : await tx.musica.create({ data: dados });

      await tx.musicaLinha.deleteMany({ where: { musicaId: musica.id } });
      const comId = linhas.map((l, i) => ({ ...l, id: randomUUID(), ordem: i + 1 }));
      await tx.musicaLinha.createMany({
        data: comId.map(({ id: linhaId, ordem: n, texto, traducao }) => ({ id: linhaId, musicaId: musica.id, ordem: n, texto, traducao })),
      });
      await tx.musicaVocabulo.createMany({
        data: comId.flatMap((l) => l.vocabulario.map((v, i) => ({ linhaId: l.id, ordem: i + 1, ...v }))),
      });

      const existente = await tx.licao.findUnique({ where: { musicaId: musica.id } });
      if (nivelId) {
        const daMusica = { nivelId, ordem, titulo: musica.titulo, metaPpm: musica.metaPpm, metaPrecisao: musica.metaPrecisao, versao: musica.versao, status };
        const licao = existente
          ? await tx.licao.update({ where: { id: existente.id }, data: daMusica })
          : await tx.licao.create({ data: { ...daMusica, tipo: "MUSICA", conteudo: "", musicaId: musica.id } });
        // PM-01: quem já tinha feito a música pelo menu leva a marca para a trilha
        await tx.tentativa.updateMany({ where: { musicaId: musica.id, licaoId: null }, data: { licaoId: licao.id } });
      } else if (existente) {
        await tx.licao.update({ where: { id: existente.id }, data: { status: "ARQUIVADA" } });
      }

      await auditar(tx, usuarioId, "Musica", musica.id, atual ? "editar" : "criar");
      if (confirmando) await auditar(tx, usuarioId, "Musica", musica.id, "confirmar-direitos");
      if (publicar && !estavaPublicada) await auditar(tx, usuarioId, "Musica", musica.id, "publicar");
      return musica;
    });
  } catch (e) {
    conflitoPosicao(e);
  }
}

const TRANSICOES: Record<"publicar" | "arquivar" | "desarquivar", { de: StatusLicao[]; para: StatusLicao }> = {
  publicar: { de: ["RASCUNHO"], para: "PUBLICADA" },
  arquivar: { de: ["RASCUNHO", "PUBLICADA"], para: "ARQUIVADA" },
  desarquivar: { de: ["ARQUIVADA"], para: "RASCUNHO" },
};
export type AcaoMusica = keyof typeof TRANSICOES;

/** Muda o estado da música e, junto, o da lição dela na trilha. */
export async function mudarEstadoMusica(usuarioId: string, id: string, acao: AcaoMusica) {
  const { de, para } = TRANSICOES[acao];
  try {
    return await db.$transaction(async (tx) => {
      const atual = await tx.musica.findUnique({ where: { id }, include: COMPLETA });
      if (!atual) throw erros.naoEncontrado("Música não encontrada.");
      if (!de.includes(atual.status)) throw erros.conflito(`Não é possível ${acao} uma música com status ${atual.status.toLowerCase()}.`);
      if (acao === "publicar") {
        exigirPublicavel(faltaParaPublicar({ ...atual, direitos: atual.direitosConfirmadosEm !== null }));
        if (atual.naTrilha && atual.licao) await exigirNivelAtivo(tx, atual.licao.nivelId);
      }
      const musica = await tx.musica.update({ where: { id }, data: { status: para } });
      if (atual.naTrilha && atual.licao) await tx.licao.update({ where: { id: atual.licao.id }, data: { status: para } });
      await auditar(tx, usuarioId, "Musica", id, acao);
      return musica;
    });
  } catch (e) {
    conflitoPosicao(e);
  }
}
