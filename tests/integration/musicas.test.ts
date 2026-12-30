/** Módulo de Músicas pela API e pelos serviços (spec-musicas). Letras fictícias. */
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { iniciarMusica, menuDeMusicas } from "@/server/services/praticaMusica";
import { carregarTrilha } from "@/server/services/progresso";
import * as rotaMusicas from "../../app/api/admin/musicas/route";
import * as rotaMusica from "../../app/api/admin/musicas/[id]/route";
import * as rotaAcao from "../../app/api/admin/musicas/[id]/[acao]/route";
import * as rotaAcaoLicao from "../../app/api/admin/licoes/[id]/[acao]/route";
import * as rotaTentativas from "../../app/api/musicas/tentativas/route";
import * as rotaProgresso from "../../app/api/musicas/[id]/progresso/route";
import { aprovarDireto, criarLicao, criarNivel, criarUsuario, ctx, json, registroPerfeito, requisicao } from "./helpers";

const musica = (extra: Record<string, unknown> = {}) => ({
  titulo: "Paper Moon Road",
  artista: "Banda Inventada",
  genero: "Pop",
  dificuldade: "FACIL",
  idioma: "EN",
  linhas: [
    { texto: "blue sky", traducao: "céu azul", vocabulario: [{ termo: "sky", significado: "céu" }] },
    { texto: "warm sun", traducao: "sol quente", vocabulario: [] },
  ],
  modos: ["VER", "DIGITAR"],
  metaPpm: 10,
  metaPrecisao: 90,
  noMenu: true,
  nivelId: null,
  ordem: 1,
  direitos: true,
  ...extra,
});
const COMPLETO = "blue skycéu azulwarm sunsol quente";

async function cenario() {
  const [dono, aluno, nivel] = [await criarUsuario("DONO"), await criarUsuario("ALUNO"), await criarNivel(1)];
  const salvar = (m: unknown, publicar = true) => rotaMusicas.POST(requisicao("POST", "/x", { cookie: dono.cookie, body: { musica: m, publicar } }), {});
  const criar = async (extra = {}) => (await json(await salvar(musica(extra)))).musica as { id: string; versao: number };
  const editar = (id: string, extra = {}) => rotaMusica.PATCH(requisicao("PATCH", "/x", { cookie: dono.cookie, body: { musica: musica(extra) } }), ctx({ id }));
  const acao = (id: string, nome: string) => rotaAcao.POST(requisicao("POST", "/x", { cookie: dono.cookie, body: {} }), ctx({ id, acao: nome }));
  const praticar = (musicaId: string, extra: Record<string, unknown> = {}) =>
    rotaTentativas.POST(
      requisicao("POST", "/x", { cookie: aluno.cookie, body: { id: randomUUID(), musicaId, versao: 1, modo: "DIGITAR", registro: registroPerfeito(COMPLETO), ...extra } }),
      {},
    );
  const progresso = (id: string, texto: string) =>
    rotaProgresso.PUT(requisicao("PUT", "/x", { cookie: aluno.cookie, body: { versao: 1, modo: "DIGITAR", registro: registroPerfeito(texto) } }), ctx({ id }));
  return { dono, aluno, nivel, salvar, criar, editar, acao, praticar, progresso };
}

