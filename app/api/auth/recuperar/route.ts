import { lerJson, rota } from "@/server/http/rota";
import { ipDaRequisicao } from "@/server/ratelimit";
import { solicitarRecuperacao } from "@/server/services/auth";
import { recuperarSchema } from "@/server/validation/auth";

export const POST = rota("POST /api/auth/recuperar", async (req) => {
  const { email } = await lerJson(req, recuperarSchema);
  await solicitarRecuperacao(ipDaRequisicao(req), email);
  return Response.json(
    { mensagem: "Se o e-mail estiver cadastrado, você receberá um link para criar uma nova senha." },
    { status: 202 },
  );
});
