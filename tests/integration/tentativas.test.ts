import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { iniciarLicao } from "@/server/services/pratica";
import { POST as postTentativa } from "../../app/api/tentativas/route";
import { GET as getTentativa } from "../../app/api/tentativas/[id]/route";
import { GET as iniciar } from "../../app/api/licoes/[id]/iniciar/route";
import { GET as trilha } from "../../app/api/aluno/trilha/route";
import { aprovarDireto, criarLicao, criarNivel, criarUsuario, ctx, json, registroPerfeito, requisicao } from "./helpers";

const enviar = (cookie: string, body: Record<string, unknown>) =>
  postTentativa(requisicao("POST", "/api/tentativas", { cookie, body }), {});

async function cenario() {
  const aluno = await criarUsuario("ALUNO");
  const n1 = await criarNivel(1);
  const n2 = await criarNivel(2);
  const l1 = await criarLicao(n1.id, 1, { conteudo: "abcde", metaPpm: 20, metaPrecisao: 90 });
  const l2 = await criarLicao(n1.id, 2, { conteudo: "fghij" });
  const l3 = await criarLicao(n2.id, 1, { conteudo: "klmno" });
  return { aluno, n1, n2, l1, l2, l3 };
}

describe("registro de tentativas (RF-012)", () => {
  it("AC-019: o servidor ignora números do cliente e recalcula a partir do registro", async () => {
    const { aluno, l1 } = await cenario();
    // 5 caracteres corretos em 1 s (t do último toque = 1000 ms) → 60 PPM
    const registro: Array<[number, string]> = [[0, "a"], [250, "b"], [500, "c"], [750, "d"], [1000, "e"]];
    const r = await enviar(aluno.cookie, { id: randomUUID(), licaoId: l1.id, variacao: 0, registro, ppm: 999, precisao: 100 });
    expect(r.status).toBe(201);
    const corpo = await json(r);
    expect(corpo.tentativa).toMatchObject({ ppm: 60, precisao: 100, erros: 0, aprovada: true });
    const salva = await db.tentativa.findFirstOrThrow();
    expect(Number(salva.ppm)).toBe(60);
  });

  it("AC-020: intervalo médio < 20 ms é recusado com 422 e não conta para desbloqueio", async () => {
    const { aluno, l1 } = await cenario();
    const r = await enviar(aluno.cookie, { id: randomUUID(), licaoId: l1.id, variacao: 0, registro: registroPerfeito("abcde", 5) });
    expect(r.status).toBe(422);
    expect(await db.tentativa.count()).toBe(0);
  });

  it("recusa registro que não corresponde ao texto", async () => {
    const { aluno, l1 } = await cenario();
    const r = await enviar(aluno.cookie, { id: randomUUID(), licaoId: l1.id, variacao: 0, registro: registroPerfeito("ab") });
    expect(r.status).toBe(422);
  });

  it("AC-021: reenviar o mesmo id não duplica (201 e depois 200)", async () => {
    const { aluno, l1 } = await cenario();
    const body = { id: randomUUID(), licaoId: l1.id, variacao: 0, registro: registroPerfeito("abcde") };
    const [r1, r2] = [await enviar(aluno.cookie, body), await enviar(aluno.cookie, body)];
    expect([r1.status, r2.status]).toEqual([201, 200]);
    expect(await db.tentativa.count()).toBe(1);
  });

  it("id já usado por outro aluno é conflito, sem vazar a tentativa", async () => {
    const { aluno, l1 } = await cenario();
    const outro = await criarUsuario("ALUNO");
    const body = { id: randomUUID(), licaoId: l1.id, variacao: 0, registro: registroPerfeito("abcde") };
    await enviar(aluno.cookie, body);
    const r = await enviar(outro.cookie, body);
    expect(r.status).toBe(409);
    expect(JSON.stringify(await json(r))).not.toContain("ppm");
  });

  it("AC-025: lição bloqueada recebe 403 (envio e início)", async () => {
    const { aluno, l2, l3 } = await cenario();
    for (const l of [l2, l3]) {
      const r = await enviar(aluno.cookie, { id: randomUUID(), licaoId: l.id, variacao: 0, registro: registroPerfeito("fghij") });
      expect(r.status).toBe(403);
      expect((await iniciar(requisicao("GET", "/x", { cookie: aluno.cookie }), ctx({ id: l.id }))).status).toBe(403);
    }
  });

  it("visitante abre qualquer lição publicada, mas nunca rascunho, arquivada ou de nível arquivado", async () => {
    const { l3, n1, n2 } = await cenario();
    expect(await iniciarLicao(null, l3.id)).toMatchObject({ previa: true, texto: "klmno" });
    for (const status of ["RASCUNHO", "ARQUIVADA"] as const) {
      const l = await criarLicao(n1.id, 50, { status });
      await expect(iniciarLicao(null, l.id)).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
      await db.licao.delete({ where: { id: l.id } });
    }
    await db.nivel.update({ where: { id: n2.id }, data: { arquivadoEm: new Date() } });
    await expect(iniciarLicao(null, l3.id)).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
  });

  it("aprovar libera a próxima lição e informa o que foi liberado", async () => {
    const { aluno, l1, l2 } = await cenario();
    const r = await json(await enviar(aluno.cookie, { id: randomUUID(), licaoId: l1.id, variacao: 0, registro: registroPerfeito("abcde") }));
    expect(r.tentativa.aprovada).toBe(true);
    expect(r.liberou.licoes).toEqual([{ id: l2.id, titulo: "Lição 2" }]);
    expect(r.proximaLicaoId).toBe(l2.id);
  });

  it("reprovar (precisão abaixo da meta) não libera", async () => {
    const { aluno, l1 } = await cenario();
    const registro: Array<[number, string]> = [[0, "a"], [200, "x"], [400, "b"], [600, "c"], [800, "d"], [1000, "e"]];
    const r = await json(await enviar(aluno.cookie, { id: randomUUID(), licaoId: l1.id, variacao: 0, registro }));
    expect(r.tentativa).toMatchObject({ aprovada: false, precisao: 83.3, estrelas: 0, errosPorTecla: { b: { x: 1 } } });
    expect(r.liberou.licoes).toEqual([]);
  });

  it("AC-026: meta 35/95 com 41/97 → 2 estrelas", async () => {
    const aluno = await criarUsuario("ALUNO");
    const n = await criarNivel(1);
    const texto = "a".repeat(97);
    const l = await criarLicao(n.id, 1, { conteudo: texto, metaPpm: 35, metaPrecisao: 95 });
    // 100 toques, 3 errados → 97%; 97 corretos em t = 97/5/41 min ≈ 28390 ms → 41 PPM
    const dur = Math.round((97 / 5 / 41) * 60000);
    const registro: Array<[number, string]> = Array.from({ length: 100 }, (_, i) => [Math.round((i * dur) / 99), i < 3 ? "b" : "a"]);
    const r = await json(await enviar(aluno.cookie, { id: randomUUID(), licaoId: l.id, variacao: 0, registro }));
    expect(Math.round(r.tentativa.ppm)).toBe(41);
    expect(r.tentativa.precisao).toBe(97);
    expect(r.tentativa.estrelas).toBe(2);
  });

  it("Desafio de tempo: texto cíclico, encerra no limite", async () => {
    const aluno = await criarUsuario("ALUNO");
    const n = await criarNivel(1);
    const l = await criarLicao(n.id, 1, { conteudo: "ab", tipo: "DESAFIO_TEMPO", tempoLimiteS: 30, metaPpm: 1, metaPrecisao: 0 });
    const registro: Array<[number, string]> = Array.from({ length: 50 }, (_, i) => [i * 500, i % 2 ? "b" : "a"]);
    const r = await json(await enviar(aluno.cookie, { id: randomUUID(), licaoId: l.id, variacao: 0, registro }));
    // 50 caracteres em 30 s → 20 PPM
    expect(r.tentativa).toMatchObject({ ppm: 20, duracaoMs: 30000, aprovada: true });
  });

  it("versão desatualizada da lição é conflito", async () => {
    const { aluno, l1 } = await cenario();
    const r = await enviar(aluno.cookie, { id: randomUUID(), licaoId: l1.id, variacao: 0, versao: 7, registro: registroPerfeito("abcde") });
    expect(r.status).toBe(409);
  });

  it("corpo acima de 64 KB recebe 413", async () => {
    const { aluno, l1 } = await cenario();
    const registro = Array.from({ length: 5000 }, (_, i) => [i * 100, "Backspace"]);
    const r = await enviar(aluno.cookie, { id: randomUUID(), licaoId: l1.id, variacao: 0, registro, lixo: "x".repeat(10000) });
    expect(r.status).toBe(413);
  });

  it("limite de 60 envios por hora por aluno", async () => {
    const { aluno, l1 } = await cenario();
    for (let i = 0; i < 60; i++) {
      await db.rateLimit.upsert({
        where: { chave: `tentativa:${aluno.id}` },
        create: { chave: `tentativa:${aluno.id}`, contagem: 60, janelaFim: new Date(Date.now() + 3600_000) },
        update: {},
      });
    }
    const r = await enviar(aluno.cookie, { id: randomUUID(), licaoId: l1.id, variacao: 0, registro: registroPerfeito("abcde") });
    expect(r.status).toBe(429);
  });
});

