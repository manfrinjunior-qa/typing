import { describe, expect, it } from "vitest";
import { enviarComReenvio, enviarItem, esperaParaTentativa, type ItemFila } from "@/lib/filaTentativas";
import { teclasDestacadas } from "@/components/TecladoVirtual";

const item: ItemFila = { id: "a", licaoId: "b", variacao: 0, versao: 1, registro: [[0, "a"]], criadoEm: Date.now() };
const resposta = (status: number, corpo: unknown = {}) => new Response(JSON.stringify(corpo), { status });

describe("fila de tentativas (T035)", () => {
  it("espera cresce 1 s, 2 s, 4 s… até 60 s", () => {
    expect([0, 1, 2, 3, 5, 6, 10].map(esperaParaTentativa)).toEqual([1000, 2000, 4000, 8000, 32000, 60000, 60000]);
  });

  it("classifica respostas: rede/5xx/429 temporárias; 4xx definitivas", async () => {
    const falhaRede = (async () => {
      throw new TypeError("offline");
    }) as unknown as typeof fetch;
    expect(await enviarItem(item, falhaRede)).toEqual({ ok: false, definitivo: false });
    for (const s of [500, 503, 429]) {
      expect(await enviarItem(item, (async () => resposta(s)) as unknown as typeof fetch)).toEqual({ ok: false, definitivo: false });
    }
    expect(await enviarItem(item, (async () => resposta(422, { erro: { mensagem: "implausível" } })) as unknown as typeof fetch)).toEqual({
      ok: false,
      definitivo: true,
      status: 422,
      mensagem: "implausível",
    });
    expect(await enviarItem(item, (async () => resposta(201, { tentativa: {} })) as unknown as typeof fetch)).toMatchObject({ ok: true });
  });

  it("insiste até conseguir, com espera crescente", async () => {
    const respostas = [() => Promise.reject(new TypeError("offline")), () => Promise.resolve(resposta(503)), () => Promise.resolve(resposta(201))];
    let n = 0;
    const esperas: number[] = [];
    const r = await enviarComReenvio(item, {
      fetcher: (() => respostas[n++]!()) as unknown as typeof fetch,
      dormir: async (ms) => {
        esperas.push(ms);
      },
    });
    expect(r.ok).toBe(true);
    expect(esperas).toEqual([1000, 2000]);
  });
});

describe("teclado virtual (T034)", () => {
  it("destaca M sem Shift", () => {
    expect([...teclasDestacadas("m")]).toEqual(["KeyM"]);
  });
  it("maiúscula destaca a tecla e o Shift da mão oposta", () => {
    expect([...teclasDestacadas("M")].sort()).toEqual(["KeyM", "ShiftLeft"]);
    expect([...teclasDestacadas("A")].sort()).toEqual(["KeyA", "ShiftRight"]);
  });
  it("acento destaca primeiro a tecla morta", () => {
    expect([...teclasDestacadas("ã")]).toEqual(["Quote"]);
  });
  it("nada a destacar no fim do texto", () => {
    expect(teclasDestacadas(null).size).toBe(0);
  });
});
