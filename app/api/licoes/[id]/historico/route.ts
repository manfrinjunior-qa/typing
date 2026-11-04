import { z } from "zod";
import { exigirPapel } from "@/server/auth/rbac";
import { erros } from "@/server/http/erros";
import { rota } from "@/server/http/rota";
import { historicoNaLicao } from "@/server/services/aluno";

type Ctx = { params: Promise<{ id: string }> };

export const GET = rota<Ctx>("GET /api/licoes/:id/historico", async (req, { params }) => {
  const usuario = await exigirPapel(req, "ALUNO");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) throw erros.naoEncontrado("Lição não encontrada.");
  return Response.json({ tentativas: await historicoNaLicao(usuario.id, id) });
});
