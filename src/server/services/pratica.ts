/**
 * Prática de lição: iniciar (RF-015, T016) e registrar tentativa (RF-012, RF-013, T017).
 */
import { randomInt } from "node:crypto";
import { separarVariacoes } from "@/keyboard/caracteres";
import { db } from "@/server/db";
import { ehViolacaoUnicidade, erros } from "@/server/http/erros";
import type { UsuarioSessao } from "@/server/auth/sessao";
import { consumir, REGRAS } from "@/server/ratelimit";
import type { TentativaEntrada } from "@/server/validation/tentativa";
import {
  aprovou,
  descompactar,
  estrelas as calcularEstrelas,
  metricas,
  reproduzir,
  type Config,
} from "@/typing-engine";
import {
  calcularTrilha,
  carregarConteudoPublicado,
  carregarDesempenho,
  licaoSeguinte,
  localizarLicao,
  type Trilha,
} from "./progresso";

type LicaoBase = {
  tipo: string;
  permiteBackspace: boolean;
  tempoLimiteS: number | null;
};

export function configDaLicao(licao: LicaoBase, texto: string): Config {
  return {
    texto,
    permiteBackspace: licao.permiteBackspace,
    tempoLimiteMs: licao.tempoLimiteS ? licao.tempoLimiteS * 1000 : null,
    ciclico: licao.tipo === "DESAFIO_TEMPO",
  };
}

export type InicioLicao = {
  licao: {
    id: string;
    titulo: string;
    tipo: string;
    versao: number;
    metaPpm: number;
    metaPrecisao: number;
    tempoLimiteS: number | null;
    mostraTeclado: boolean;
    permiteBackspace: boolean;
    teclasFoco: string[];
    numero: number | null;
    nivel: { id: string; nome: string; numero: number | null };
  };
  variacao: number;
  texto: string;
  previa: boolean;
};

/**
 * Devolve o texto sorteado, as metas e as configurações.
 * ALUNO: só em lição publicada e disponível (403 se bloqueada).
 * DONO: qualquer lição, em modo pré-visualização (RF-007), sem gravar nada.
 * Visitante (null): qualquer lição publicada, sem bloqueio e sem gravar nada.
 */
export async function iniciarLicao(usuario: UsuarioSessao | null, licaoId: string): Promise<InicioLicao> {
  const licao = await db.licao.findUnique({ where: { id: licaoId }, include: { nivel: true } });
  const dono = usuario?.papel === "DONO";
  const previa = !usuario || dono;
  if (!licao || (!dono && (licao.status !== "PUBLICADA" || licao.nivel.arquivadoEm))) {
    throw erros.naoEncontrado("Lição não encontrada.");
  }

  if (licao.musicaId) throw erros.conflito("Esta lição é uma música. Abra-a pelo módulo de Músicas.");

  let numero: number | null = null;
  let numeroNivel: number | null = null;
  if (usuario && !dono) {
    const trilha = await trilhaDe(usuario.id);
    const local = localizarLicao(trilha, licaoId);
    if (!local || local.licao.estado === "bloqueada") {
      throw erros.semPermissao("Esta lição ainda está bloqueada.");
    }
    numero = local.licao.numero;
    numeroNivel = local.nivel.numero;
  }

  const variacoes = separarVariacoes(licao.conteudo);
  const variacao = variacoes.length > 1 ? randomInt(variacoes.length) : 0;
  return {
    licao: {
      id: licao.id,
      titulo: licao.titulo,
      tipo: licao.tipo,
      versao: licao.versao,
      metaPpm: licao.metaPpm,
      metaPrecisao: licao.metaPrecisao,
      tempoLimiteS: licao.tempoLimiteS,
      mostraTeclado: licao.mostraTeclado,
      permiteBackspace: licao.permiteBackspace,
      teclasFoco: licao.teclasFoco,
      numero,
      nivel: { id: licao.nivel.id, nome: licao.nivel.nome, numero: numeroNivel },
    },
    variacao,
    texto: variacoes[variacao] ?? "",
    previa,
  };
}

