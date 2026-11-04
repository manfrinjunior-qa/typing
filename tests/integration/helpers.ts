/** Utilitários dos testes de integração: chamam os handlers reais com Request. */
import { randomUUID } from "node:crypto";
import { db } from "@/server/db";
import { gerarHashSenha } from "@/server/auth/senha";
import { criarSessao, COOKIE_SESSAO } from "@/server/auth/sessao";
import type { Papel, TipoLicao } from "@/generated/prisma/enums";

export const BASE = "http://localhost:3000";

let hashPadrao: Promise<string> | undefined;
const senhaHash = () => (hashPadrao ??= gerarHashSenha("senha-de-teste-123"));

export async function criarUsuario(papel: Papel = "ALUNO", extra: { nome?: string; email?: string } = {}) {
  const u = await db.usuario.create({
    data: {
      nome: extra.nome ?? `Usuário ${papel}`,
      email: extra.email ?? `${papel.toLowerCase()}-${randomUUID()}@teste.local`,
      senhaHash: await senhaHash(),
      papel,
    },
  });
  const { token } = await criarSessao(u.id);
  return { ...u, cookie: `${COOKIE_SESSAO}=${token}` };
}

type Opcoes = { cookie?: string; body?: unknown; headers?: Record<string, string> };

export function requisicao(metodo: string, caminho: string, op: Opcoes = {}): Request {
  const headers: Record<string, string> = { ...op.headers };
  if (op.cookie) headers.cookie = op.cookie;
  if (op.body !== undefined) headers["content-type"] = "application/json";
  return new Request(`${BASE}${caminho}`, {
    method: metodo,
    headers,
    body: op.body === undefined ? undefined : JSON.stringify(op.body),
  });
}

export function ctx<P extends Record<string, string>>(params: P) {
  return { params: Promise.resolve(params) };
}

// Corpos de resposta em testes são inspecionados de forma dinâmica.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function json(r: Response): Promise<any> {
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

export async function criarNivel(ordem: number, nome = `Nível ${ordem}`) {
  return db.nivel.create({ data: { nome, ordem } });
}

export async function criarLicao(
  nivelId: string,
  ordem: number,
  extra: Partial<{
    conteudo: string;
    tipo: TipoLicao;
    metaPpm: number;
    metaPrecisao: number;
    exigeAnterior: boolean;
    status: "RASCUNHO" | "PUBLICADA" | "ARQUIVADA";
    tempoLimiteS: number | null;
    teclasFoco: string[];
    permiteBackspace: boolean;
  }> = {},
) {
  return db.licao.create({
    data: {
      nivelId,
      ordem,
      titulo: `Lição ${ordem}`,
      tipo: extra.tipo ?? "PALAVRAS",
      conteudo: extra.conteudo ?? "abc",
      teclasFoco: extra.teclasFoco ?? [],
      metaPpm: extra.metaPpm ?? 10,
      metaPrecisao: extra.metaPrecisao ?? 90,
      exigeAnterior: extra.exigeAnterior ?? true,
      status: extra.status ?? "PUBLICADA",
      tempoLimiteS: extra.tempoLimiteS ?? null,
      permiteBackspace: extra.permiteBackspace ?? false,
    },
  });
}

/** Registro de toques digitando `texto` sem erros, com `passoMs` entre toques. */
export function registroPerfeito(texto: string, passoMs = 200): Array<[number, string]> {
  return [...texto].map((c, i) => [i * passoMs, c]);
}

/** Cria uma tentativa aprovada diretamente no banco (atalho para cenários de trilha). */
export async function aprovarDireto(usuarioId: string, licaoId: string, criadoEm = new Date()) {
  return db.tentativa.create({
    data: {
      id: randomUUID(),
      usuarioId,
      licaoId,
      licaoVersao: 1,
      variacao: 0,
      textoUsado: "abc",
      metaPpm: 10,
      metaPrecisao: 90,
      duracaoMs: 1000,
      toquesTotal: 3,
      toquesCorretos: 3,
      erros: 0,
      ppm: 36,
      precisao: 100,
      errosPorTecla: {},
      aprovada: true,
      estrelas: 3,
      criadoEm,
    },
  });
}
