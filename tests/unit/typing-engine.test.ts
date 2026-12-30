import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  aplicar,
  criar,
  encerrarPorTempo,
  estrelas,
  metricas,
  plausivel,
  reproduzir,
  teclasComMaisErros,
  type Config,
  type Estado,
  type Toque,
} from "@/typing-engine";

function digitar(config: Config, teclas: string[], passoMs = 100): { estado: Estado; registro: Toque[] } {
  let estado = criar(config);
  const registro: Toque[] = [];
  teclas.forEach((key, i) => {
    const toque = { t: i * passoMs, key };
    registro.push(toque);
    estado = aplicar(estado, toque, config);
  });
  return { estado, registro };
}

const cfg = (texto: string, extra: Partial<Config> = {}): Config => ({ texto, permiteBackspace: false, ...extra });

describe("motor de digitação", () => {
  it("AC-013: antes do primeiro toque o tempo é zero", () => {
    const estado = criar(cfg("abc"));
    expect(metricas(estado, 5000).duracaoMs).toBe(0);
  });

  it("AC-014: tecla errada conta erro e trava o cursor até a letra certa", () => {
    const config = cfg("am");
    const { estado } = digitar(config, ["a", "n", "b", "n"]);
    expect(estado.marcas).toEqual(["ok", "erro"]);
    expect(estado.pos).toBe(1);
    expect(estado.fim).toBeNull();
    expect(estado.erros).toBe(3);
    expect(estado.errosPorTecla).toEqual({ m: { n: 2, b: 1 } });
    // o tempo parado no erro entra na conta
    const certo = aplicar(estado, { t: 5000, key: "m" }, config);
    expect(certo.marcas).toEqual(["ok", "ok"]);
    expect(metricas(certo)).toMatchObject({ duracaoMs: 5000, precisao: 40, erros: 3, caracteresCorretos: 2 });
  });

  it("errar logo a primeira letra já liga o tempo", () => {
    const { estado } = digitar(cfg("ab"), ["x"]);
    expect(metricas(estado, 3000).duracaoMs).toBe(3000);
  });

  it("AC-015: Backspace desligado não muda nada", () => {
    const config = cfg("abc");
    const { estado } = digitar(config, ["a", "x"]);
    const depois = aplicar(estado, { t: 500, key: "Backspace" }, config);
    expect(depois).toBe(estado);
  });

  it("Backspace ligado num erro limpa a marca, não volta o cursor e não desconta o erro", () => {
    const config = cfg("abc", { permiteBackspace: true });
    const { estado } = digitar(config, ["a", "x", "Backspace", "b", "c"]);
    expect(estado.erros).toBe(1);
    expect(estado.marcas).toEqual(["ok", "ok", "ok"]);
    expect(estado.toquesTotal).toBe(4);
    expect(metricas(estado).caracteresCorretos).toBe(3);
    expect(estado.fim).not.toBeNull();
  });

  it("Backspace sobre um acerto desconta o caractere correto do PPM", () => {
    const config = cfg("abc", { permiteBackspace: true });
    const { estado } = digitar(config, ["a", "Backspace"]);
    expect(metricas(estado).caracteresCorretos).toBe(0);
    expect(estado.toquesCorretos).toBe(1);
  });

  it("AC-017: 250 caracteres corretos em 60 s = 50 PPM", () => {
    const texto = "a".repeat(250);
    const config = cfg(texto);
    let estado = criar(config);
    for (let i = 0; i < 250; i++) {
      estado = aplicar(estado, { t: Math.round((i * 60000) / 249), key: "a" }, config);
    }
    const m = metricas(estado);
    expect(m.duracaoMs).toBe(60000);
    expect(m.ppm).toBe(50);
  });

  it("AC-018: 200 toques com 10 errados = 95% de precisão", () => {
    const texto = "a".repeat(190);
    const teclas = Array.from({ length: 200 }, (_, i) => (i < 10 ? "b" : "a"));
    const { estado } = digitar(cfg(texto), teclas);
    expect(metricas(estado).precisao).toBe(95);
  });

  it("ignora teclas mortas, modificadores e teclas de controle (T021)", () => {
    const config = cfg("á b");
    const { estado } = digitar(config, ["Shift", "Dead", "á", "Tab", "ArrowLeft", " ", "Control", "b"]);
    expect(estado.toquesTotal).toBe(3);
    expect(estado.erros).toBe(0);
    expect(estado.fim).not.toBeNull();
  });

  it("normaliza o caractere composto em NFD para NFC", () => {
    const { estado } = digitar(cfg("é"), ["é"]);
    expect(estado.marcas).toEqual(["ok"]);
  });

  it("termina ao digitar o texto inteiro", () => {
    const { estado } = digitar(cfg("ab"), ["a", "b"], 250);
    expect(estado.fim).toBe(250);
    expect(estado.encerradoPor).toBe("texto");
    const depois = aplicar(estado, { t: 900, key: "c" }, cfg("ab"));
    expect(depois).toBe(estado);
  });

  it("modo cíclico repete o texto e acumula acertos até o tempo acabar", () => {
    const config = cfg("ab", { ciclico: true, tempoLimiteMs: 30000 });
    const { estado } = digitar(config, ["a", "b", "a", "b", "a"]);
    expect(estado.ciclo).toBe(2);
    expect(estado.fim).toBeNull();
    const fim = encerrarPorTempo(estado, config);
    expect(fim.fim).toBe(30000);
    expect(metricas(fim).caracteresCorretos).toBe(5);
    expect(metricas(fim).duracaoMs).toBe(30000);
  });

  it("toque no tempo limite encerra a tentativa e não é contado", () => {
    const config = cfg("abc", { tempoLimiteMs: 1000 });
    const { estado } = digitar(config, ["a", "b"], 1000);
    expect(estado.toquesTotal).toBe(1);
    expect(estado.encerradoPor).toBe("tempo");
  });
});

