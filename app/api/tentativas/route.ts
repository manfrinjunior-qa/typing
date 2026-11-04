import { z } from "zod";
import { exigirPapel } from "@/server/auth/rbac";
import { lerJson, rota } from "@/server/http/rota";
import { registrarTentativa } from "@/server/services/pratica";
import { LIMITE_CORPO_TENTATIVA, tentativaSchema } from "@/server/validation/tentativa";

const corpo = tentativaSchema.extend({ versao: z.number().int().min(1).optional() });

export const POST = rota("POST /api/tentativas", async (req) => {
  const usuario = await exigirPapel(req, "ALUNO");
  const entrada = await lerJson(req, corpo, LIMITE_CORPO_TENTATIVA);
  const r = await registrarTentativa(usuario, entrada);
  return Response.json(r, { status: r.repetida ? 200 : 201 });
});