/** Lição seguinte na ordem da trilha: só publicadas para o visitante; para o dono, também rascunhos. */
export async function proximaSemRegistro(licaoId: string, dono: boolean): Promise<{ id: string; titulo: string } | null> {
  const licoes = await db.licao.findMany({
    where: { status: { in: dono ? ["PUBLICADA", "RASCUNHO"] : ["PUBLICADA"] }, nivel: { arquivadoEm: null } },
    orderBy: [{ nivel: { ordem: "asc" } }, { ordem: "asc" }],
    select: { id: true, titulo: true },
  });
  const i = licoes.findIndex((l) => l.id === licaoId);
  return i < 0 ? null : (licoes[i + 1] ?? null);
}

async function trilhaDe(usuarioId: string): Promise<Trilha> {
  const [conteudo, desempenho] = await Promise.all([carregarConteudoPublicado(), carregarDesempenho([usuarioId])]);
  return calcularTrilha(conteudo, desempenho.get(usuarioId) ?? new Map());
}

export type ResultadoRegistro = {
  repetida: boolean;
  tentativa: TentativaPublica;
  liberou: { licoes: Array<{ id: string; titulo: string }>; niveis: Array<{ id: string; nome: string }> };
  proximaLicaoId: string | null;
};

export type TentativaPublica = {
  id: string;
  licaoId: string | null;
  ppm: number;
  precisao: number;
  erros: number;
  toquesTotal: number;
  duracaoMs: number;
  aprovada: boolean;
  estrelas: number;
  metaPpm: number;
  metaPrecisao: number;
  errosPorTecla: Record<string, Record<string, number>>;
  criadoEm: string;
};

type LinhaTentativa = {
  id: string;
  licaoId: string | null;
  ppm: unknown;
  precisao: unknown;
  erros: number;
  toquesTotal: number;
  duracaoMs: number;
  aprovada: boolean;
  estrelas: number;
  metaPpm: number;
  metaPrecisao: number;
  errosPorTecla: unknown;
  criadoEm: Date;
};

export function tentativaPublica(t: LinhaTentativa): TentativaPublica {
  return {
    id: t.id,
    licaoId: t.licaoId,
    ppm: Number(t.ppm),
    precisao: Number(t.precisao),
    erros: t.erros,
    toquesTotal: t.toquesTotal,
    duracaoMs: t.duracaoMs,
    aprovada: t.aprovada,
    estrelas: t.estrelas,
    metaPpm: t.metaPpm,
    metaPrecisao: t.metaPrecisao,
    errosPorTecla: (t.errosPorTecla ?? {}) as Record<string, Record<string, number>>,
    criadoEm: t.criadoEm.toISOString(),
  };
}

/**
 * RF-012: recalcula tudo a partir do registro de toques; os números do cliente
 * nunca são lidos. Idempotente pelo id gerado no cliente.
 */
