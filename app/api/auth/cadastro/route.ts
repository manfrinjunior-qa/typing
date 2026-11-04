import { cabecalhoCookieSessao } from "@/server/auth/sessao";
import { lerJson, rota } from "@/server/http/rota";
import { ipDaRequisicao } from "@/server/ratelimit";
import { cadastrar, destinoPorPapel } from "@/server/services/auth";
import { cadastroSchema } from "@/server/validation/auth";

export const POST = rota("POST /api/auth/cadastro", async (req) => {
  const dados = await lerJson(req, cadastroSchema);
  const { usuario, sessao } = await cadastrar(ipDaRequisicao(req), dados);
  return Response.json(
    { usuario: { id: usuario.id, nome: usuario.nome, papel: usuario.papel }, destino: destinoPorPapel(usuario.papel) },
    { status: 201, headers: { "Set-Cookie": cabecalhoCookieSessao(sessao.token, sessao.expiraEm) } },
  );
});
