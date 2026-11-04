/**
 * Autorização no servidor (RF-003, T013).
 * O usuarioId vem SEMPRE da sessão; nunca de parâmetro enviado pelo cliente.
 */
import { erros } from "@/server/http/erros";
import type { Papel } from "@/generated/prisma/enums";
import { tokenDaRequisicao, validarSessao, type UsuarioSessao } from "./sessao";

export async function usuarioDaRequisicao(req: Request): Promise<UsuarioSessao | null> {
  return validarSessao(tokenDaRequisicao(req));
}

export async function exigirUsuario(req: Request): Promise<UsuarioSessao> {
  const usuario = await usuarioDaRequisicao(req);
  if (!usuario) throw erros.naoAutenticado();
  return usuario;
}

export async function exigirPapel(req: Request, ...papeis: Papel[]): Promise<UsuarioSessao> {
  const usuario = await exigirUsuario(req);
  if (!papeis.includes(usuario.papel)) throw erros.semPermissao();
  return usuario;
}
