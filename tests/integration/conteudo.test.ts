import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { GET as listarNiveis, POST as postNivel } from "../../app/api/admin/niveis/route";
import { PATCH as patchNivel } from "../../app/api/admin/niveis/[id]/route";
import { POST as postLicao } from "../../app/api/admin/licoes/route";
import { PATCH as patchLicao } from "../../app/api/admin/licoes/[id]/route";
import { POST as acaoLicao } from "../../app/api/admin/licoes/[id]/[acao]/route";
import { GET as trilha } from "../../app/api/aluno/trilha/route";
import { GET as iniciar } from "../../app/api/licoes/[id]/iniciar/route";
import { POST as postTentativa } from "../../app/api/tentativas/route";
import { criarLicao, criarNivel, criarUsuario, ctx, json, registroPerfeito, requisicao } from "./helpers";
import { randomUUID } from "node:crypto";

const licaoValida = (nivelId: string, extra: Record<string, unknown> = {}) => ({
  titulo: "Palavras com a fileira inferior",
  nivelId,
  ordem: 4,
  tipo: "PALAVRAS",
  conteudo: "a vaca zangada comeu o capim",
  teclasFoco: ["Z", "X", "c"],
  metaPpm: 35,
  metaPrecisao: 95,
  tempoLimiteS: null,
  exigeAnterior: true,
  mostraTeclado: true,
  permiteBackspace: false,
  ...extra,
});

async function cenario() {
  const dono = await criarUsuario("DONO");
  const aluno = await criarUsuario("ALUNO");
  const nivel = await criarNivel(1);
  return { dono, aluno, nivel };
}

const salvar = (cookie: string, licao: unknown, publicar = false) =>
  postLicao(requisicao("POST", "/api/admin/licoes", { cookie, body: { licao, publicar } }), {});

const trilhaDe = async (cookie: string) => json(await trilha(requisicao("GET", "/api/aluno/trilha", { cookie }), {}));

describe("lições (RF-005)", () => {
  it("AC-006: rascunho aparece na administração e não para alunos", async () => {
    const { dono, aluno, nivel } = await cenario();
    const r = await salvar(dono.cookie, licaoValida(nivel.id));
    expect(r.status).toBe(201);
    const { licao } = await json(r);
    expect(licao.status).toBe("RASCUNHO");
    expect(licao.teclasFoco).toEqual(["z", "x", "c"]);
    expect((await trilhaDe(aluno.cookie)).niveis).toEqual([]);
  });

  it("AC-007: ao publicar, aparece na trilha na posição definida", async () => {
    const { dono, aluno, nivel } = await cenario();
    await criarLicao(nivel.id, 1);
    const { licao } = await json(await salvar(dono.cookie, licaoValida(nivel.id)));
    const r = await acaoLicao(requisicao("POST", "/x", { cookie: dono.cookie }), ctx({ id: licao.id, acao: "publicar" }));
    expect(r.status).toBe(200);
    const t = await trilhaDe(aluno.cookie);
    expect(t.niveis[0].licoes.map((l: { titulo: string }) => l.titulo)).toEqual(["Lição 1", "Palavras com a fileira inferior"]);
  });

  it("AC-008: posição duplicada no nível é recusada com a mensagem específica", async () => {
    const { dono, nivel } = await cenario();
    await criarLicao(nivel.id, 4);
    const r = await salvar(dono.cookie, licaoValida(nivel.id));
    expect(r.status).toBe(409);
    expect((await json(r)).erro.campos.ordem).toBe("Já existe uma lição nesta posição.");
  });

  it("T005: o índice parcial do banco impede posição duplicada mesmo fora do serviço", async () => {
    const { nivel } = await cenario();
    await criarLicao(nivel.id, 2);
    await expect(criarLicao(nivel.id, 2)).rejects.toThrow();
    // arquivada libera a posição
    await criarLicao(nivel.id, 3, { status: "ARQUIVADA" });
    await expect(criarLicao(nivel.id, 3)).resolves.toBeTruthy();
  });

  it("AC-009: Desafio de tempo sem tempo limite marca o campo como obrigatório", async () => {
    const { dono, nivel } = await cenario();
    const r = await salvar(dono.cookie, licaoValida(nivel.id, { tipo: "DESAFIO_TEMPO", tempoLimiteS: null }));
    expect(r.status).toBe(400);
    expect((await json(r)).erro.campos.tempoLimiteS).toMatch(/Obrigatório/);
  });

  it("AC-010: caractere inválido é recusado indicando a posição", async () => {
    const { dono, nivel } = await cenario();
    const r = await salvar(dono.cookie, licaoValida(nivel.id, { conteudo: "abc€def" }));
    expect(r.status).toBe(400);
    expect((await json(r)).erro.campos.conteudo).toMatch(/posição 4/);
  });

  it("AC-011: editar lição publicada não altera tentativas antigas e incrementa a versão", async () => {
    const { dono, aluno, nivel } = await cenario();
    const licao = await criarLicao(nivel.id, 1, { conteudo: "abc", metaPpm: 5, metaPrecisao: 50 });
    const r = await postTentativa(
      requisicao("POST", "/api/tentativas", {
        cookie: aluno.cookie,
        body: { id: randomUUID(), licaoId: licao.id, variacao: 0, registro: registroPerfeito("abc") },
      }),
      {},
    );
    expect(r.status).toBe(201);

    const edit = await patchLicao(
      requisicao("PATCH", "/x", {
        cookie: dono.cookie,
        body: { licao: licaoValida(nivel.id, { ordem: 1, conteudo: "texto novo", metaPpm: 60, metaPrecisao: 99 }) },
      }),
      ctx({ id: licao.id }),
    );
    expect(edit.status).toBe(200);
    expect((await json(edit)).licao.versao).toBe(2);

    const antiga = await db.tentativa.findFirstOrThrow();
    expect(antiga).toMatchObject({ textoUsado: "abc", metaPpm: 5, metaPrecisao: 50, licaoVersao: 1 });
  });

  it("arquivar tira da trilha; desarquivar volta para rascunho; duplicar cria rascunho no fim", async () => {
    const { dono, aluno, nivel } = await cenario();
    const l = await criarLicao(nivel.id, 1);
    const acao = (id: string, a: string) => acaoLicao(requisicao("POST", "/x", { cookie: dono.cookie }), ctx({ id, acao: a }));

    const dup = await json(await acao(l.id, "duplicar"));
    expect(dup.licao).toMatchObject({ status: "RASCUNHO", ordem: 2, titulo: "Lição 1 (cópia)" });

    expect((await acao(l.id, "arquivar")).status).toBe(200);
    expect((await trilhaDe(aluno.cookie)).niveis).toEqual([]);
    expect((await json(await acao(l.id, "desarquivar"))).licao.status).toBe("RASCUNHO");
    // transição inválida
    expect((await acao(l.id, "desarquivar")).status).toBe(409);
  });

  it("mover para posição ocupada troca as duas lições", async () => {
    const { dono, nivel } = await cenario();
    const a = await criarLicao(nivel.id, 1);
    const b = await criarLicao(nivel.id, 2);
    const r = await acaoLicao(
      requisicao("POST", "/x", { cookie: dono.cookie, body: { ordem: 2 } }),
      ctx({ id: a.id, acao: "mover" }),
    );
    expect(r.status).toBe(200);
    const [na, nb] = await Promise.all([db.licao.findUniqueOrThrow({ where: { id: a.id } }), db.licao.findUniqueOrThrow({ where: { id: b.id } })]);
    expect([na.ordem, nb.ordem]).toEqual([2, 1]);
  });

  it("T022: criar, publicar e arquivar ficam na auditoria", async () => {
    const { dono, nivel } = await cenario();
    const { licao } = await json(await salvar(dono.cookie, licaoValida(nivel.id), true));
    await acaoLicao(requisicao("POST", "/x", { cookie: dono.cookie }), ctx({ id: licao.id, acao: "arquivar" }));
    const acoes = await db.auditoriaConteudo.findMany({ where: { entidadeId: licao.id }, orderBy: { criadoEm: "asc" } });
    expect(acoes.map((a) => a.acao)).toEqual(["criar", "publicar", "arquivar"]);
    expect(acoes.every((a) => a.usuarioId === dono.id)).toBe(true);
  });
});