describe("cadastro (RF-016, RF-022, RF-029)", () => {
  it("AC-032: rascunho não aparece para alunos nem visitantes", async () => {
    const { salvar, aluno, dono } = await cenario();
    const r = await salvar(musica({ direitos: false }), false);
    expect(r.status).toBe(201);
    const { musica: m } = await json(r);
    expect(m.status).toBe("RASCUNHO");
    expect(await menuDeMusicas(null)).toEqual([]);
    await expect(iniciarMusica(null, m.id)).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
    await expect(iniciarMusica(aluno, m.id)).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
    expect((await iniciarMusica(dono, m.id)).quem).toBe("dono");
  });

  it("AC-039 e AC-040: sem tradução ou sem confirmar os direitos não publica", async () => {
    const { salvar, editar, criar, acao, dono } = await cenario();
    const semDireitos = await salvar(musica({ direitos: false }));
    expect(semDireitos.status).toBe(400);
    expect((await json(semDireitos)).erro.campos).toHaveProperty("direitos");
    const linhas = musica().linhas.map((l, i) => (i ? { ...l, traducao: "" } : l));
    expect((await json(await salvar(musica({ linhas })))).erro.campos.traducao).toContain("linha 2");
    expect(await db.musica.count()).toBe(0);

    const rascunho = (await json(await salvar(musica({ direitos: false }), false))).musica;
    expect((await acao(rascunho.id, "publicar")).status).toBe(400);

    const m = await criar();
    expect(await db.musica.findUnique({ where: { id: m.id } })).toMatchObject({ direitosConfirmadosPor: dono.id, direitosConfirmadosEm: expect.any(Date) });
    expect((await db.auditoriaConteudo.findMany({ where: { entidadeId: m.id } })).map((a) => a.acao).sort()).toEqual(["confirmar-direitos", "criar", "publicar"]);
    expect((await editar(m.id, { direitos: false })).status).toBe(400); // publicada continua precisando
  });

  it("letra em português descarta tradução e modos bilíngues", async () => {
    const { criar } = await cenario();
    const m = await criar({ idioma: "PT" });
    expect((await iniciarMusica(null, m.id)).musica).toMatchObject({ modos: [], linhas: [{ traducao: null, vocabulario: [] }, {}] });
  });
});

describe("onde a música aparece (RF-017)", () => {
  it("AC-034: nos dois lugares; editar vale para os dois", async () => {
    const { criar, editar, aluno, nivel } = await cenario();
    const m = await criar({ nivelId: nivel.id });
    expect((await menuDeMusicas(null)).map((x) => x.titulo)).toEqual(["Paper Moon Road"]);
    expect((await carregarTrilha(aluno.id)).niveis[0]!.licoes).toMatchObject([{ titulo: "Paper Moon Road", tipo: "MUSICA", musicaId: m.id, numero: 1 }]);
    expect((await editar(m.id, { nivelId: nivel.id, titulo: "Outro Nome" })).status).toBe(200);
    expect((await carregarTrilha(aluno.id)).niveis[0]!.licoes[0]!.titulo).toBe("Outro Nome");
    expect((await menuDeMusicas(null))[0]).toMatchObject({ titulo: "Outro Nome", versao: 2 });
  });

  it("AC-035: no menu, bloqueada até concluir o nível escolhido", async () => {
    const { criar, aluno, nivel, praticar } = await cenario();
    const licao = await criarLicao(nivel.id, 1);
    const m = await criar({ menuLiberaAposNivelId: nivel.id });
    expect((await menuDeMusicas(aluno))[0]).toMatchObject({ libera: { numero: 1, licoes: [licao.id] }, conta: { bloqueada: true } });
    expect((await praticar(m.id)).status).toBe(403);
    await aprovarDireto(aluno.id, licao.id);
    expect((await menuDeMusicas(aluno))[0]!.conta!.bloqueada).toBe(false);
    expect((await praticar(m.id)).status).toBe(201);
  });

  it("AC-036: concluir a música conclui a lição na trilha e libera a seguinte", async () => {
    const { criar, aluno, nivel, praticar } = await cenario();
    const m = await criar({ nivelId: nivel.id });
    const seguinte = await criarLicao(nivel.id, 2);
    const r = await json(await praticar(m.id));
    expect(r).toMatchObject({ aprovada: true, precisao: 100, precisaoTraducao: 100, proxima: { id: seguinte.id } });
    expect((await carregarTrilha(aluno.id)).niveis[0]!.licoes.map((l) => l.estado)).toEqual(["aprovada", "disponivel"]);
  });

  it("PM-01: música feita só pelo menu já chega concluída ao entrar na trilha", async () => {
    const { criar, editar, aluno, nivel, praticar } = await cenario();
    const m = await criar();
    await praticar(m.id);
    await editar(m.id, { nivelId: nivel.id });
    expect((await carregarTrilha(aluno.id)).niveis[0]!.licoes[0]!.estado).toBe("aprovada");
  });

  it("AC-041: arquivar tira do menu e da trilha; voltar a rascunho recupera o lugar", async () => {
    const { criar, acao, editar, aluno, nivel } = await cenario();
    const m = await criar({ nivelId: nivel.id });
    expect((await acao(m.id, "arquivar")).status).toBe(200);
    expect(await menuDeMusicas(null)).toEqual([]);
    expect((await carregarTrilha(aluno.id)).niveis).toEqual([]);
    await expect(iniciarMusica(null, m.id)).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
    await acao(m.id, "desarquivar");
    await acao(m.id, "publicar");
    expect((await carregarTrilha(aluno.id)).totalLicoes).toBe(1);
    // só no menu: sai da trilha
    await editar(m.id);
    expect((await carregarTrilha(aluno.id)).totalLicoes).toBe(0);
    expect(await menuDeMusicas(null)).toHaveLength(1);
  });

  it("a lição da música não é alterada pela tela de lições; posição ocupada é recusada", async () => {
    const { criar, salvar, dono, nivel } = await cenario();
    const m = await criar({ nivelId: nivel.id });
    const licao = await db.licao.findUniqueOrThrow({ where: { musicaId: m.id } });
    for (const acao of ["arquivar", "duplicar"]) {
      expect((await rotaAcaoLicao.POST(requisicao("POST", "/x", { cookie: dono.cookie, body: {} }), ctx({ id: licao.id, acao }))).status).toBe(409);
    }
    expect((await salvar(musica({ nivelId: nivel.id }))).status).toBe(409);
    expect(await db.musica.count()).toBe(1); // a transação desfez a segunda
  });
});

