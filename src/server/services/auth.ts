/** Cadastro, login e recuperação de senha (RF-001, RF-002, T011, T012). */
import { env } from "@/lib/env";
import { db } from "@/server/db";
import { depoisDaResposta } from "@/server/depois";
import { enviarEmail } from "@/server/email";
import { ehViolacaoUnicidade, ErroDominio, erros } from "@/server/http/erros";
import { consumir, REGRAS } from "@/server/ratelimit";
import { gerarHashSenha, hashParaComparacaoVazia, verificarSenha } from "@/server/auth/senha";
import { criarSessao, gerarToken, hashToken, revogarTodasDoUsuario } from "@/server/auth/sessao";
import type { Papel } from "@/generated/prisma/enums";

export const VALIDADE_TOKEN_RECUPERACAO_MS = 60 * 60 * 1000; // P-07
const MSG_CADASTRO_GENERICA = "Não foi possível concluir o cadastro. Se você já tem conta, recupere sua senha.";
const MSG_LOGIN_INVALIDO = "E-mail ou senha incorretos.";

export function destinoPorPapel(papel: Papel): string {
  return papel === "DONO" ? "/admin" : "/painel";
}

export async function cadastrar(ip: string, dados: { nome: string; email: string; senha: string }) {
  if (!env().CADASTRO_ABERTO) throw erros.semPermissao("O cadastro está disponível somente por convite.");
  await consumir(`cadastro:${ip}`, REGRAS.cadastroPorIp);

  const existente = await db.usuario.findUnique({ where: { email: dados.email }, select: { id: true } });
  // AC-002: mensagem genérica, nenhuma conta criada
  if (existente) throw new ErroDominio("VALIDACAO", MSG_CADASTRO_GENERICA);

  const senhaHash = await gerarHashSenha(dados.senha);
  try {
    const usuario = await db.usuario.create({
      data: { nome: dados.nome, email: dados.email, senhaHash, papel: "ALUNO" },
    });
    const sessao = await criarSessao(usuario.id);
    return { usuario, sessao };
  } catch (e) {
    if (ehViolacaoUnicidade(e)) throw new ErroDominio("VALIDACAO", MSG_CADASTRO_GENERICA);
    throw e;
  }
}

export async function entrar(ip: string, dados: { email: string; senha: string }) {
  // AC-003: 10 por 15 min por IP + e-mail; a 11ª recebe 429
  await consumir(`login:${ip}:${dados.email}`, REGRAS.loginPorConta);
  await consumir(`login-ip:${ip}`, REGRAS.loginPorIp);

  const usuario = await db.usuario.findUnique({ where: { email: dados.email } });
  // Verifica um hash mesmo sem usuário: tempo de resposta não revela se o e-mail existe.
  const ok = await verificarSenha(usuario?.senhaHash ?? (await hashParaComparacaoVazia()), dados.senha);
  if (!usuario || !ok) throw new ErroDominio("NAO_AUTENTICADO", MSG_LOGIN_INVALIDO);

  const sessao = await criarSessao(usuario.id);
  return { usuario, sessao };
}

/** Sempre "aceito" para quem chama (202), exista o e-mail ou não. */
export async function solicitarRecuperacao(ip: string, email: string): Promise<void> {
  await consumir(`recuperar:${ip}`, REGRAS.recuperacaoPorIp);
  const usuario = await db.usuario.findUnique({ where: { email } });
  if (!usuario) return;

  const token = gerarToken();
  await db.$transaction([
    // um link novo invalida os anteriores
    db.tokenRecuperacao.updateMany({ where: { usuarioId: usuario.id, usadoEm: null }, data: { usadoEm: new Date() } }),
    db.tokenRecuperacao.create({
      data: {
        usuarioId: usuario.id,
        tokenHash: hashToken(token),
        expiraEm: new Date(Date.now() + VALIDADE_TOKEN_RECUPERACAO_MS),
      },
    }),
  ]);
  const link = `${env().APP_URL}/redefinir-senha?token=${encodeURIComponent(token)}`;
  // Esperar o fornecedor de e-mail aqui revelaria, pelo tempo de resposta, que a conta existe.
  await depoisDaResposta(() =>
    enviarEmail({
      para: usuario.email,
      assunto: "Teclar: redefinição de senha",
      texto:
        `Olá, ${usuario.nome}.\n\nPara criar uma nova senha, acesse o link abaixo (válido por 60 minutos):\n${link}\n\n` +
        `Se você não pediu a troca, ignore este e-mail.`,
    }),
  );
}

export async function redefinirSenha(token: string, novaSenha: string): Promise<void> {
  const invalido = () => erros.validacao("Link inválido ou expirado. Peça um novo.", { token: "Link inválido ou expirado." });
  const registro = await db.tokenRecuperacao.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!registro || registro.usadoEm || registro.expiraEm.getTime() <= Date.now()) throw invalido();

  const senhaHash = await gerarHashSenha(novaSenha);
  // Marca como usado de forma condicional: duas requisições simultâneas não usam o mesmo token.
  const marcado = await db.tokenRecuperacao.updateMany({
    where: { id: registro.id, usadoEm: null },
    data: { usadoEm: new Date() },
  });
  if (marcado.count === 0) throw invalido();
  await db.usuario.update({ where: { id: registro.usuarioId }, data: { senhaHash } });
  // Troca de senha encerra todas as sessões (plan §9, A07).
  await revogarTodasDoUsuario(registro.usuarioId);
}
