import { z } from "zod";
import { exigirPapel } from "@/server/auth/rbac";
import { erros } from "@/server/http/erros";
import { lerJson, rota } from "@/server/http/rota";
import { obterMusica, salvarMusica } from "@/server/services/musicas";
import { musicaSchema } from "@/server/validation/musica";

type Ctx = { params: Promise<{ id: string }> };

async function idValido(params: Ctx["params"]) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) throw erros.naoEncontrado("Música não encontrada.");
  return id;
}

export const GET = rota<Ctx>("GET /api/admin/musicas/:id", async (req, { params }) => {
  await exigirPapel(req, "DONO");
  return Response.json({ musica: await obterMusica(await idValido(params)) });
});

const corpo = z.object({ musica: z.unknown(), publicar: z.boolean().default(false) });

export const PATCH = rota<Ctx>("PATCH /api/admin/musicas/:id", async (req, { params }) => {
  const usuario = await exigirPapel(req, "DONO");
  const id = await idValido(params);
  const { musica, publicar } = await lerJson(req, corpo, 256 * 1024);
  return Response.json({ musica: await salvarMusica(usuario.id, id, musicaSchema.parse(musica), publicar) });
});
