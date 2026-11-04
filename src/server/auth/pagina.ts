/**
 * Sessão em Server Components e páginas. A verificação é sempre no servidor;
 * o proxy só redireciona cedo quem nem tem cookie.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Papel } from "@/generated/prisma/enums";
import { COOKIE_SESSAO, validarSessao, type UsuarioSessao } from "./sessao";

export async function usuarioAtual(): Promise<UsuarioSessao | null> {
  const jar = await cookies();
  return validarSessao(jar.get(COOKIE_SESSAO)?.value);
}

export async function exigirPagina(...papeis: Papel[]): Promise<UsuarioSessao> {
  const usuario = await usuarioAtual();
  if (!usuario) redirect("/entrar");
  if (papeis.length && !papeis.includes(usuario.papel)) redirect("/sem-acesso");
  return usuario;
}
