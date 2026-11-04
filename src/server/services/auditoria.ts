import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";

export type AcaoAuditoria =
  | "criar"
  | "editar"
  | "publicar"
  | "arquivar"
  | "desarquivar"
  | "duplicar"
  | "mover";

type Cliente = Prisma.TransactionClient | typeof db;

/** Registro de quem alterou o conteúdo e quando (spec §8, T022). */
export function auditar(
  cliente: Cliente,
  usuarioId: string,
  entidade: "Nivel" | "Licao",
  entidadeId: string,
  acao: AcaoAuditoria,
) {
  return cliente.auditoriaConteudo.create({ data: { usuarioId, entidade, entidadeId, acao } });
}
