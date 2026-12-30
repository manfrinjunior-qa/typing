/** Lições abertas: visitante pratica sem conta; só o dono entra para gerenciar. */
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("visitante pratica qualquer lição sem conta e nada vai para o servidor", async ({ page }) => {
  const envios: string[] = [];
  page.on("request", (r) => r.method() === "POST" && r.url().includes("/api/") && envios.push(r.url()));

  await page.goto("/");
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);

  // lição de um nível avançado, que com contas de aluno ficaria bloqueada
  await expect(page.getByRole("heading", { name: "Acenda seu teclado" })).toBeVisible();
  await expect(page.locator(".tecla--acesa")).toHaveCount(0);
  await page.getByRole("link", { name: "Iniciar Números" }).click();
  const area = page.getByRole("textbox", { name: /Área de digitação/ });
  await expect(area).toBeFocused();
  await expect(page.getByText("Pré-visualização")).toHaveCount(0);
  const axePratica = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(axePratica.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  await area.focus();
  await page.keyboard.type((await area.textContent())!, { delay: 40 });
  await expect(page.getByRole("heading", { name: "Meta atingida!" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Editar lição" })).toHaveCount(0);
  await page.getByRole("link", { name: "Próxima lição" }).click();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  await page.getByRole("link", { name: "Todas as lições" }).click();
  // o progresso fica no navegador: as 10 teclas da lição acendem e continuam acesas ao recarregar
  await expect(page.getByRole("heading", { name: /^10 de \d+ teclas acesas$/ })).toBeVisible();
  await page.reload();
  await expect(page.locator(".tecla--acesa")).toHaveCount(10);
  await expect(page.getByRole("link", { name: "Repetir Números, 3 de 3 estrelas" })).toBeVisible();
  const axeFeito = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(axeFeito.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  page.once("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Apagar progresso" }).click();
  await expect(page.getByRole("heading", { name: "Acenda seu teclado" })).toBeVisible();
  expect(envios).toEqual([]);
});

test("a administração continua exigindo o login do dono", async ({ page }) => {
  await page.goto("/admin/licoes");
  await expect(page).toHaveURL(/\/entrar/);
  expect((await page.request.get("/api/admin/licoes")).status()).toBe(401);
});
