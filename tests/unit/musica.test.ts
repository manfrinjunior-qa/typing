/** Módulo puro de música (spec-musicas). Letras fictícias. */
import { describe, expect, it } from "vitest";
import { distribuirTraducao, lerVocabulario, realinhar, separarLinhas, type LinhaCadastro } from "@/lib/musica";
import { faltaParaPublicar, musicaSchema } from "@/server/validation/musica";
import {
  aplicarNaSessao,
  avaliar,
  criarSessao,
  etapaAtual,
  linhasConcluidas,
  linhasParaPraticar,
  metricasDaSessao,
  registroConcluido,
  reproduzirSessao,
  type ConfigMusica,
  type ToqueCompacto,
} from "@/typing-engine";

const cfg = (linhas: Array<[string, string?]>, extra: Partial<ConfigMusica> = {}): ConfigMusica => ({
  linhas: linhas.map(([texto, traducao]) => ({ texto, traducao: traducao ?? null })),
  digitarTraducao: false,
  semAcento: false,
  ...extra,
});
const toques = (texto: string, passo = 100): ToqueCompacto[] => [...texto].map((c, i) => [i * passo, c]);
const digitar = (c: ConfigMusica, texto: string) =>
  toques(texto).reduce((s, [t, key]) => aplicarNaSessao(s, { t, key }, c.semAcento), criarSessao(c));

describe("sessão de música", () => {
  it("AC-045: ao terminar a linha, a próxima fica ativa", () => {
    const s = digitar(cfg([["ab"], ["cd"]]), "ab");
    expect(linhasConcluidas(s)).toBe(1);
    expect(etapaAtual(s)?.texto).toBe("cd");
  });

  it("AC-046: sem acento conta como acerto só com a opção ligada", () => {
    const erros = (semAcento: boolean) => metricasDaSessao(digitar(cfg([["Ção"]], { semAcento }), "Cao")).erros;
    expect(erros(true)).toBe(0);
    expect(erros(false)).toBeGreaterThan(0);
    expect(metricasDaSessao(digitar(cfg([["á"]], { semAcento: true }), "e")).erros).toBe(1);
  });

  it("AC-047: refrão de 4 linhas que aparece 3 vezes é digitado uma vez", () => {
    const refrao = ["um", "dois", "três", "quatro"];
    const letra = ["verso a", ...refrao, "verso b", ...refrao, ...refrao.map((l) => ` ${l.toUpperCase()} `)].map((texto) => ({ texto }));
    expect(linhasParaPraticar(letra, true).map((l) => l.texto)).toEqual(["verso a", ...refrao, "verso b"]);
    expect(linhasParaPraticar(letra, false)).toHaveLength(14);
  });

  it("AC-049 e AC-050: a tradução vem depois do inglês, e a linha só conta depois das duas", () => {
    const c = cfg([["sky", "céu"], ["sun", "sol"]], { digitarTraducao: true });
    const meio = digitar(c, "sky");
    expect(etapaAtual(meio)).toEqual({ linha: 0, tipo: "traducao", texto: "céu" });
    expect(linhasConcluidas(meio)).toBe(0);
    expect(linhasConcluidas(digitar(c, "skycéu"))).toBe(1);
  });

  it("RF-025: precisões separadas e PPM com as duas etapas", () => {
    const s = digitar(cfg([["abcde", "fghij"]], { digitarTraducao: true }), "abcdefghxixj");
    const m = metricasDaSessao(s);
    expect(s.atual).toBeNull();
    expect(m).toMatchObject({ precisao: 100, precisaoTraducao: 71.4, erros: 2, toquesTotal: 12, duracaoMs: 1100 });
    expect(m.ppm).toBeCloseTo(10 / 5 / (1100 / 60000), 1);
    expect(m.errosPorTecla).toEqual({ i: { x: 1 }, j: { x: 1 } });
  });

  it("AC-051: 96% no inglês e 90% na tradução com meta de 92% não aprova", () => {
    expect(avaliar({ ppm: 50, precisao: 96, precisaoTraducao: 90 }, 20, 92)).toEqual({ aprovada: false, estrelas: 0 });
    expect(avaliar({ ppm: 50, precisao: 96, precisaoTraducao: 92 }, 20, 92).aprovada).toBe(true);
    expect(avaliar({ ppm: 50, precisao: 96, precisaoTraducao: null }, 20, 92).aprovada).toBe(true);
  });

  it("AC-043: continuar volta ao começo da linha atual sem perder as anteriores", () => {
    const c = cfg([["ab", "cd"], ["ef", "gh"]], { digitarTraducao: true });
    const registro = toques("abcdefg");
    const guardado = registroConcluido(digitar(c, "abcdefg"), registro);
    expect(guardado.map(([, k]) => k).join("")).toBe("abcd");
    const r = reproduzirSessao(c, guardado, true);
    expect(r.ok && linhasConcluidas(r.sessao)).toBe(1);
    // os toques errados das linhas prontas são guardados; os da linha em curso, não
    const comErros = toques("axbcdexx");
    expect(registroConcluido(digitar(c, "axbcdexx"), comErros).map(([, k]) => k).join("")).toBe("axbcd");
    expect(reproduzirSessao(c, comErros.slice(0, 5), true).ok).toBe(true);
    // uma linha pela metade não é um ponto de parada válido
    expect(reproduzirSessao(c, registro, true).ok).toBe(false);
  });

  it("ADR-04: recusa registro incompleto, sobrando, sem efeito ou rápido demais", () => {
    const c = cfg([["abc"], ["def"]]);
    expect(reproduzirSessao(c, toques("abcdef")).ok).toBe(true);
    expect(reproduzirSessao(c, toques("abcde")).ok).toBe(false);
    expect(reproduzirSessao(c, toques("abcdefg")).ok).toBe(false);
    expect(reproduzirSessao(c, [[0, "Backspace"], ...toques("abcde").map(([t, k]): ToqueCompacto => [t + 60000, k])]).ok).toBe(false);
    expect(reproduzirSessao(c, toques("abcdef", 2)).ok).toBe(false);
  });
});

