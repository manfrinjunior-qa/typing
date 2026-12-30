/**
 * T061 — Matriz de autorização: cada rota protegida × (sem sessão, ALUNO, DONO).
 * AC-004: ALUNO em /api/admin/* recebe 403 e nada é alterado.
 */
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import * as adminNiveis from "../../app/api/admin/niveis/route";
import * as adminNivel from "../../app/api/admin/niveis/[id]/route";
import * as adminLicoes from "../../app/api/admin/licoes/route";
import * as adminLicao from "../../app/api/admin/licoes/[id]/route";
import * as adminLicaoAcao from "../../app/api/admin/licoes/[id]/[acao]/route";
import * as adminAlunos from "../../app/api/admin/alunos/route";
import * as alunoTrilha from "../../app/api/aluno/trilha/route";
import * as alunoResumo from "../../app/api/aluno/resumo/route";
import * as iniciar from "../../app/api/licoes/[id]/iniciar/route";
import * as historico from "../../app/api/licoes/[id]/historico/route";
import * as tentativas from "../../app/api/tentativas/route";
import * as tentativa from "../../app/api/tentativas/[id]/route";
import * as adminMusicas from "../../app/api/admin/musicas/route";
import * as adminMusica from "../../app/api/admin/musicas/[id]/route";
import * as adminMusicaAcao from "../../app/api/admin/musicas/[id]/[acao]/route";
import * as tentativasMusica from "../../app/api/musicas/tentativas/route";
import * as progressoMusica from "../../app/api/musicas/[id]/progresso/route";
import { criarLicao, criarNivel, criarUsuario, ctx, requisicao } from "./helpers";

type Papel = "ANONIMO" | "ALUNO" | "DONO";
type Handler = (req: Request, ctx: never) => Promise<Response>;
type Caso = {
  nome: string;
  handler: Handler;
  metodo: string;
  params?: (ids: Ids) => Record<string, string>;
  body?: (ids: Ids) => unknown;
  esperado: Record<Papel, number>;
};
type Ids = { nivelId: string; licaoId: string };

const SO_DONO = { ANONIMO: 401, ALUNO: 403 } as const;
const SO_ALUNO = { ANONIMO: 401, DONO: 403 } as const;

const MUSICA = {
  titulo: "Lua",
  artista: "Banda Inventada",
  genero: "Pop",
  dificuldade: "FACIL",
  idioma: "PT",
  linhas: [{ texto: "abc" }],
  metaPpm: 1,
  metaPrecisao: 1,
  noMenu: true,
  nivelId: null,
  ordem: 1,
};

