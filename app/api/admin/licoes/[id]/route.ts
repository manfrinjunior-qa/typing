import { z } from "zod";
import { exigirPapel } from "@/server/auth/rbac";
import { erros } from "@/server/http/erros";
import { lerJson, rota } from "@/server/http/rota";
import { atualizarLicao, obterLicao } from "@/server/services/licoes";
import { licaoSchema } from "@/server/validation/conteudo";

type Ctx = { params: Promise<{ id: string }> };

async function idValido(params: Ctx["params"]) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) throw erros.naoEncontrado("Lição não encontrada.");
  return id;
}

export const GET = rota<Ctx>("GET /api/admin/licoes/:id", async (req, { params }) => {
  await exigirPapel(req, "DONO");
  return Response.json({ licao: await obterLicao(await idValido(params)) });
});

// A lição é validada à parte para os erros de campo virem sem o prefixo "licao.".
const corpo = z.object({ licao: z.unknown(), publicar: z.boolean().default(false) });

export const PATCH = rota<Ctx>("PATCH /api/admin/licoes/:id", async (req, { params }) => {
  const usuario = await exigirPapel(req, "DONO");
  const id = await idValido(params);
  const { licao: bruto, publicar } = await lerJson(req, corpo, 128 * 1024);
  const licao = licaoSchema.parse(bruto);
  return Response.json({ licao: await atualizarLicao(usuario.id, id, licao, publicar) });
});