describe("estrelas (P-02)", () => {
  it("AC-026: meta 35/95 e resultado 41/97 = 2 estrelas", () => {
    expect(estrelas(41, 97, 35, 95)).toBe(2);
  });
  it.each([
    [34.99, 99, 0],
    [35, 94.9, 0],
    [35, 95, 1],
    [40.25, 95, 2],
    [45.5, 97, 3],
    [45.5, 96.9, 2],
  ])("ppm %d / precisão %d → %d estrelas", (ppm, prec, esperado) => {
    expect(estrelas(ppm, prec, 35, 95)).toBe(esperado);
  });
});

describe("plausibilidade e reprodução (RF-012)", () => {
  it("AC-020: intervalo médio menor que 20 ms é implausível", () => {
    const registro = Array.from({ length: 50 }, (_, i) => ({ t: i * 10, key: "a" }));
    expect(plausivel(registro).ok).toBe(false);
  });

  it("exige t = 0 no primeiro toque e instantes em ordem", () => {
    expect(plausivel([{ t: 5, key: "a" }]).ok).toBe(false);
    expect(plausivel([{ t: 0, key: "a" }, { t: 300, key: "b" }, { t: 200, key: "c" }]).ok).toBe(false);
  });

  it("reproduzir dá o mesmo resultado que aplicar toque a toque", () => {
    const config = cfg("a vaca zangada", { permiteBackspace: true });
    const teclas = [..."a vacx", "Backspace", ..."a zangadqa"];
    const { estado, registro } = digitar(config, teclas, 120);
    const r = reproduzir(config, registro);
    expect(r.ok).toBe(true);
    if (r.ok) expect(metricas(r.estado)).toEqual(metricas(estado));
  });

  it("recusa registro incompleto sem tempo limite", () => {
    const r = reproduzir(cfg("abc"), [{ t: 0, key: "a" }]);
    expect(r).toEqual({ ok: false, motivo: expect.stringContaining("incompleto") });
  });

  it("recusa toques depois do fim do texto", () => {
    const r = reproduzir(cfg("ab"), [
      { t: 0, key: "a" },
      { t: 100, key: "b" },
      { t: 200, key: "c" },
    ]);
    expect(r.ok).toBe(false);
  });

  it("com tempo limite, registro incompleto encerra no limite", () => {
    const config = cfg("abcdef", { tempoLimiteMs: 30000 });
    const r = reproduzir(config, [
      { t: 0, key: "a" },
      { t: 200, key: "b" },
    ]);
    expect(r.ok).toBe(true);
    if (r.ok) expect(metricas(r.estado).duracaoMs).toBe(30000);
  });

  it("recusa toques muito depois do tempo limite", () => {
    const config = cfg("ab", { tempoLimiteMs: 30000, ciclico: true });
    const r = reproduzir(config, [
      { t: 0, key: "a" },
      { t: 40000, key: "b" },
    ]);
    expect(r.ok).toBe(false);
  });
});