describe("níveis (RF-004)", () => {
  it("cria, reordena por troca e arquiva escondendo da trilha", async () => {
    const { dono, aluno } = await cenario(); // já existe nível de ordem 1
    const r = await postNivel(requisicao("POST", "/x", { cookie: dono.cookie, body: { nome: "Fileira superior", ordem: 2 } }), {});
    expect(r.status).toBe(201);
    const { nivel } = await json(r);
    await criarLicao(nivel.id, 1);

    const dup = await postNivel(requisicao("POST", "/x", { cookie: dono.cookie, body: { nome: "Outro", ordem: 2 } }), {});
    expect(dup.status).toBe(409);

    const mover = await patchNivel(requisicao("PATCH", "/x", { cookie: dono.cookie, body: { ordem: 1 } }), ctx({ id: nivel.id }));
    expect(mover.status).toBe(200);
    const lista = (await json(await listarNiveis(requisicao("GET", "/x", { cookie: dono.cookie }), {}))).niveis;
    expect(lista.map((n: { nome: string }) => n.nome)).toEqual(["Fileira superior", "Nível 1"]);

    expect((await trilhaDe(aluno.cookie)).niveis).toHaveLength(1);
    await patchNivel(requisicao("PATCH", "/x", { cookie: dono.cookie, body: { arquivado: true } }), ctx({ id: nivel.id }));
    expect((await trilhaDe(aluno.cookie)).niveis).toHaveLength(0);
  });
});

describe("pré-visualização (RF-007)", () => {
  it("AC-012: dono abre rascunho em modo prévia e não pode gravar tentativa", async () => {
    const { dono, nivel } = await cenario();
    const l = await criarLicao(nivel.id, 1, { status: "RASCUNHO", conteudo: "um\n\ndois\n\ntres" });
    const r = await iniciar(requisicao("GET", "/x", { cookie: dono.cookie }), ctx({ id: l.id }));
    expect(r.status).toBe(200);
    const corpo = await json(r);
    expect(corpo.previa).toBe(true);
    expect(["um", "dois", "tres"]).toContain(corpo.texto);

    const envio = await postTentativa(
      requisicao("POST", "/api/tentativas", {
        cookie: dono.cookie,
        body: { id: randomUUID(), licaoId: l.id, variacao: 0, registro: registroPerfeito("um") },
      }),
      {},
    );
    expect(envio.status).toBe(403);
    expect(await db.tentativa.count()).toBe(0);
  });
});