describe("resultado (RF-013) e isolamento entre alunos", () => {
  it("AC-005: aluno A não lê tentativa do aluno B (404)", async () => {
    const { aluno, l1 } = await cenario();
    const b = await criarUsuario("ALUNO");
    const id = randomUUID();
    await enviar(aluno.cookie, { id, licaoId: l1.id, variacao: 0, registro: registroPerfeito("abcde") });
    expect((await getTentativa(requisicao("GET", "/x", { cookie: aluno.cookie }), ctx({ id }))).status).toBe(200);
    const r = await getTentativa(requisicao("GET", "/x", { cookie: b.cookie }), ctx({ id }));
    expect(r.status).toBe(404);
  });

  it("resultado traz histórico, teclas a reforçar e sugestão de lição de TECLAS", async () => {
    const aluno = await criarUsuario("ALUNO");
    const n = await criarNivel(1);
    const teclas = await criarLicao(n.id, 1, { tipo: "TECLAS", conteudo: "cv", teclasFoco: ["c", "v"], exigeAnterior: false });
    const l = await criarLicao(n.id, 2, { conteudo: "ccccc", metaPpm: 1, metaPrecisao: 0, exigeAnterior: false });
    const id = randomUUID();
    const registro: Array<[number, string]> = [[0, "v"], [200, "v"], ...registroPerfeito("ccccc").map(([t, k]): [number, string] => [t + 400, k])];
    await enviar(aluno.cookie, { id, licaoId: l.id, variacao: 0, registro });
    const d = await json(await getTentativa(requisicao("GET", "/x", { cookie: aluno.cookie }), ctx({ id })));
    expect(d.teclasReforco).toEqual([{ tecla: "c", erros: 2, trocouPor: "v" }]);
    expect(d.sugestao).toMatchObject({ licaoId: teclas.id, tecla: "c" });
    expect(d.historico).toHaveLength(1);
  });
});

describe("trilha com dados reais (RF-009)", () => {
  it("AC-024: todas as lições do nível aprovadas liberam o próximo nível", async () => {
    const { aluno, l1, l2, n2 } = await cenario();
    await aprovarDireto(aluno.id, l1.id);
    await aprovarDireto(aluno.id, l2.id);
    const t = await json(await trilha(requisicao("GET", "/x", { cookie: aluno.cookie }), {}));
    expect(t.niveis.map((n: { estado: string }) => n.estado)).toEqual(["concluido", "disponivel"]);
    expect(t.nivelAtual.id).toBe(n2.id);
  });
});
