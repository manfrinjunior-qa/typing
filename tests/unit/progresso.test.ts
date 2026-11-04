import { describe, expect, it } from "vitest";
import { calcularTrilha, licaoSeguinte, type DesempenhoLicao, type NivelTrilhaEntrada } from "@/server/services/progresso";
import { sequenciaDeDias } from "@/lib/datas";

function licao(id: string, ordem: number, exigeAnterior = true) {
  return {
    id,
    titulo: id,
    tipo: "PALAVRAS" as const,
    ordem,
    metaPpm: 10,
    metaPrecisao: 90,
    tempoLimiteS: null,
    exigeAnterior,
    teclasFoco: [],
    conteudo: "abc",
  };
}

const nivel = (id: string, ordem: number, licoes: ReturnType<typeof licao>[]): NivelTrilhaEntrada => ({
  id,
  nome: id,
  descricao: null,
  ordem,
  licoes,
});

const aprovada: DesempenhoLicao = { aprovada: true, melhorPpm: 40, melhorPrecisao: 98 };
const tentada: DesempenhoLicao = { aprovada: false, melhorPpm: 5, melhorPrecisao: 50 };

const estados = (t: ReturnType<typeof calcularTrilha>) => t.niveis.map((n) => [n.estado, n.licoes.map((l) => l.estado).join(",")]);

describe("regras de desbloqueio (RF-009, T018)", () => {
  const base = [
    nivel("N1", 1, [licao("a", 1), licao("b", 2)]),
    nivel("N2", 2, [licao("c", 1), licao("d", 2), licao("e", 3), licao("f", 4), licao("g", 5)]),
    nivel("N3", 3, [licao("h", 1)]),
  ];

  it("aluno novo: só a primeira lição do primeiro nível está disponível", () => {
    expect(estados(calcularTrilha(base, new Map()))).toEqual([
      ["disponivel", "disponivel,bloqueada"],
      ["bloqueado", "bloqueada,bloqueada,bloqueada,bloqueada,bloqueada"],
      ["bloqueado", "bloqueada"],
    ]);
  });

  it("AC-023: lição 3 aprovada → 4 disponível e 5 bloqueada", () => {
    const d = new Map([["a", aprovada], ["b", aprovada], ["c", aprovada], ["d", aprovada], ["e", aprovada]]);
    const t = calcularTrilha(base, d);
    expect(t.niveis[1]!.licoes.map((l) => l.estado)).toEqual(["aprovada", "aprovada", "aprovada", "disponivel", "bloqueada"]);
    expect(t.niveis[1]!.percentual).toBe(60);
    expect(t.proximaLicao?.id).toBe("f");
  });

  it("'Exigir lição anterior' desligado libera a lição dentro de nível disponível", () => {
    const niveis = [nivel("N1", 1, [licao("a", 1), licao("b", 2), licao("c", 3, false)])];
    expect(estados(calcularTrilha(niveis, new Map()))).toEqual([["disponivel", "disponivel,bloqueada,disponivel"]]);
  });

  it("AC-024: nível concluído libera o próximo", () => {
    const t = calcularTrilha(base, new Map([["a", aprovada], ["b", aprovada]]));
    expect(t.niveis.map((n) => n.estado)).toEqual(["concluido", "disponivel", "bloqueado"]);
    expect(t.nivelAtual?.id).toBe("N2");
  });

  it("P-09: lição nova num nível já concluído não bloqueia de novo o aluno", () => {
    const comNova = [
      nivel("N1", 1, [licao("a", 1), licao("b", 2), licao("nova", 3)]),
      nivel("N2", 2, [licao("c", 1)]),
    ];
    // o aluno já tinha avançado (fez tentativa no N2) antes de "nova" ser publicada
    const t = calcularTrilha(comNova, new Map([["a", aprovada], ["b", aprovada], ["c", tentada]]));
    expect(t.niveis.map((n) => n.estado)).toEqual(["disponivel", "disponivel"]);
    expect(t.niveis[0]!.licoes[2]!.estado).toBe("disponivel");
    expect(t.niveis[1]!.licoes[0]!.estado).toBe("disponivel");
  });

  it("lição nova inserida antes de uma já tentada não a bloqueia", () => {
    const niveis = [nivel("N1", 1, [licao("a", 1), licao("nova", 2), licao("b", 3)])];
    const t = calcularTrilha(niveis, new Map([["a", aprovada], ["b", tentada]]));
    expect(t.niveis[0]!.licoes.map((l) => l.estado)).toEqual(["aprovada", "disponivel", "disponivel"]);
  });

  it("níveis sem lição publicada não aparecem e não travam a trilha", () => {
    const niveis = [nivel("N1", 1, [licao("a", 1)]), nivel("vazio", 2, []), nivel("N3", 3, [licao("b", 1)])];
    const t = calcularTrilha(niveis, new Map([["a", aprovada]]));
    expect(t.niveis.map((n) => [n.id, n.numero, n.estado])).toEqual([
      ["N1", 1, "concluido"],
      ["N3", 2, "disponivel"],
    ]);
  });

  it("licaoSeguinte pula as bloqueadas e cruza níveis", () => {
    const t = calcularTrilha(base, new Map([["a", aprovada], ["b", aprovada]]));
    expect(licaoSeguinte(t, "b")?.id).toBe("c");
  });

  it("guarda o melhor desempenho e uma prévia curta do texto", () => {
    const niveis = [nivel("N1", 1, [{ ...licao("a", 1), conteudo: "a vaca zangada comeu o capim verde na beira do vale\n\noutra" }])];
    const t = calcularTrilha(niveis, new Map([["a", aprovada]]));
    expect(t.niveis[0]!.licoes[0]).toMatchObject({ melhor: { ppm: 40, precisao: 98 }, previa: "a vaca zangada comeu o capim verde na be…" });
  });
});

describe("sequência de dias no fuso de São Paulo (AC-028)", () => {
  const agora = new Date("2026-11-03T15:00:00Z"); // 12h em SP

  it("conta dias consecutivos terminando hoje ou ontem", () => {
    expect(sequenciaDeDias([new Date("2026-11-03T13:00:00Z"), new Date("2026-11-02T13:00:00Z")], agora)).toBe(2);
    expect(sequenciaDeDias([new Date("2026-11-02T13:00:00Z"), new Date("2026-11-01T13:00:00Z")], agora)).toBe(2);
    expect(sequenciaDeDias([new Date("2026-11-01T13:00:00Z")], agora)).toBe(0);
    expect(sequenciaDeDias([], agora)).toBe(0);
  });

  it("vira o dia à meia-noite de SP, não à meia-noite UTC", () => {
    // 02:00 UTC do dia 3 = 23:00 do dia 2 em SP
    expect(sequenciaDeDias([new Date("2026-11-03T02:00:00Z")], agora)).toBe(1);
    expect(sequenciaDeDias([new Date("2026-11-03T02:00:00Z"), new Date("2026-11-02T13:00:00Z")], agora)).toBe(1);
  });
});
