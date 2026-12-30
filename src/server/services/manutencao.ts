/** Limpeza periódica: retenção do registro de toques (P-10) e dados de acesso vencidos. */
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { limparVencidos } from "@/server/ratelimit";

export const RETENCAO_REGISTRO_DIAS = 90;

export async function executarManutencao(agora = new Date()) {
  const limite = new Date(agora.getTime() - RETENCAO_REGISTRO_DIAS * 24 * 60 * 60 * 1000);
  // Só o registro bruto é apagado; as métricas da tentativa ficam.
  const registros = await db.tentativa.updateMany({
    where: { criadoEm: { lt: limite }, registroToques: { not: Prisma.DbNull } },
    data: { registroToques: Prisma.DbNull },
  });
  // Os toques de uma música parada pela metade seguem a mesma retenção.
  const musicasParadas = await db.progressoMusica.deleteMany({ where: { atualizadoEm: { lt: limite } } });
  const sessoes = await db.sessao.deleteMany({ where: { expiraEm: { lt: agora } } });
  const tokens = await db.tokenRecuperacao.deleteMany({ where: { expiraEm: { lt: agora } } });
  const limites = await limparVencidos();
  return { registros: registros.count, musicasParadas: musicasParadas.count, sessoes: sessoes.count, tokens: tokens.count, limites };
}
