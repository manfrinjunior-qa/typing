/**
 * Músicas para quem pratica: menu (RF-020), acesso (RF-017), progresso e tentativa
 * (RF-021, RF-025, RF-028). Visitante e dono não gravam nada no servidor.
 */
import type { Dificuldade, Idioma, Vocabulo } from "@/lib/musica";
import type { UsuarioSessao } from "@/server/auth/sessao";
import { db } from "@/server/db";
import { ehViolacaoUnicidade, erros } from "@/server/http/erros";
import { consumir, REGRAS } from "@/server/ratelimit";
import type { ProgressoMusicaEntrada, TentativaMusicaEntrada } from "@/server/validation/musica";
import {
  avaliar,
  linhasConcluidas,
  linhasParaPraticar,
  metricasDaSessao,
  reproduzirSessao,
  type ModoIngles,
  type ToqueCompacto,
} from "@/typing-engine";
import { proximaSemRegistro } from "./pratica";
import { calcularTrilha, carregarConteudoPublicado, carregarDesempenho, carregarTrilha, licaoSeguinte, localizarLicao, type Trilha } from "./progresso";

export type CartaoMusica = {
  id: string;
  titulo: string;
  artista: string;
  genero: string;
  dificuldade: Dificuldade;
  idioma: Idioma;
  versao: number;
  linhas: number;
  /** Nível que libera a música, com as chaves de progresso das lições dele. */
  libera: { numero: number; licoes: string[] } | null;
  /** Situação do aluno com conta; nula para quem tem o progresso no navegador. */
  conta: { bloqueada: boolean; melhorPpm: number | null; linhaAtual: number | null; atualizadoEm: number } | null;
};

const ehAluno = (u: UsuarioSessao | null): u is UsuarioSessao => u?.papel === "ALUNO";
const nivelConcluido = (trilha: Trilha, nivelId: string) => {
  const n = trilha.niveis.find((x) => x.id === nivelId);
  return !n || n.estado === "concluido"; // nível arquivado ou vazio não prende ninguém
};

export async function menuDeMusicas(usuario: UsuarioSessao | null): Promise<CartaoMusica[]> {
  const [musicas, conteudo] = await Promise.all([
    db.musica.findMany({
      where: { status: "PUBLICADA", noMenu: true },
      orderBy: { titulo: "asc" },
      include: { linhas: { orderBy: { ordem: "asc" }, select: { texto: true } } },
    }),
    carregarConteudoPublicado(),
  ]);
  const niveis = calcularTrilha(conteudo, new Map()).niveis;

  let conta: ((id: string, nivelId: string | null) => CartaoMusica["conta"]) | null = null;
  if (ehAluno(usuario)) {
    const [trilha, melhores, progressos] = await Promise.all([
      carregarTrilha(usuario.id),
      db.tentativa.groupBy({ by: ["musicaId"], where: { usuarioId: usuario.id, musicaId: { not: null } }, _max: { ppm: true } }),
      db.progressoMusica.findMany({ where: { usuarioId: usuario.id }, select: { musicaId: true, versao: true, linhaAtual: true, atualizadoEm: true } }),
    ]);
    const versao = new Map(musicas.map((m) => [m.id, m.versao]));
    conta = (id, nivelId) => {
      const melhor = melhores.find((x) => x.musicaId === id)?._max.ppm;
      const p = progressos.find((x) => x.musicaId === id && x.versao === versao.get(id));
      return {
        bloqueada: nivelId !== null && !nivelConcluido(trilha, nivelId),
        melhorPpm: melhor == null ? null : Number(melhor),
        linhaAtual: p?.linhaAtual ?? null,
        atualizadoEm: p?.atualizadoEm.getTime() ?? 0,
      };
    };
  }

  return musicas.map((m) => {
    const nivel = niveis.find((n) => n.id === m.menuLiberaAposNivelId);
    return {
      id: m.id,
      titulo: m.titulo,
      artista: m.artista,
      genero: m.genero,
      dificuldade: m.dificuldade,
      idioma: m.idioma,
      versao: m.versao,
      linhas: linhasParaPraticar(m.linhas, m.pularRefrao).length,
      libera: nivel ? { numero: nivel.numero, licoes: nivel.licoes.map((l) => l.musicaId ?? l.id) } : null,
      conta: conta?.(m.id, m.menuLiberaAposNivelId) ?? null,
    };
  });
}

