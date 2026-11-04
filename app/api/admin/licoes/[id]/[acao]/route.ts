import { z } from "zod";
import { exigirPapel } from "@/server/auth/rbac";
import { erros } from "@/server/http/erros";
import { lerJson, rota } from "@/server/http/rota";
import { duplicarLicao, moverLicao, mudarEstadoLicao } from "@/server/services/licoes";

type Ctx = { params: Promise<{ id: string; acao: string }> };

const moverSchema = z.object({ ordem: z.number().int().min(1).max(1000) });

/** POST /api/admin/licoes/:id/{publicar|arquivar|desarquivar|duplicar|mover} */
export const POST = rota<Ctx>("POST /api/admin/licoes/:id/:acao", async (req, { params }) => {
  const usuario = await exigirPapel(req, "DONO");
  const { id, acao } = await params;
  if (!z.uuid().safeParse(id).success) throw erros.naoEncontrado("Lição não encontrada.");
  switch (acao) {
    case "publicar":
    case "arquivar":
    case "desarquivar":
      return Response.json({ licao: await mudarEstadoLicao(usuario.id, id, acao) });
    case "duplicar":
      return Response.json({ licao: await duplicarLicao(usuario.id, id) }, { status: 201 });
    case "mover": {
      const { ordem } = await lerJson(req, moverSchema);
      return Response.json({ licao: await moverLicao(usuario.id, id, ordem) });
    }
    default:
      throw erros.naoEncontrado("Ação desconhecida.");
  }
});
