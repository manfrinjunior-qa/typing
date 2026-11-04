import { z } from "zod";
import { exigirPapel } from "@/server/auth/rbac";
import { erros } from "@/server/http/erros";
import { rota } from "@/server/http/rota";
import { detalheResultado } from "@/server/services/aluno";

type Ctx = { params: Promise<{ id: string }> };

export const GET = rota<Ctx>("GET /api/tentativas/:id", async (req, { params }) => {
  const usuario = await exigirPapel(req, "ALUNO");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) throw erros.naoEncontrado("Tentativa não encontrada.");
  return Response.json(await detalheResultado(usuario.id, id));
});
