import { z } from "zod";
import { exigirPapel } from "@/server/auth/rbac";
import { lerJson, rota } from "@/server/http/rota";
import { listarMusicas, salvarMusica } from "@/server/services/musicas";
import { musicaSchema } from "@/server/validation/musica";

export const GET = rota("GET /api/admin/musicas", async (req) => {
  await exigirPapel(req, "DONO");
  return Response.json({ musicas: await listarMusicas() });
});

const corpo = z.object({ musica: z.unknown(), publicar: z.boolean().default(false) });

export const POST = rota("POST /api/admin/musicas", async (req) => {
  const usuario = await exigirPapel(req, "DONO");
  const { musica, publicar } = await lerJson(req, corpo, 256 * 1024);
  return Response.json({ musica: await salvarMusica(usuario.id, null, musicaSchema.parse(musica), publicar) }, { status: 201 });
});
