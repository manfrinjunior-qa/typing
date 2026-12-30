/** T063 / RNF-01: a CSP com nonce libera a aplicação e bloqueia script injetado. */
import { expect, test } from "@playwright/test";

test("CSP: nonce novo por requisição, sem violações, e script injetado não executa", async ({ page }) => {
  const violacoes: string[] = [];
  page.on("console", (m) => /Content Security Policy/i.test(m.text()) && violacoes.push(m.text()));

  const nonces = new Set<string>();
  for (const caminho of ["/entrar", "/cadastro", "/recuperar-senha", "/nao-existe"]) {
    const csp = (await page.goto(caminho))!.headers()["content-security-policy"]!;
    const scripts = csp.split("; ").find((d) => d.startsWith("script-src"))!;
    expect(scripts).not.toContain("unsafe-inline");
    nonces.add(scripts.match(/'nonce-([^']+)'/)![1]!);
    await page.waitForLoadState("load");
  }
  expect(nonces.size).toBe(4);
  expect(violacoes).toEqual([]);

  const executou = await page.evaluate(() => {
    const div = document.createElement("div");
    div.innerHTML = `<img src="data:," onerror="window.__xss = true">`;
    document.body.append(div);
    return new Promise((r) => setTimeout(() => r("__xss" in window), 500));
  });
  expect(executou).toBe(false);
});
