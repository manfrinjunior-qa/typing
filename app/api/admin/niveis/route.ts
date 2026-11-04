import { exigirPapel } from "@/server/auth/rbac";
import { lerJson, rota } from "@/server/http/rota";
import { criarNivel, listarNiveis } from "@/server/services/niveis";
import { nivelSchema } from "@/server/validation/conteudo";

export const GET = rota("GET /api/admin/niveis", async (req) => {
  await exigirPapel(req, "DONO");
  return Response.json({ niveis: await listarNiveis() });
});

export const POST = rota("POST /api/admin/niveis", async (req) => {
  const usuario = await exigirPapel(req, "DONO");
  const dados = await lerJson(req, nivelSchema);
  return Response.json({ nivel: await criarNivel(usuario.id, dados) }, { status: 201 });
});