export async function musicaDaLicao(licaoId: string): Promise<string | null> {
  return (await db.licao.findUnique({ where: { id: licaoId }, select: { musicaId: true } }))?.musicaId ?? null;
}

/** Música que esta pessoa pode praticar. AC-032: rascunho só existe para o dono. */
async function musicaAcessivel(usuario: UsuarioSessao | null, id: string) {
  const musica = await db.musica.findUnique({
    where: { id },
    include: { linhas: { orderBy: { ordem: "asc" }, include: { vocabulos: { orderBy: { ordem: "asc" } } } }, licao: { select: { id: true, status: true } } },
  });
  if (!musica || (usuario?.papel !== "DONO" && musica.status !== "PUBLICADA")) throw erros.naoEncontrado("Música não encontrada.");
  if (ehAluno(usuario)) {
    const trilha = await carregarTrilha(usuario.id);
    const noMenu = musica.noMenu && (!musica.menuLiberaAposNivelId || nivelConcluido(trilha, musica.menuLiberaAposNivelId));
    const local = musica.licao && localizarLicao(trilha, musica.licao.id);
    if (!noMenu && (!local || local.licao.estado === "bloqueada")) throw erros.semPermissao("Esta música ainda está bloqueada.");
  }
  return { ...musica, praticadas: linhasParaPraticar(musica.linhas, musica.pularRefrao) };
}
type Acessivel = Awaited<ReturnType<typeof musicaAcessivel>>;

export type InicioMusica = {
  musica: {
    id: string;
    titulo: string;
    artista: string;
    genero: string;
    idioma: Idioma;
    versao: number;
    semAcento: boolean;
    modos: ModoIngles[];
    metaPpm: number;
    metaPrecisao: number;
    linhas: Array<{ texto: string; traducao: string | null; vocabulario: Vocabulo[] }>;
  };
  quem: "visitante" | "dono" | "aluno";
  progresso: { modo: ModoIngles | null; registro: ToqueCompacto[] } | null;
  proxima: { id: string; titulo: string } | null;
};

export async function iniciarMusica(usuario: UsuarioSessao | null, id: string): Promise<InicioMusica> {
  const m = await musicaAcessivel(usuario, id);
  const quem = usuario?.papel === "DONO" ? "dono" : ehAluno(usuario) ? "aluno" : "visitante";
  const progresso = ehAluno(usuario)
    ? await db.progressoMusica.findUnique({ where: { usuarioId_musicaId: { usuarioId: usuario.id, musicaId: id } } })
    : null;
  return {
    musica: {
      id: m.id,
      titulo: m.titulo,
      artista: m.artista,
      genero: m.genero,
      idioma: m.idioma,
      versao: m.versao,
      semAcento: m.semAcento,
      modos: m.modos as ModoIngles[],
      metaPpm: m.metaPpm,
      metaPrecisao: m.metaPrecisao,
      linhas: m.praticadas.map((l) => ({
        texto: l.texto,
        traducao: l.traducao,
        vocabulario: l.vocabulos.map(({ termo, significado }) => ({ termo, significado })),
      })),
    },
    quem,
    progresso:
      progresso && progresso.versao === m.versao
        ? { modo: progresso.modo as ModoIngles | null, registro: progresso.registro as ToqueCompacto[] }
        : null,
    proxima: quem !== "aluno" && m.licao ? await proximaSemRegistro(m.licao.id, quem === "dono") : null,
  };
}

function reproduzir(m: Acessivel, entrada: ProgressoMusicaEntrada, parcial: boolean) {
  if (entrada.versao !== m.versao) throw erros.conflito("A música foi alterada enquanto você praticava. Recomece para usar a versão atual.");
  const modoValido = m.idioma === "EN" ? entrada.modo !== null && m.modos.includes(entrada.modo) : entrada.modo === null;
  if (!modoValido) throw erros.validacao("Modo não disponível nesta música.", { modo: "Modo não disponível nesta música." });
  const r = reproduzirSessao({ linhas: m.praticadas, digitarTraducao: entrada.modo === "DIGITAR", semAcento: m.semAcento }, entrada.registro, parcial);
  if (!r.ok) throw erros.implausivel(r.motivo);
  return r.sessao;
}

