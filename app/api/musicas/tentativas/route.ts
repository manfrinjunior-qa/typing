import { exigirPapel } from "@/server/auth/rbac";
import { lerJson, rota } from "@/server/http/rota";
import { registrarTentativaMusica } from "@/server/services/praticaMusica";
import { LIMITE_CORPO_MUSICA, tentativaMusicaSchema } from "@/server/validation/musica";

export const POST = rota("POST /api/musicas/tentativas", async (req) => {
  const usuario = await exigirPapel(req, "ALUNO");
  const r = await registrarTentativaMusica(usuario, await lerJson(req, tentativaMusicaSchema, LIMITE_CORPO_MUSICA));
  return Response.json(r, { status: r.repetida ? 200 : 201 });
});
