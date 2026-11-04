import { cabecalhoCookieLimpo, revogarSessao, tokenDaRequisicao } from "@/server/auth/sessao";
import { rota, semConteudo } from "@/server/http/rota";

export const POST = rota("POST /api/auth/sair", async (req) => {
  await revogarSessao(tokenDaRequisicao(req));
  return semConteudo({ "Set-Cookie": cabecalhoCookieLimpo() });
});