describe("cadastro", () => {
  const linha = (texto: string, traducao = "", vocabulario: LinhaCadastro["vocabulario"] = []): LinhaCadastro => ({ texto, traducao, vocabulario });
  const base = {
    titulo: "Lua de Papel",
    artista: "Banda Inventada",
    genero: "Pop",
    dificuldade: "FACIL",
    idioma: "PT",
    metaPpm: 20,
    metaPrecisao: 90,
    noMenu: true,
    nivelId: null,
    ordem: 1,
  };

  it("AC-033: linha longa demais indica o número dela", () => {
    const r = musicaSchema.safeParse({ ...base, linhas: [linha("ok"), linha(""), linha("a".repeat(130))] });
    expect(r.error?.issues[0]).toMatchObject({ path: ["linhas"], message: "A linha 2 tem 130 caracteres; o máximo é 120." });
  });

  it("AC-039: 14 linhas e 13 traduções não publicam e a linha é indicada", () => {
    const linhas = Array.from({ length: 14 }, (_, i) => linha(`line ${i}`, i < 13 ? `linha ${i}` : ""));
    const m = musicaSchema.parse({ ...base, idioma: "EN", linhas, direitos: true });
    expect(faltaParaPublicar(m)).toEqual({ traducao: "Falta a tradução da linha 14." });
    expect(faltaParaPublicar({ ...m, modos: ["INGLES"] })).toEqual({});
    const colada = distribuirTraducao(linhas, linhas.slice(0, 13).map((l) => l.traducao).join("\n"));
    expect(colada).toEqual({ erro: expect.stringContaining("linha 14") });
  });

  it("RF-026: até 5 pares por linha, com as duas partes", () => {
    const com = (vocabulario: LinhaCadastro["vocabulario"]) => musicaSchema.safeParse({ ...base, idioma: "EN", linhas: [linha("sky", "céu", vocabulario)] }).success;
    expect(com(lerVocabulario("sky = céu; paper moon = lua de papel"))).toBe(true);
    expect(com(lerVocabulario("sky"))).toBe(false);
    expect(com(Array.from({ length: 6 }, () => ({ termo: "a", significado: "b" })))).toBe(false);
  });

  it("texto colado com aspas curvas e linhas vazias vira texto digitável", () => {
    expect(separarLinhas("“Don’t go…”\r\n\r\n  me   espera – já \n")).toEqual(['"Don\'t go..."', "me espera - já"]);
  });

  it("inserir ou corrigir uma linha não embaralha as traduções", () => {
    const antigas = [linha("a", "A"), linha("b", "B"), linha("c", "C")];
    const de = (textos: string[]) => realinhar(antigas, textos).map((l) => l.traducao);
    expect(de(["a", "nova", "b", "c"])).toEqual(["A", "", "B", "C"]);
    expect(de(["a", "c"])).toEqual(["A", "C"]);
    expect(de(["a", "b corrigida", "c"])).toEqual(["A", "B", "C"]);
  });
});
