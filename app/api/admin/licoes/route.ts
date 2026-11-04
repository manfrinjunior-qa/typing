import { z } from "zod";
import { exigirPapel } from "@/server/auth/rbac";
import { lerJson, rota } from "@/server/http/rota";
import { criarLicao, listarLicoes } from "@/server/services/licoes";
import { licaoSchema } from "@/server/validation/conteudo";

const filtro = z.object({
  nivelId: z.uuid().optional(),
  status: z.enum(["RASCUNHO", "PUBLICADA", "ARQUIVADA"]).optional(),
});

export const GET = rota("GET /api/admin/licoes", async (req) => {
  await exigirPapel(req, "DONO");
  const q = Object.fromEntries(new URL(req.url).searchParams);
  return Response.json({ licoes: await listarLicoes(filtro.parse(q)) });
});

// A lição é validada à parte para os erros de campo virem sem o prefixo "licao.".
const corpo = z.object({ licao: z.unknown(), publicar: z.boolean().default(false) });

export const POST = rota("POST /api/admin/licoes", async (req) => {
  const usuario = await exigirPapel(req, "DONO");
  const { licao: bruto, publicar } = await lerJson(req, corpo, 128 * 1024);
  const licao = licaoSchema.parse(bruto);
  return Response.json({ licao: await criarLicao(usuario.id, licao, publicar) }, { status: 201 });
});
