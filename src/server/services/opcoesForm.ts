import { db } from "@/server/db";
import type { NivelOpcao } from "@/components/admin/FormLicao";

/** Níveis ativos com a próxima posição livre de cada um (formulário de lição). */
export async function opcoesDeNivel(): Promise<NivelOpcao[]> {
  const niveis = await db.nivel.findMany({
    where: { arquivadoEm: null },
    orderBy: { ordem: "asc" },
    select: {
      id: true,
      nome: true,
      ordem: true,
      licoes: { where: { status: { not: "ARQUIVADA" } }, select: { ordem: true } },
    },
  });
  return niveis.map((n) => ({
    id: n.id,
    nome: n.nome,
    ordem: n.ordem,
    totalLicoes: n.licoes.length,
    proximaOrdem: Math.max(0, ...n.licoes.map((l) => l.ordem)) + 1,
  }));
}
