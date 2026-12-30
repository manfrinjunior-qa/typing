import { describe, expect, it } from "vitest";
import { interpretar, medias, somar, VAZIO } from "@/lib/progressoLocal";

const r = { ppm: 30, precisao: 95, duracaoMs: 60_000, aprovada: true, estrelas: 2 };
const dia1 = new Date("2026-12-30T15:00:00Z");

describe("progresso sem conta", () => {
  it("soma o tempo e mantém o melhor resultado da lição", () => {
    let p = somar(VAZIO, "a", r, dia1);
    p = somar(p, "a", { ...r, ppm: 10, precisao: 80, aprovada: false, estrelas: 0 }, dia1);
    expect(p.licoes.a).toEqual({ aprovada: true, estrelas: 2, ppm: 30, precisao: 95 });
    expect(p).toMatchObject({ tempoTotalMs: 120_000, tempoDiaMs: 120_000 });
    expect(medias(p)).toEqual({ ppm: 20, precisao: 88 });
  });
  it("a meta diária recomeça à meia-noite de São Paulo", () => {
    const p = somar(VAZIO, "a", r, new Date("2026-12-31T02:59:00Z"));
    expect(somar(p, "a", r, new Date("2026-12-31T03:01:00Z"))).toMatchObject({ tempoDiaMs: 60_000, tempoTotalMs: 120_000 });
  });
  it("a média usa só as 20 últimas", () => {
    let p = somar(VAZIO, "a", { ...r, ppm: 1000 }, dia1);
    for (let i = 0; i < 20; i++) p = somar(p, "a", r, dia1);
    expect(medias(p)?.ppm).toBe(30);
  });
  it("dados ausentes ou corrompidos viram progresso vazio", () => {
    for (const x of [null, "{", "[]", "1", '{"licoes":null}']) expect(interpretar(x)).toBe(VAZIO);
  });
});