export async function registrarTentativa(usuario: UsuarioSessao, entrada: TentativaEntrada & { versao?: number }): Promise<ResultadoRegistro> {
  if (usuario.papel !== "ALUNO") throw erros.semPermissao("Só alunos registram tentativas.");

  // Reenvio da mesma tentativa (AC-021): devolve o registro existente sem contar no limite.
  const existente = await db.tentativa.findUnique({ where: { id: entrada.id } });
  if (existente) {
    if (existente.usuarioId !== usuario.id) throw erros.conflito("Identificador de tentativa já utilizado.");
    return { repetida: true, tentativa: tentativaPublica(existente), liberou: { licoes: [], niveis: [] }, proximaLicaoId: null };
  }

  await consumir(`tentativa:${usuario.id}`, REGRAS.tentativasPorAluno);

  const licao = await db.licao.findUnique({ where: { id: entrada.licaoId }, include: { nivel: true } });
  if (!licao || licao.status !== "PUBLICADA" || licao.nivel.arquivadoEm) throw erros.naoEncontrado("Lição não encontrada.");

  const [conteudo, desempenhoPorUsuario] = await Promise.all([carregarConteudoPublicado(), carregarDesempenho([usuario.id])]);
  const desempenho = desempenhoPorUsuario.get(usuario.id) ?? new Map();
  const antes = calcularTrilha(conteudo, desempenho);
  const local = localizarLicao(antes, licao.id);
  // AC-025
  if (!local || local.licao.estado === "bloqueada") throw erros.semPermissao("Esta lição ainda está bloqueada.");

  if (entrada.versao !== undefined && entrada.versao !== licao.versao) {
    throw erros.conflito("A lição foi alterada enquanto você praticava. Recomece para usar a versão atual.");
  }

  const texto = separarVariacoes(licao.conteudo)[entrada.variacao];
  if (texto === undefined) throw erros.validacao("Variação inexistente.", { variacao: "Variação inexistente." });

  const registro = descompactar(entrada.registro);
  const replay = reproduzir(configDaLicao(licao, texto), registro);
  if (!replay.ok) throw erros.implausivel(replay.motivo); // AC-020

  const m = metricas(replay.estado);
  const aprovada = aprovou(m.ppm, m.precisao, licao.metaPpm, licao.metaPrecisao);
  const nEstrelas = calcularEstrelas(m.ppm, m.precisao, licao.metaPpm, licao.metaPrecisao);

  let linha;
  try {
    linha = await db.tentativa.create({
      data: {
        id: entrada.id,
        usuarioId: usuario.id,
        licaoId: licao.id,
        licaoVersao: licao.versao,
        variacao: entrada.variacao,
        textoUsado: texto,
        metaPpm: licao.metaPpm,
        metaPrecisao: licao.metaPrecisao,
        duracaoMs: m.duracaoMs,
        toquesTotal: m.toquesTotal,
        toquesCorretos: m.toquesCorretos,
        erros: m.erros,
        ppm: m.ppm,
        precisao: m.precisao,
        errosPorTecla: replay.estado.errosPorTecla,
        aprovada,
        estrelas: nEstrelas,
        registroToques: entrada.registro,
      },
    });
  } catch (e) {
    // Duas requisições simultâneas com o mesmo id: a segunda devolve a primeira.
    if (ehViolacaoUnicidade(e)) {
      const outra = await db.tentativa.findUnique({ where: { id: entrada.id } });
      if (outra && outra.usuarioId === usuario.id) {
        return { repetida: true, tentativa: tentativaPublica(outra), liberou: { licoes: [], niveis: [] }, proximaLicaoId: null };
      }
      throw erros.conflito("Identificador de tentativa já utilizado.");
    }
    throw e;
  }

  // O que esta tentativa liberou: compara a trilha antes e depois.
  const anterior = desempenho.get(licao.id);
  const novoDesempenho = new Map(desempenho);
  novoDesempenho.set(licao.id, {
    aprovada: aprovada || anterior?.aprovada === true,
    melhorPpm: Math.max(m.ppm, anterior?.melhorPpm ?? 0),
    melhorPrecisao: Math.max(m.precisao, anterior?.melhorPrecisao ?? 0),
  });
  const depois = calcularTrilha(conteudo, novoDesempenho);
  const bloqueadasAntes = new Set(antes.niveis.flatMap((n) => n.licoes.filter((l) => l.estado === "bloqueada").map((l) => l.id)));
  const niveisBloqueadosAntes = new Set(antes.niveis.filter((n) => n.estado === "bloqueado").map((n) => n.id));

  return {
    repetida: false,
    tentativa: tentativaPublica(linha),
    liberou: {
      licoes: depois.niveis
        .flatMap((n) => n.licoes)
        .filter((l) => bloqueadasAntes.has(l.id) && l.estado !== "bloqueada")
        .map((l) => ({ id: l.id, titulo: l.titulo })),
      niveis: depois.niveis
        .filter((n) => niveisBloqueadosAntes.has(n.id) && n.estado !== "bloqueado")
        .map((n) => ({ id: n.id, nome: n.nome })),
    },
    proximaLicaoId: licaoSeguinte(depois, licao.id)?.id ?? null,
  };
}
