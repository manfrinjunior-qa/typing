import { lerJson, rota, semConteudo } from "@/server/http/rota";
import { redefinirSenha } from "@/server/services/auth";
import { redefinirSchema } from "@/server/validation/auth";

export const POST = rota("POST /api/auth/redefinir", async (req) => {
  const { token, senha } = await lerJson(req, redefinirSchema);
  await redefinirSenha(token, senha);
  return semConteudo();
});
