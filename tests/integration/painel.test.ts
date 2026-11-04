import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { GET as trilha } from "../../app/api/aluno/trilha/route";
import { GET as resumo } from "../../app/api/aluno/resumo/route";
import { GET as alunos } from "../../app/api/admin/alunos/route";
import { aprovarDireto, criarLicao, criarNivel, criarUsuario, json, requisicao } from "./helpers";

describe("painel do aluno (RF-008)", () => {
  it("AC-027: sem nível publicado a trilha vem vazia", async () => {
    const aluno = await criarUsuario("ALUNO");
    const n = await criarNivel(1);
    await criarLicao(n.id, 1, { status: "RASCUNHO" });
    const t = await json(await trilha(requisicao("GET", "/x", { cookie: aluno.cookie }), {}));
    expect(t).toMatchObject({ niveis: [], totalLicoes: 0, proximaLicao: null });
  });

  it("AC-028: tentativas ontem e hoje (não anteontem) → sequência de 2 dias", async () => {
    const aluno = await criarUsuario("ALUNO");
    const n = await criarNivel(1);
    const l = await criarLicao(n.id, 1);
    const dia = 24 * 3600_000;
    await aprovarDireto(aluno.id, l.id, new Date());
    await aprovarDireto(aluno.id, l.id, new Date(Date.now() - dia));
    await aprovarDireto(aluno.id, l.id, new Date(Date.now() - 3 * dia));
    const r = await json(await resumo(requisicao("GET", "/x", { cookie: aluno.cookie }), {}));
    expect(r).toMatchObject({ sequenciaDias: 2, ppmMedio: 36, precisaoMedia: 100, licoesAprovadas: 1, licoesTotal: 1, tempoTotalMs: 3000 });
  });

  it("médias usam só as últimas 20 tentativas (P-05)", async () => {
    const aluno = await criarUsuario("ALUNO");
    const n = await criarNivel(1);
    const l = await criarLicao(n.id, 1);
    const antiga = await aprovarDireto(aluno.id, l.id, new Date(Date.now() - 3600_000));
    await db.tentativa.update({ where: { id: antiga.id }, data: { ppm: 1000 } });
    for (let i = 0; i < 20; i++) await aprovarDireto(aluno.id, l.id);
    const r = await json(await resumo(requisicao("GET", "/x", { cookie: aluno.cookie }), {}));
    expect(r.ppmMedio).toBe(36);
  });
});

describe("lista de alunos (RF-014)", () => {
  it("AC-029: 30 alunos → 25 na primeira página e 5 na segunda", async () => {
    const dono = await criarUsuario("DONO");
    for (let i = 0; i < 30; i++) await criarUsuario("ALUNO", { nome: `Aluno ${String(i).padStart(2, "0")}` });
    const p1 = await json(await alunos(requisicao("GET", "/api/admin/alunos", { cookie: dono.cookie }), {}));
    const p2 = await json(await alunos(requisicao("GET", "/api/admin/alunos?pagina=2", { cookie: dono.cookie }), {}));
    expect([p1.alunos.length, p2.alunos.length, p1.total, p1.totalPaginas]).toEqual([25, 5, 30, 2]);
    expect(p1.alunos.every((a: { email: string }) => a.email !== dono.email)).toBe(true);
  });

  it("busca por nome ou e-mail e mostra progresso", async () => {
    const dono = await criarUsuario("DONO");
    const ana = await criarUsuario("ALUNO", { nome: "Ana Maria", email: "ana@escola.com" });
    await criarUsuario("ALUNO", { nome: "Bruno", email: "bruno@escola.com" });
    const n = await criarNivel(1, "Fileira base");
    const l = await criarLicao(n.id, 1);
    await aprovarDireto(ana.id, l.id);

    for (const busca of ["ana m", "ANA@ESC"]) {
      const r = await json(await alunos(requisicao("GET", `/api/admin/alunos?busca=${encodeURIComponent(busca)}`, { cookie: dono.cookie }), {}));
      expect(r.alunos).toHaveLength(1);
      expect(r.alunos[0]).toMatchObject({ nome: "Ana Maria", licoesAprovadas: 1, ppmMedio: 36, nivelAtual: "Nível 1 · Fileira base" });
    }
  });
});
