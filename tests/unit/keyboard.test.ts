import { describe, expect, it } from "vitest";
import { CARACTERES_PERMITIDOS, separarVariacoes, validarConteudo } from "@/keyboard/caracteres";
import { NOME_DEDO, passosPara, teclaDoCaractere } from "@/keyboard/abnt2";
import { ehAtalho, normalizarTecla } from "@/typing-engine/teclas";

describe("mapa ABNT2 (T008)", () => {
  it("todo caractere permitido tem tecla, linha e dedo", () => {
    for (const c of CARACTERES_PERMITIDOS) {
      const passos = passosPara(c);
      expect(passos, `caractere ${JSON.stringify(c)}`).not.toBeNull();
      for (const p of passos!) expect(NOME_DEDO[p.tecla.dedo]).toBeTruthy();
    }
  });

  it("M é do indicador direito, sem Shift", () => {
    expect(passosPara("m")).toEqual([{ tecla: expect.objectContaining({ id: "KeyM", dedo: "indicador-dir" }), shift: false }]);
  });

  it("maiúscula exige Shift", () => {
    expect(passosPara("M")![0]!.shift).toBe(true);
  });

  it("vogal acentuada exige a tecla morta antes", () => {
    const passos = passosPara("ã")!;
    expect(passos.map((p) => p.tecla.id)).toEqual(["Quote", "KeyA"]);
    expect(passosPara("à")!.map((p) => [p.tecla.id, p.shift])).toEqual([
      ["BracketLeft", true],
      ["KeyA", false],
    ]);
  });

  it("teclaDoCaractere localiza a tecla de foco", () => {
    expect(teclaDoCaractere("Ç")?.id).toBe("Semicolon");
    expect(teclaDoCaractere("€")).toBeNull();
  });
});

describe("validarConteudo (AC-010)", () => {
  it("aceita texto com acentos e pontuação", () => {
    expect(validarConteudo("Olá, você está aí? Ação: 100% (ok)!")).toMatchObject({ ok: true });
  });

  it.each([
    ["abc😀", 4, "😀"],
    ["ab\tc", 3, "\t"],
    ["linha 1\nlinha€", 14, "€"],
  ])("recusa %j indicando a posição", (texto, posicao, caractere) => {
    expect(validarConteudo(texto)).toEqual({ ok: false, motivo: "caractere", posicao, caractere });
  });

  it("recusa conteúdo vazio", () => {
    expect(validarConteudo(" \n\n  ")).toEqual({ ok: false, motivo: "vazio" });
  });

  it("recusa mais de 20 variações e variação com mais de 2000 caracteres", () => {
    expect(validarConteudo(Array(21).fill("a").join("\n\n"))).toMatchObject({ ok: false, motivo: "muitas-variacoes" });
    expect(validarConteudo("a".repeat(2001))).toMatchObject({ ok: false, motivo: "variacao-longa" });
  });
});

describe("separarVariacoes (T016)", () => {
  it("separa por linhas em branco múltiplas e apara bordas", () => {
    expect(separarVariacoes("  um\ndois  \n\n\n  \n tres \r\n\r\nquatro")).toEqual(["um dois", "tres", "quatro"]);
  });
});

describe("normalizarTecla", () => {
  it.each([
    ["a", "a"],
    ["Á", "Á"],
    [" ", " "],
    ["Backspace", "Backspace"],
    ["Dead", null],
    ["Shift", null],
    ["Enter", null],
    ["Tab", null],
    ["\t", null],
    ["Unidentified", null],
  ])("%j → %j", (key, esperado) => {
    expect(normalizarTecla(key)).toBe(esperado);
  });

  it("AltGr (Ctrl+Alt) não é atalho; Ctrl sozinho é", () => {
    expect(ehAtalho({ ctrlKey: true, altKey: true, metaKey: false, key: "q" })).toBe(false);
    expect(ehAtalho({ ctrlKey: true, altKey: false, metaKey: false, key: "r" })).toBe(true);
  });
});