/** Guarda (ou apaga, com registro vazio) o ponto em que o aluno parou. */
export async function salvarProgressoMusica(usuario: UsuarioSessao, musicaId: string, entrada: ProgressoMusicaEntrada) {
  await consumir(`progresso-musica:${usuario.id}`, REGRAS.progressoMusicaPorAluno);
  const m = await musicaAcessivel(usuario, musicaId);
  if (entrada.registro.length === 0) {
    await db.progressoMusica.deleteMany({ where: { usuarioId: usuario.id, musicaId } });
    return { linhaAtual: 1 };
  }
  const linhaAtual = linhasConcluidas(reproduzir(m, entrada, true)) + 1;
  const dados = { versao: entrada.versao, modo: entrada.modo, registro: entrada.registro, linhaAtual };
  await db.progressoMusica.upsert({
    where: { usuarioId_musicaId: { usuarioId: usuario.id, musicaId } },
    create: { usuarioId: usuario.id, musicaId, ...dados },
    update: dados,
  });
  return { linhaAtual };
}

export type ResultadoTentativaMusica = {
  repetida: boolean;
  ppm: number;
  precisao: number;
  precisaoTraducao: number | null;
  aprovada: boolean;
  estrelas: number;
  proxima: { id: string; titulo: string } | null;
};

/** ADR-04: recalcula tudo a partir dos toques. Idempotente pelo id gerado no navegador. */
export async function registrarTentativaMusica(usuario: UsuarioSessao, entrada: TentativaMusicaEntrada): Promise<ResultadoTentativaMusica> {
  const responder = async (t: { licaoId: string | null; ppm: unknown; precisao: unknown; precisaoTraducao: unknown; aprovada: boolean; estrelas: number }, repetida: boolean) => {
    let proxima = null;
    if (t.licaoId) {
      const [conteudo, desempenho] = await Promise.all([carregarConteudoPublicado(), carregarDesempenho([usuario.id])]);
      const l = licaoSeguinte(calcularTrilha(conteudo, desempenho.get(usuario.id) ?? new Map()), t.licaoId);
      proxima = l && { id: l.id, titulo: l.titulo };
    }
    return {
      repetida,
      ppm: Number(t.ppm),
      precisao: Number(t.precisao),
      precisaoTraducao: t.precisaoTraducao === null ? null : Number(t.precisaoTraducao),
      aprovada: t.aprovada,
      estrelas: t.estrelas,
      proxima,
    };
  };
  const jaGravada = async () => {
    const t = await db.tentativa.findUnique({ where: { id: entrada.id } });
    if (t && (t.usuarioId !== usuario.id || t.musicaId !== entrada.musicaId)) throw erros.conflito("Identificador de tentativa já utilizado.");
    return t;
  };

  const existente = await jaGravada();
  if (existente) return responder(existente, true);
  await consumir(`tentativa:${usuario.id}`, REGRAS.tentativasPorAluno);

  const m = await musicaAcessivel(usuario, entrada.musicaId);
  const r = metricasDaSessao(reproduzir(m, entrada, false));
  const { aprovada, estrelas } = avaliar(r, m.metaPpm, m.metaPrecisao);
  try {
    const [linha] = await db.$transaction([
      db.tentativa.create({
        data: {
          id: entrada.id,
          usuarioId: usuario.id,
          musicaId: m.id,
          licaoId: m.licao?.id ?? null,
          licaoVersao: m.versao,
          variacao: 0,
          textoUsado: m.praticadas.map((l) => l.texto).join("\n"),
          traducaoUsada: entrada.modo === "DIGITAR" ? m.praticadas.map((l) => l.traducao ?? "").join("\n") : null,
          modo: entrada.modo,
          linhasTotal: m.praticadas.length,
          metaPpm: m.metaPpm,
          metaPrecisao: m.metaPrecisao,
          ...r,
          aprovada,
          estrelas,
          registroToques: entrada.registro,
        },
      }),
      db.progressoMusica.deleteMany({ where: { usuarioId: usuario.id, musicaId: m.id } }),
    ]);
    return await responder(linha, false);
  } catch (e) {
    const outra = ehViolacaoUnicidade(e) ? await jaGravada() : null;
    if (outra) return responder(outra, true);
    throw e;
  }
}
