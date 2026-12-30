/** Módulo de Músicas (T112, T113): o dono cadastra e o visitante pratica. Letra fictícia. */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const titulo = `Paper Moon ${Date.now()}`;
const area = (page: Page) => page.getByRole("textbox", { name: /Área de digitação/ });

async function semViolacoes(page: Page) {
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  expect(axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
}
async function digitarEtapa(page: Page) {
  await expect(area(page)).toBeFocused();
  for (const c of (await area(page).textContent())!) {
    // o Playwright insere letra acentuada sem keydown; o teclado ABNT2 real envia o evento
    if (/[ -~]/.test(c)) await page.keyboard.type(c, { delay: 25 });
    else await area(page).dispatchEvent("keydown", { key: c });
  }
}

test("dono publica música em inglês; visitante pratica com tradução e a trilha avança", async ({ page, browser, baseURL }) => {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(process.env.SEED_DONO_EMAIL ?? "dono@teclar.local");
  await page.getByLabel("Senha", { exact: true }).fill(process.env.SEED_DONO_SENHA ?? "troque-esta-senha");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL("**/admin");
  await page.goto("/admin/musicas/nova");
  await page.getByLabel("Título").fill(titulo);
  await page.getByLabel("Artista").fill("Banda Inventada");
  await page.getByLabel("Idioma da letra").selectOption("EN");
  await page.getByRole("radio", { name: /Nos dois lugares/ }).check();
  await page.getByLabel("Letra, uma frase por linha").fill("blue sky\n\nwarm sun\nslow rain");
  await page.getByLabel("Colar a tradução inteira").fill("céu azul\nsol quente");
  await page.getByRole("button", { name: "Distribuir pelas linhas" }).click();
  await expect(page.getByText(/Falta a partir da linha 3/)).toBeVisible();
  await page.getByLabel("Colar a tradução inteira").fill("céu azul\nsol quente\nchuva lenta");
  await page.getByRole("button", { name: "Distribuir pelas linhas" }).click();
  await expect(page.getByLabel("Tradução da linha 3")).toHaveValue("chuva lenta");
  await page.getByLabel("Vocabulário da linha 1").fill("sky = céu; blue = azul; blue sky = céu azul");
  // AC-040
  await page.getByRole("button", { name: "Publicar música" }).click();
  await expect(page.getByText("Confirme a autorização de uso para publicar.")).toBeVisible();
  await page.getByLabel(/Confirmo que tenho autorização/).check();
  await semViolacoes(page);
  await page.getByRole("button", { name: "Publicar música" }).click();
  await expect(page.getByText("Música cadastrada e publicada.")).toBeVisible();

  const visitante = await (await browser.newContext({ baseURL })).newPage();
  const envios: string[] = [];
  visitante.on("request", (r) => r.method() !== "GET" && r.url().includes("/api/") && envios.push(r.url()));

  // AC-034: nos dois lugares; AC-042: filtros combinados
  await visitante.goto("/");
  await expect(visitante.getByRole("link", { name: `Iniciar ${titulo}` })).toBeVisible();
  await visitante.getByRole("link", { name: "Músicas", exact: true }).click();
  const cartao = visitante.getByRole("link", { name: new RegExp(titulo) });
  await expect(cartao).toContainText("Nova");
  await visitante.getByLabel("Idioma").selectOption("EN");
  await visitante.getByLabel("Gênero").selectOption("Pop");
  await expect(cartao).toBeVisible();
  await visitante.getByLabel("Gênero").selectOption("Rock");
  await expect(visitante.getByRole("heading", { name: "Nenhuma música encontrada" })).toBeVisible();
  await visitante.getByLabel("Gênero").selectOption("Pop");
  await semViolacoes(visitante);
  await cartao.click();

  // AC-048, AC-054, AC-055, AC-038
  await visitante.getByText("Só inglês").click();
  await expect(visitante.getByText("céu azul", { exact: true })).toHaveCount(0);
  await expect(area(visitante).locator('[lang="en"]')).toHaveText("blue sky");
  await expect(visitante.getByText("Palavras desta linha").locator("..").getByRole("listitem")).toHaveCount(3);
  await expect(visitante.getByText("Seguir a música")).toHaveCount(0);
  await visitante.getByRole("button", { name: "Mostrar tradução desta linha" }).click();
  await expect(visitante.getByText("céu azul", { exact: true })).toBeVisible();

  // AC-049 e AC-050
  await visitante.getByText("Inglês + digitar tradução").click();
  await expect(visitante.getByText("1 · Digite em inglês")).toBeVisible();
  await area(visitante).focus();
  await digitarEtapa(visitante);
  await expect(visitante.getByText("2 · Agora digite a tradução")).toBeVisible();
  await expect(visitante.getByText("Linha 1 de 3", { exact: true })).toBeVisible();
  await semViolacoes(visitante);
  await digitarEtapa(visitante);
  await expect(visitante.getByText("Linha 2 de 3", { exact: true })).toBeVisible();

  // AC-043: sai no meio da linha 2 e volta ao começo dela
  await visitante.keyboard.type("war");
  await visitante.getByRole("link", { name: "Todas as músicas" }).click();
  await expect(visitante.getByRole("region", { name: "Continue de onde parou" })).toContainText("Linha 2 de 3");
  await visitante.getByRole("link", { name: "Continuar", exact: true }).click();
  await expect(visitante.getByText("Linha 2 de 3", { exact: true })).toBeVisible();
  await expect(area(visitante)).toHaveText("warm sun");
  for (let i = 0; i < 4; i++) await digitarEtapa(visitante);

  await expect(visitante.getByRole("heading", { name: "Meta atingida!" })).toBeVisible();
  await expect(visitante.getByText("Precisão na tradução")).toBeVisible();
  await expect(visitante.getByRole("heading", { name: "Palavras da música" })).toBeVisible();
  await semViolacoes(visitante);
  // AC-036 (PM-01): feita pelo menu, aparece concluída na página das lições
  await visitante.goto("/");
  await expect(visitante.getByRole("link", { name: new RegExp(`^Repetir ${titulo}`) })).toBeVisible();
  await visitante.goto("/musicas");
  await expect(cartao).toContainText("Melhor:");
  expect(envios).toEqual([]);

  // AC-041: arquivar tira dos dois lugares
  await page.goto("/admin/musicas");
  page.once("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: `Arquivar ${titulo}` }).click();
  await expect(page.getByRole("button", { name: `Voltar ${titulo} a rascunho` })).toBeVisible();
  await visitante.reload();
  await expect(visitante.getByRole("link", { name: new RegExp(titulo) })).toHaveCount(0);
  await visitante.goto("/");
  await expect(visitante.getByRole("link", { name: new RegExp(titulo) })).toHaveCount(0);
});
