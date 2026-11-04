/**
 * T065 / RNF-04: custo de cada toque com um texto de 2.000 caracteres.
 * Mede pela Event Timing API (eventos reais de teclado): processamento dos
 * handlers e tempo até o próximo quadro pintado. Meta: ~16 ms (um quadro).
 */
import { expect, test } from "@playwright/test";

test("cada toque é processado dentro de um quadro com texto de 2.000 caracteres", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(process.env.SEED_DONO_EMAIL ?? "dono@teclar.local");
  await page.getByLabel("Senha").fill(process.env.SEED_DONO_SENHA ?? "troque-esta-senha");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/admin$/);

  const niveis = await (await page.request.get("/api/admin/niveis")).json();
  const conteudo = Array.from({ length: 400 }, (_, i) => ["casa", "bola", "dado", "fita"][i % 4]).join(" ").slice(0, 1999) + "x";
  const r = await page.request.post("/api/admin/licoes", {
    headers: { origin: "http://localhost:3000" },
    data: {
      licao: { titulo: "Desempenho E2E", nivelId: niveis.niveis[0].id, ordem: 900, tipo: "TEXTO_LIVRE", conteudo, metaPpm: 0, metaPrecisao: 0 },
    },
  });
  expect(r.status()).toBe(201);
  const { licao } = await r.json();

  try {
    await page.goto(`/licao/${licao.id}`);
    await expect(page.locator(".texto-licao__c")).toHaveCount(2000);
    await page.evaluate(() => {
      (window as unknown as { __eventos: PerformanceEventTiming[] }).__eventos = [];
      new PerformanceObserver((lista) => {
        for (const e of lista.getEntries() as PerformanceEventTiming[]) {
          if (e.name === "keydown") (window as unknown as { __eventos: PerformanceEventTiming[] }).__eventos.push(e);
        }
      }).observe({ type: "event", durationThreshold: 16, buffered: true } as PerformanceObserverInit);
    });

    await page.keyboard.type(conteudo.slice(0, 300), { delay: 30 });
    await page.waitForTimeout(500);

    const medidas = await page.evaluate(() =>
      (window as unknown as { __eventos: PerformanceEventTiming[] }).__eventos.map((e) => ({
        processamento: e.processingEnd - e.processingStart,
        total: e.duration,
      })),
    );
    // processamento = handlers + render do React; duração = do toque até o quadro pintado
    // (alinhada ao vsync, então ~16–24 ms é o normal de um quadro a 60 Hz).
    const ordenar = (xs: number[]) => [...xs].sort((x, y) => x - y);
    const p = (xs: number[], q: number) => (xs.length ? ordenar(xs)[Math.min(xs.length - 1, Math.floor(q * xs.length))]! : 0);
    const proc = medidas.map((m) => m.processamento);
    const dur = medidas.map((m) => m.total);
    console.log(
      `toques medidos: ${medidas.length} · processamento p50 ${p(proc, 0.5).toFixed(1)} ms, p95 ${p(proc, 0.95).toFixed(1)} ms, máx ${Math.max(0, ...proc).toFixed(1)} ms · duração até a pintura p50 ${p(dur, 0.5)} ms, p95 ${p(dur, 0.95)} ms, máx ${Math.max(0, ...dur)} ms`,
    );
    expect(p(proc, 0.95)).toBeLessThan(16); // trabalho por toque cabe em um quadro
    expect(Math.max(0, ...dur)).toBeLessThanOrEqual(50); // nenhum toque atrasa mais de ~3 quadros
  } finally {
    await page.request.post(`/api/admin/licoes/${licao.id}/arquivar`, { headers: { origin: "http://localhost:3000" } });
  }
});
