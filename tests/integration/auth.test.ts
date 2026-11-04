import { describe, expect, it } from "vitest";
import { db } from "@/server/db";
import { caixaDeSaida } from "@/server/email";
import { resetEnvCache } from "@/lib/env";
import { POST as cadastro } from "../../app/api/auth/cadastro/route";
import { POST as entrar } from "../../app/api/auth/entrar/route";
import { POST as sair } from "../../app/api/auth/sair/route";
import { POST as recuperar } from "../../app/api/auth/recuperar/route";
import { POST as redefinir } from "../../app/api/auth/redefinir/route";
import { GET as trilha } from "../../app/api/aluno/trilha/route";
import { criarLicao, criarNivel, json, requisicao } from "./helpers";

const cookieDe = (r: Response) => r.headers.get("set-cookie")?.split(";")[0] ?? "";

async function cadastrar(email = "ana@exemplo.com", senha = "senha-forte-1") {
  return cadastro(requisicao("POST", "/api/auth/cadastro", { body: { nome: "Ana", email, senha } }), {});
}

describe("cadastro (RF-001)", () => {
  it("AC-001: cria ALUNO, abre sessão e o Nível 1 fica disponível", async () => {
    const nivel = await criarNivel(1);
    await criarLicao(nivel.id, 1);
    const r = await cadastrar("  Ana@Exemplo.COM ");
    expect(r.status).toBe(201);
    const corpo = await json(r);
    expect(corpo).toMatchObject({ usuario: { papel: "ALUNO" }, destino: "/painel" });

    const setCookie = r.headers.get("set-cookie")!;
    expect(setCookie).toMatch(/HttpOnly/);
    expect(setCookie).toMatch(/SameSite=Lax/);

    const u = await db.usuario.findUniqueOrThrow({ where: { email: "ana@exemplo.com" } });
    expect(u.senhaHash).toMatch(/^\$argon2id\$/);

    const t = await json(await trilha(requisicao("GET", "/api/aluno/trilha", { cookie: cookieDe(r) }), {}));
    expect(t.niveis[0].estado).toBe("disponivel");
    expect(t.niveis[0].licoes[0].estado).toBe("disponivel");
  });

  it("AC-002: e-mail repetido recebe mensagem genérica e nenhuma conta nova", async () => {
    await cadastrar();
    const r = await cadastrar("ANA@exemplo.com");
    expect(r.status).toBe(400);
    expect((await json(r)).erro.mensagem).toMatch(/Não foi possível concluir o cadastro/);
    expect(await db.usuario.count()).toBe(1);
  });

  it("valida campos individualmente", async () => {
    const r = await cadastro(
      requisicao("POST", "/api/auth/cadastro", { body: { nome: "A", email: "x", senha: "123" } }),
      {},
    );
    expect(r.status).toBe(400);
    expect(Object.keys((await json(r)).erro.campos).sort()).toEqual(["email", "nome", "senha"]);
  });

  it("D-03: com cadastro fechado responde 403", async () => {
    process.env.CADASTRO_ABERTO = "false";
    resetEnvCache();
    try {
      expect((await cadastrar()).status).toBe(403);
    } finally {
      process.env.CADASTRO_ABERTO = "true";
      resetEnvCache();
    }
  });
});

describe("login e logout (RF-002)", () => {
  it("login correto devolve o destino do papel; erro usa mensagem única", async () => {
    await cadastrar();
    const ok = await entrar(requisicao("POST", "/api/auth/entrar", { body: { email: "ana@exemplo.com", senha: "senha-forte-1" } }), {});
    expect(ok.status).toBe(200);
    expect((await json(ok)).destino).toBe("/painel");

    for (const body of [
      { email: "ana@exemplo.com", senha: "errada!!" },
      { email: "ninguem@exemplo.com", senha: "qualquer1" },
    ]) {
      const r = await entrar(requisicao("POST", "/api/auth/entrar", { body }), {});
      expect(r.status).toBe(401);
      expect((await json(r)).erro.mensagem).toBe("E-mail ou senha incorretos.");
    }
  });

  it("AC-003: a 11ª tentativa errada em 15 minutos recebe 429", async () => {
    await cadastrar();
    const tentar = () =>
      entrar(
        requisicao("POST", "/api/auth/entrar", {
          body: { email: "ana@exemplo.com", senha: "errada!!" },
          headers: { "x-forwarded-for": "10.0.0.1" },
        }),
        {},
      );
    for (let i = 0; i < 10; i++) expect((await tentar()).status).toBe(401);
    const r = await tentar();
    expect(r.status).toBe(429);
    expect(Number(r.headers.get("retry-after"))).toBeGreaterThan(0);
  });

  it("logout revoga a sessão no servidor", async () => {
    const c = cookieDe(await cadastrar());
    expect((await sair(requisicao("POST", "/api/auth/sair", { cookie: c }), {})).status).toBe(204);
    expect((await trilha(requisicao("GET", "/api/aluno/trilha", { cookie: c }), {})).status).toBe(401);
  });
});