const casos: Caso[] = [
  { nome: "GET /api/admin/niveis", handler: adminNiveis.GET as Handler, metodo: "GET", esperado: { ...SO_DONO, DONO: 200 } },
  {
    nome: "POST /api/admin/niveis",
    handler: adminNiveis.POST as Handler,
    metodo: "POST",
    body: () => ({ nome: "Novo", ordem: 50 }),
    esperado: { ...SO_DONO, DONO: 201 },
  },
  {
    nome: "PATCH /api/admin/niveis/:id",
    handler: adminNivel.PATCH as Handler,
    metodo: "PATCH",
    params: (i) => ({ id: i.nivelId }),
    body: () => ({ nome: "Renomeado" }),
    esperado: { ...SO_DONO, DONO: 200 },
  },
  { nome: "GET /api/admin/licoes", handler: adminLicoes.GET as Handler, metodo: "GET", esperado: { ...SO_DONO, DONO: 200 } },
  {
    nome: "POST /api/admin/licoes",
    handler: adminLicoes.POST as Handler,
    metodo: "POST",
    body: (i) => ({
      licao: { titulo: "Nova", nivelId: i.nivelId, ordem: 9, tipo: "PALAVRAS", conteudo: "abc", metaPpm: 1, metaPrecisao: 1 },
    }),
    esperado: { ...SO_DONO, DONO: 201 },
  },
  {
    nome: "GET /api/admin/licoes/:id",
    handler: adminLicao.GET as Handler,
    metodo: "GET",
    params: (i) => ({ id: i.licaoId }),
    esperado: { ...SO_DONO, DONO: 200 },
  },
  {
    nome: "PATCH /api/admin/licoes/:id",
    handler: adminLicao.PATCH as Handler,
    metodo: "PATCH",
    params: (i) => ({ id: i.licaoId }),
    body: (i) => ({
      licao: { titulo: "Editada", nivelId: i.nivelId, ordem: 1, tipo: "PALAVRAS", conteudo: "abc", metaPpm: 1, metaPrecisao: 1 },
    }),
    esperado: { ...SO_DONO, DONO: 200 },
  },
  ...(["duplicar", "arquivar"] as const).map(
    (acao): Caso => ({
      nome: `POST /api/admin/licoes/:id/${acao}`,
      handler: adminLicaoAcao.POST as Handler,
      metodo: "POST",
      params: (i) => ({ id: i.licaoId, acao }),
      esperado: { ...SO_DONO, DONO: acao === "duplicar" ? 201 : 200 },
    }),
  ),
  { nome: "GET /api/admin/alunos", handler: adminAlunos.GET as Handler, metodo: "GET", esperado: { ...SO_DONO, DONO: 200 } },
  { nome: "GET /api/aluno/trilha", handler: alunoTrilha.GET as Handler, metodo: "GET", esperado: { ...SO_ALUNO, ALUNO: 200 } },
  { nome: "GET /api/aluno/resumo", handler: alunoResumo.GET as Handler, metodo: "GET", esperado: { ...SO_ALUNO, ALUNO: 200 } },
  {
    nome: "GET /api/licoes/:id/iniciar",
    handler: iniciar.GET as Handler,
    metodo: "GET",
    params: (i) => ({ id: i.licaoId }),
    esperado: { ANONIMO: 401, ALUNO: 200, DONO: 200 },
  },
  {
    nome: "GET /api/licoes/:id/historico",
    handler: historico.GET as Handler,
    metodo: "GET",
    params: (i) => ({ id: i.licaoId }),
    esperado: { ...SO_ALUNO, ALUNO: 200 },
  },
  {
    nome: "POST /api/tentativas",
    handler: tentativas.POST as Handler,
    metodo: "POST",
    body: (i) => ({ id: randomUUID(), licaoId: i.licaoId, variacao: 0, registro: [[0, "a"], [200, "b"], [400, "c"]] }),
    esperado: { ...SO_ALUNO, ALUNO: 201 },
  },
  {
    nome: "GET /api/tentativas/:id",
    handler: tentativa.GET as Handler,
    metodo: "GET",
    params: () => ({ id: randomUUID() }),
    esperado: { ...SO_ALUNO, ALUNO: 404 },
  },
  { nome: "GET /api/admin/musicas", handler: adminMusicas.GET as Handler, metodo: "GET", esperado: { ...SO_DONO, DONO: 200 } },
  { nome: "POST /api/admin/musicas", handler: adminMusicas.POST as Handler, metodo: "POST", body: () => ({ musica: MUSICA }), esperado: { ...SO_DONO, DONO: 201 } },
  // música inexistente: quem tem o papel passa da autorização e recebe 404
  { nome: "GET /api/admin/musicas/:id", handler: adminMusica.GET as Handler, metodo: "GET", params: () => ({ id: randomUUID() }), esperado: { ...SO_DONO, DONO: 404 } },
  {
    nome: "PATCH /api/admin/musicas/:id",
    handler: adminMusica.PATCH as Handler,
    metodo: "PATCH",
    params: () => ({ id: randomUUID() }),
    body: () => ({ musica: MUSICA }),
    esperado: { ...SO_DONO, DONO: 404 },
  },
  {
    nome: "POST /api/admin/musicas/:id/arquivar",
    handler: adminMusicaAcao.POST as Handler,
    metodo: "POST",
    params: () => ({ id: randomUUID(), acao: "arquivar" }),
    esperado: { ...SO_DONO, DONO: 404 },
  },
  {
    nome: "POST /api/musicas/tentativas",
    handler: tentativasMusica.POST as Handler,
    metodo: "POST",
    body: () => ({ id: randomUUID(), musicaId: randomUUID(), versao: 1, modo: null, registro: [[0, "a"]] }),
    esperado: { ...SO_ALUNO, ALUNO: 404 },
  },
  {
    nome: "PUT /api/musicas/:id/progresso",
    handler: progressoMusica.PUT as Handler,
    metodo: "PUT",
    params: () => ({ id: randomUUID() }),
    body: () => ({ versao: 1, modo: null, registro: [] }),
    esperado: { ...SO_ALUNO, ALUNO: 404 },
  },
];

describe("matriz de autorização (T061)", () => {
  for (const caso of casos) {
    for (const papel of ["ANONIMO", "ALUNO", "DONO"] as const) {
      it(`${caso.nome} como ${papel} → ${caso.esperado[papel]}`, async () => {
        const nivel = await criarNivel(1);
        const licao = await criarLicao(nivel.id, 1, { conteudo: "abc" });
        const ids = { nivelId: nivel.id, licaoId: licao.id };
        const usuario = papel === "ANONIMO" ? null : await criarUsuario(papel);
        const auditoriaAntes = await db.auditoriaConteudo.count();

        const req = requisicao(caso.metodo, "/x", { cookie: usuario?.cookie, body: caso.body?.(ids) });
        const r = await caso.handler(req, ctx(caso.params?.(ids) ?? {}) as never);
        expect(r.status).toBe(caso.esperado[papel]);

        if (r.status === 401 || r.status === 403) {
          // nada foi alterado
          expect(await db.auditoriaConteudo.count()).toBe(auditoriaAntes);
          expect(await db.tentativa.count()).toBe(0);
        }
      });
    }
  }

  it("cookie de sessão forjado ou expirado é tratado como anônimo", async () => {
    const aluno = await criarUsuario("ALUNO");
    const forjado = await alunoTrilha.GET(requisicao("GET", "/x", { cookie: "teclar_sessao=inventado" }), {});
    expect(forjado.status).toBe(401);
    await db.sessao.updateMany({ data: { expiraEm: new Date(Date.now() - 1000) } });
    expect((await alunoTrilha.GET(requisicao("GET", "/x", { cookie: aluno.cookie }), {})).status).toBe(401);
  });
});