describe("prática (RF-021, RF-025, RF-028)", () => {
  it("AC-043: guarda a linha, continua dela e apaga ao concluir", async () => {
    const { criar, aluno, progresso, praticar } = await cenario();
    const m = await criar();
    expect(await json(await progresso(m.id, "blue skycéu azul"))).toEqual({ linhaAtual: 2 });
    expect((await progresso(m.id, "blue sky")).status).toBe(422); // linha pela metade
    expect((await menuDeMusicas(aluno))[0]!.conta).toMatchObject({ linhaAtual: 2, melhorPpm: null });
    expect((await iniciarMusica(aluno, m.id)).progresso).toMatchObject({ modo: "DIGITAR", registro: expect.arrayContaining([[0, "b"]]) });
    await praticar(m.id);
    expect((await menuDeMusicas(aluno))[0]!.conta).toMatchObject({ linhaAtual: null, melhorPpm: expect.any(Number) });
  });

  it("AC-051: grava as duas precisões e a cópia dos textos; a menor decide", async () => {
    const { criar, praticar } = await cenario();
    const m = await criar();
    const id = randomUUID();
    const registro = registroPerfeito(COMPLETO.replace("sol quente", "xxxsol quente"));
    const r = await json(await praticar(m.id, { id, registro }));
    expect(r).toMatchObject({ aprovada: false, estrelas: 0, precisao: 100, precisaoTraducao: 85.7 });
    expect(await db.tentativa.findUnique({ where: { id } })).toMatchObject({
      textoUsado: "blue sky\nwarm sun",
      traducaoUsada: "céu azul\nsol quente",
      modo: "DIGITAR",
      linhasTotal: 2,
      licaoId: null,
    });
    const repetida = await praticar(m.id, { id, registro });
    expect(repetida.status).toBe(200);
    expect(await db.tentativa.count()).toBe(1);
  });

  it("AC-052 e ADR-04: recusa modo desligado, versão antiga e registro que não é da letra", async () => {
    const { criar, praticar } = await cenario();
    const m = await criar();
    expect((await praticar(m.id, { modo: "INGLES", registro: registroPerfeito("blue skywarm sun") })).status).toBe(400);
    expect((await praticar(m.id, { versao: 9 })).status).toBe(409);
    expect((await praticar(m.id, { registro: registroPerfeito("warm") })).status).toBe(422);
    expect((await praticar(m.id, { registro: registroPerfeito(COMPLETO, 1) })).status).toBe(422);
    expect(await db.tentativa.count()).toBe(0);
  });
});
