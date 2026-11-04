/** T062 / RNF-05: sem violações sérias ou críticas do axe nas telas principais; AC-030 só com teclado. */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function semViolacoesGraves(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  const graves = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(graves.map((v) => `${page.url()} ${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

test("telas públicas", async ({ page }) => {
  for (const p of ["/entrar", "/cadastro", "/recuperar-senha"]) {
    await page.goto(p);
    await semViolacoesGraves(page);
  }
});

test("painel, prática e resultado do aluno", async ({ page }) => {
  await page.goto("/cadastro");
  await page.getByLabel("Nome").fill("Aluno A11y");
  await page.getByLabel("E-mail").fill(`a11y-${Date.now()}@exemplo.com`);
  await page.getByLabel("Senha").fill("senha-forte-1");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/painel$/);
  await semViolacoesGraves(page);

  await page.getByRole("link", { name: "Começar agora" }).click();
  await expect(page).toHaveURL(/\/licao\//);
  await semViolacoesGraves(page);

  const texto = (await page.getByRole("textbox", { name: /Área de digitação/ }).textContent()) ?? "";
  await page.keyboard.type(texto, { delay: 30 });
  await expect(page).toHaveURL(/\/resultado\//, { timeout: 15_000 });
  await semViolacoesGraves(page);
});

test("administração e AC-030: Criar lição navegável só com teclado", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(process.env.SEED_DONO_EMAIL ?? "dono@teclar.local");
  await page.getByLabel("Senha").fill(process.env.SEED_DONO_SENHA ?? "troque-esta-senha");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/admin$/);
  for (const p of ["/admin", "/admin/niveis", "/admin/licoes", "/admin/alunos", "/admin/licoes/nova"]) {
    await page.goto(p);
    await semViolacoesGraves(page);
  }

  // Percorre a tela com Tab e confere que cada controle focado tem nome acessível.
  const semNome: string[] = [];
  const vistos = new Set<string>();
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const id = el.id || el.getAttribute("name") || el.textContent?.trim().slice(0, 30) || el.tagName;
      const rotulo =
        el.getAttribute("aria-label") ||
        (el.id && document.querySelector(`label[for="${el.id}"]`)?.textContent) ||
        el.closest("label")?.textContent ||
        el.textContent;
      return { chave: `${el.tagName}:${id}`, temNome: !!rotulo?.trim() };
    });
    if (!info) continue;
    vistos.add(info.chave);
    if (!info.temNome) semNome.push(info.chave);
  }
  expect(semNome).toEqual([]);
  for (const esperado of ["Salvar rascunho", "Publicar lição", "Pré-visualizar"]) {
    expect([...vistos].some((v) => v.includes(esperado))).toBe(true);
  }
});