describe("teclas sem efeito não burlam a plausibilidade (P-06)", () => {
  const texto = "fff jjj fjf";
  const rapido = (inicio: number) => [...texto].map((key, i) => ({ t: inicio + i, key }));

  it("recusa Backspace inicial seguido de espera e digitação instantânea", () => {
    expect(reproduzir(cfg(texto), [{ t: 0, key: "Backspace" }, ...rapido(60000)]).ok).toBe(false);
  });
  it("recusa início adiado perto do tempo limite", () => {
    const config = cfg("ab", { tempoLimiteMs: 30000, ciclico: true });
    expect(reproduzir(config, [{ t: 0, key: "Backspace" }, { t: 29999, key: "a" }]).ok).toBe(false);
  });
  it("recusa teclas sem efeito intercaladas para inflar a contagem de tempo", () => {
    const registro = [{ t: 0, key: "f" }, ...rapido(1).slice(1), { t: 60000, key: "Shift" }];
    expect(reproduzir(cfg(texto), registro).ok).toBe(false);
  });
  it("aceita Backspace sem efeito no meio de uma digitação normal", () => {
    const registro = [...texto].map((key, i) => ({ t: i * 100, key }));
    registro.splice(3, 0, { t: 250, key: "Backspace" });
    expect(reproduzir(cfg(texto), registro).ok).toBe(true);
  });
});

describe("teclasComMaisErros", () => {
  it("ordena por erros e indica a troca mais frequente", () => {
    expect(teclasComMaisErros({ c: { v: 2 }, m: { n: 1 }, a: { s: 1, d: 3 } })).toEqual([
      { tecla: "a", erros: 4, trocouPor: "d" },
      { tecla: "c", erros: 2, trocouPor: "v" },
      { tecla: "m", erros: 1, trocouPor: "n" },
    ]);
  });
});

describe("propriedades do motor", () => {
  const tecla = fc.constantFrom("a", "b", "c", " ", "Backspace", "Dead", "Shift", "á");
  it("0 ≤ precisão ≤ 100, toquesCorretos ≤ toquesTotal e reproduzir == aplicar", () => {
    fc.assert(
      fc.property(
        fc.string({ unit: fc.constantFrom("a", "b", "c", " ", "á"), minLength: 1, maxLength: 40 }),
        fc.array(tecla, { minLength: 1, maxLength: 80 }),
        fc.boolean(),
        (texto, teclas, permiteBackspace) => {
          const config: Config = { texto, permiteBackspace };
          const { estado, registro } = digitar(config, teclas, 50);
          const m = metricas(estado);
          expect(m.precisao).toBeGreaterThanOrEqual(0);
          expect(m.precisao).toBeLessThanOrEqual(100);
          expect(estado.toquesCorretos).toBeLessThanOrEqual(estado.toquesTotal);
          expect(m.caracteresCorretos).toBeLessThanOrEqual(estado.toquesCorretos);
          expect(estado.pos).toBeGreaterThanOrEqual(0);
          expect(estado.pos).toBeLessThanOrEqual(estado.caracteres.length);
          if (estado.fim !== null) {
            const r = reproduzir(config, registro);
            // registros com toques após o fim são recusados de propósito
            if (r.ok) expect(metricas(r.estado)).toEqual(m);
          }
        },
      ),
    );
  });
});
