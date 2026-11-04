import { cabecalhoCookieSessao } from "@/server/auth/sessao";
import { lerJson, rota } from "@/server/http/rota";
import { ipDaRequisicao } from "@/server/ratelimit";
import { destinoPorPapel, entrar } from "@/server/services/auth";
import { loginSchema } from "@/server/validation/auth";

export const POST = rota("POST /api/auth/entrar", async (req) => {
  const dados = await lerJson(req, loginSchema);
  const { usuario, sessao } = await entrar(ipDaRequisicao(req), dados);
  return Response.json(
    { usuario: { id: usuario.id, nome: usuario.nome, papel: usuario.papel }, destino: destinoPorPapel(usuario.papel) },
    { headers: { "Set-Cookie": cabecalhoCookieSessao(sessao.token, sessao.expiraEm) } },
  );
});