describe("recuperação de senha (RF-002, T012)", () => {
  const tokenDoEmail = () => /token=([^\s]+)/.exec(caixaDeSaida.at(-1)!.texto)![1]!;

  it("responde 202 para qualquer e-mail e só envia para contas existentes", async () => {
    await cadastrar();
    const r1 = await recuperar(requisicao("POST", "/api/auth/recuperar", { body: { email: "nao@existe.com" } }), {});
    const r2 = await recuperar(requisicao("POST", "/api/auth/recuperar", { body: { email: "ana@exemplo.com" } }), {});
    expect([r1.status, r2.status]).toEqual([202, 202]);
    expect(caixaDeSaida).toHaveLength(1);
    expect(caixaDeSaida[0]!.para).toBe("ana@exemplo.com");
  });

  it("token é de uso único, guardado como hash, e a troca revoga as sessões", async () => {
    const sessaoAntiga = cookieDe(await cadastrar());
    await recuperar(requisicao("POST", "/api/auth/recuperar", { body: { email: "ana@exemplo.com" } }), {});
    const token = decodeURIComponent(tokenDoEmail());

    const salvo = await db.tokenRecuperacao.findFirstOrThrow();
    expect(salvo.tokenHash).not.toContain(token);

    const r = await redefinir(requisicao("POST", "/api/auth/redefinir", { body: { token, senha: "nova-senha-123" } }), {});
    expect(r.status).toBe(204);
    expect((await trilha(requisicao("GET", "/api/aluno/trilha", { cookie: sessaoAntiga }), {})).status).toBe(401);

    const reuso = await redefinir(requisicao("POST", "/api/auth/redefinir", { body: { token, senha: "outra-senha-123" } }), {});
    expect(reuso.status).toBe(400);

    const login = await entrar(requisicao("POST", "/api/auth/entrar", { body: { email: "ana@exemplo.com", senha: "nova-senha-123" } }), {});
    expect(login.status).toBe(200);
  });

  it("token expirado é recusado", async () => {
    await cadastrar();
    await recuperar(requisicao("POST", "/api/auth/recuperar", { body: { email: "ana@exemplo.com" } }), {});
    const token = decodeURIComponent(tokenDoEmail());
    await db.tokenRecuperacao.updateMany({ data: { expiraEm: new Date(Date.now() - 1000) } });
    const r = await redefinir(requisicao("POST", "/api/auth/redefinir", { body: { token, senha: "nova-senha-123" } }), {});
    expect(r.status).toBe(400);
  });
});

describe("proteções HTTP", () => {
  it("mutação com Origin de outro site recebe 403 (CSRF)", async () => {
    const r = await cadastro(
      requisicao("POST", "/api/auth/cadastro", {
        body: { nome: "Ana", email: "a@b.com", senha: "senha-forte-1" },
        headers: { origin: "https://site-malicioso.example" },
      }),
      {},
    );
    expect(r.status).toBe(403);
    expect(await db.usuario.count()).toBe(0);
  });

  it("erro inesperado não expõe stack trace e traz x-request-id", async () => {
    const r = await entrar(
      new Request("http://localhost:3000/api/auth/entrar", { method: "POST", body: "{não é json" }),
      {},
    );
    expect(r.status).toBe(400);
    expect(r.headers.get("x-request-id")).toBeTruthy();
    expect(JSON.stringify(await json(r))).not.toMatch(/at .*\.ts/);
  });
});
