import { z } from "zod";
import { exigirPapel } from "@/server/auth/rbac";
import { erros } from "@/server/http/erros";
import { lerJson, rota } from "@/server/http/rota";
import { salvarProgressoMusica } from "@/server/services/praticaMusica";
import { LIMITE_CORPO_MUSICA, progressoMusicaSchema } from "@/server/validation/musica";

export const PUT = rota<{ params: Promise<{ id: string }> }>("PUT /api/musicas/:id/progresso", async (req, { params }) => {
  const usuario = await exigirPapel(req, "ALUNO");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) throw erros.naoEncontrado("Música não encontrada.");
  return Response.json(await salvarProgressoMusica(usuario, id, await lerJson(req, progressoMusicaSchema, LIMITE_CORPO_MUSICA)));
});
