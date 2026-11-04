import { z } from "zod";
import { exigirPapel } from "@/server/auth/rbac";
import { rota } from "@/server/http/rota";
import { listarAlunos } from "@/server/services/alunos";

const filtro = z.object({
  busca: z.string().max(100).optional(),
  pagina: z.coerce.number().int().min(1).max(100000).optional(),
});

export const GET = rota("GET /api/admin/alunos", async (req) => {
  await exigirPapel(req, "DONO");
  const q = filtro.parse(Object.fromEntries(new URL(req.url).searchParams));
  return Response.json(await listarAlunos(q));
});
