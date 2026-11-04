/**
 * Sessões em banco com cookie HttpOnly (ADR-03, T010).
 *
 * O cookie leva um token aleatório de 256 bits; o banco guarda só o SHA-256 dele.
 * Um vazamento da tabela de sessões, portanto, não permite sequestrar sessões.
 */
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/server/db";
import type { Papel } from "@/generated/prisma/enums";

export const COOKIE_SESSAO = "teclar_sessao";
const DURACAO_MS = 30 * 24 * 60 * 60 * 1000;
/** Renova a validade quando falta menos da metade (sessão deslizante). */
const RENOVAR_ANTES_MS = DURACAO_MS / 2;

export type UsuarioSessao = { id: string; nome: string; email: string; papel: Papel };

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function gerarToken(): string {
  return randomBytes(32).toString("base64url");
}

export async function criarSessao(usuarioId: string): Promise<{ token: string; expiraEm: Date }> {
  const token = gerarToken();
  const expiraEm = new Date(Date.now() + DURACAO_MS);
  await db.sessao.create({ data: { id: hashToken(token), usuarioId, expiraEm } });
  await db.usuario.update({ where: { id: usuarioId }, data: { ultimoAcesso: new Date() } });
  return { token, expiraEm };
}

export async function validarSessao(token: string | undefined | null): Promise<UsuarioSessao | null> {
  if (!token || token.length > 100) return null;
  const id = hashToken(token);
  const sessao = await db.sessao.findUnique({
    where: { id },
    include: { usuario: { select: { id: true, nome: true, email: true, papel: true } } },
  });
  if (!sessao) return null;
  const agora = Date.now();
  if (sessao.expiraEm.getTime() <= agora) {
    await db.sessao.delete({ where: { id } }).catch(() => {});
    return null;
  }
  if (sessao.expiraEm.getTime() - agora < RENOVAR_ANTES_MS) {
    await db.sessao.update({ where: { id }, data: { expiraEm: new Date(agora + DURACAO_MS) } });
    await db.usuario.update({ where: { id: sessao.usuarioId }, data: { ultimoAcesso: new Date() } });
  }
  return sessao.usuario;
}

export async function revogarSessao(token: string | undefined | null): Promise<void> {
  if (!token) return;
  await db.sessao.deleteMany({ where: { id: hashToken(token) } });
}

export async function revogarTodasDoUsuario(usuarioId: string, excetoToken?: string): Promise<void> {
  await db.sessao.deleteMany({
    where: { usuarioId, ...(excetoToken ? { NOT: { id: hashToken(excetoToken) } } : {}) },
  });
}

export function cabecalhoCookieSessao(token: string, expiraEm: Date): string {
  const partes = [
    `${COOKIE_SESSAO}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Expires=${expiraEm.toUTCString()}`,
  ];
  if (process.env.NODE_ENV === "production") partes.push("Secure");
  return partes.join("; ");
}

export function cabecalhoCookieLimpo(): string {
  const partes = [`${COOKIE_SESSAO}=`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
  if (process.env.NODE_ENV === "production") partes.push("Secure");
  return partes.join("; ");
}

/** Lê o token da sessão do cabeçalho Cookie de uma Request. */
export function tokenDaRequisicao(req: Request): string | null {
  const cookie = req.headers.get("cookie");
  if (!cookie) return null;
  for (const parte of cookie.split(";")) {
    const [nome, ...valor] = parte.trim().split("=");
    if (nome === COOKIE_SESSAO) return valor.join("=") || null;
  }
  return null;
}
