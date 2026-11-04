import { exigirPapel } from "@/server/auth/rbac";
import { rota } from "@/server/http/rota";
import { resumoDoAluno } from "@/server/services/aluno";

export const GET = rota("GET /api/aluno/resumo", async (req) => {
  const usuario = await exigirPapel(req, "ALUNO");
  return Response.json(await resumoDoAluno(usuario.id));
});
