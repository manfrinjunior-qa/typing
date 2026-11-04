import { z } from "zod";
import { exigirPapel } from "@/server/auth/rbac";
import { erros } from "@/server/http/erros";
import { rota } from "@/server/http/rota";
import { iniciarLicao } from "@/server/services/pratica";

type Ctx = { params: Promise<{ id: string }> };

export const GET = rota<Ctx>("GET /api/licoes/:id/iniciar", async (req, { params }) => {
  const usuario = await exigirPapel(req, "ALUNO", "DONO");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) throw erros.naoEncontrado("Lição não encontrada.");
  return Response.json(await iniciarLicao(usuario, id));
});
