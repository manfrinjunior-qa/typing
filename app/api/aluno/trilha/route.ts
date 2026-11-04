import { exigirPapel } from "@/server/auth/rbac";
import { rota } from "@/server/http/rota";
import { carregarTrilha } from "@/server/services/progresso";

export const GET = rota("GET /api/aluno/trilha", async (req) => {
  const usuario = await exigirPapel(req, "ALUNO");
  return Response.json(await carregarTrilha(usuario.id));
});
