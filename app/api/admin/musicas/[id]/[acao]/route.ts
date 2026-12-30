import { z } from "zod";
import { exigirPapel } from "@/server/auth/rbac";
import { erros } from "@/server/http/erros";
import { rota } from "@/server/http/rota";
import { mudarEstadoMusica } from "@/server/services/musicas";

type Ctx = { params: Promise<{ id: string; acao: string }> };
const acaoSchema = z.enum(["publicar", "arquivar", "desarquivar"]);

/** POST /api/admin/musicas/:id/{publicar|arquivar|desarquivar} */
export const POST = rota<Ctx>("POST /api/admin/musicas/:id/:acao", async (req, { params }) => {
  const usuario = await exigirPapel(req, "DONO");
  const { id, acao } = await params;
  const a = acaoSchema.safeParse(acao);
  if (!z.uuid().safeParse(id).success || !a.success) throw erros.naoEncontrado("Música não encontrada.");
  return Response.json({ musica: await mudarEstadoMusica(usuario.id, id, a.data) });
});
