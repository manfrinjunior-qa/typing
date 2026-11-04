import { z } from "zod";
import { exigirPapel } from "@/server/auth/rbac";
import { erros } from "@/server/http/erros";
import { lerJson, rota } from "@/server/http/rota";
import { atualizarNivel } from "@/server/services/niveis";
import { nivelPatchSchema } from "@/server/validation/conteudo";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = rota<Ctx>("PATCH /api/admin/niveis/:id", async (req, { params }) => {
  const usuario = await exigirPapel(req, "DONO");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) throw erros.naoEncontrado("Nível não encontrado.");
  const patch = await lerJson(req, nivelPatchSchema);
  return Response.json({ nivel: await atualizarNivel(usuario.id, id, patch) });
});
