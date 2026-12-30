/**
 * Fluxos ponta a ponta no navegador real (T060, AC-014, AC-016, AC-022, AC-031, RF-007).
 * Cada teste cria o próprio aluno, então podem rodar contra o banco de desenvolvimento.
 */
import { expect, test, type Page } from "@playwright/test";

const DONO = { email: process.env.SEED_DONO_EMAIL ?? "dono@teclar.local", senha: process.env.SEED_DONO_SENHA ?? "troque-esta-senha" };

async function cadastrarAluno(page: Page) {
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@exemplo.com`;
  await page.goto("/cadastro");
  await page.getByLabel("Nome").fill("Aluna E2E");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senha-forte-1");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/painel$/);
  return email;
}

async function abrirPrimeiraLicao(page: Page) {
  await page.getByRole("link", { name: "Começar agora" }).click();
  await expect(page).toHaveURL(/\/licao\//);
  const area = page.getByRole("textbox", { name: /Área de digitação/ });
  await expect(area).toBeFocused();
  const texto = (await area.textContent()) ?? "";
  return { area, texto };
}

test("fluxo principal: cadastro → praticar → resultado → próxima lição liberada", async ({ page }) => {
  await cadastrarAluno(page);
  await expect(page.getByRole("heading", { name: /Bora treinar/ })).toBeVisible();
  await expect(page.getByText("Ainda não há lições disponíveis")).toHaveCount(0);

  const { texto } = await abrirPrimeiraLicao(page);
  await expect(page.getByRole("timer")).toHaveText("00:00"); // AC-013
  await page.keyboard.type(texto, { delay: 35 });

  await expect(page).toHaveURL(/\/resultado\//, { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "Lição concluída!" })).toBeVisible();
  await expect(page.getByText(/está liberada/)).toBeVisible();

  await page.getByRole("link", { name: /Próxima lição/ }).click();
  await expect(page).toHaveURL(/\/licao\//);
  await page.goto("/painel");
  await expect(page.getByText("Concluída").first()).toBeVisible();
});

test("AC-014 e AC-015: erro trava na letra com o tempo correndo, até digitar a certa; Backspace desligado não muda nada", async ({ page }) => {
  await cadastrarAluno(page);
  const { texto } = await abrirPrimeiraLicao(page);
  const errado = texto[0] === "x" ? "y" : "x";
  await page.keyboard.press(errado);
  const letra = (i: number) => page.locator(".texto-licao__c").nth(i);
  await expect(letra(0)).toHaveClass(/--cursor.*--travado/);
  await expect(page.getByText("Tecla errada. Digite:")).toBeVisible();
  await page.keyboard.press("Backspace");
  await expect(letra(0)).toHaveClass(/--travado/);
  await expect(page.locator(".estatistica__valor--erro")).toHaveText("1");
  await expect(page.getByRole("timer")).not.toHaveText("00:00"); // travado, mas o tempo corre
  // segurar uma tecla errada conta um erro só
  await page.keyboard.down(errado);
  await page.keyboard.down(errado);
  await page.keyboard.up(errado);
  await expect(page.locator(".estatistica__valor--erro")).toHaveText("2");
  await page.keyboard.press(texto[0]!);
  await expect(letra(0)).toHaveClass(/--ok/);
  await expect(letra(1)).toHaveClass(/--cursor/);
  await expect(page.getByText("Tecla errada. Digite:")).toHaveCount(0);
});

test("Backspace antes da primeira letra não liga o cronômetro nem invalida a tentativa", async ({ page }) => {
  await cadastrarAluno(page);
  const { texto } = await abrirPrimeiraLicao(page);
  await page.keyboard.press("Backspace");
  await page.waitForTimeout(1200);
  await expect(page.getByRole("timer")).toHaveText("00:00");
  await page.keyboard.type(texto, { delay: 35 });
  await expect(page).toHaveURL(/\/resultado\//, { timeout: 15_000 });
});

test("AC-016: perder o foco da janela pausa a lição e esconde o texto", async ({ page }) => {
  await cadastrarAluno(page);
  const { texto } = await abrirPrimeiraLicao(page);
  await page.keyboard.type(texto.slice(0, 3), { delay: 40 });
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(page.getByRole("heading", { name: "Lição pausada" })).toBeVisible();
  const tempoPausado = await page.getByRole("timer").textContent();
  await page.waitForTimeout(1500);
  await expect(page.getByRole("timer")).toHaveText(tempoPausado ?? "");
  await page.getByRole("button", { name: "Continuar" }).first().click();
  await expect(page.getByRole("heading", { name: "Lição pausada" })).toHaveCount(0);
});

test("AC-022: sem rede o resultado fica salvo localmente e sincroniza quando a conexão volta", async ({ page, context }) => {
  await cadastrarAluno(page);
  const { texto } = await abrirPrimeiraLicao(page);
  await page.keyboard.type(texto.slice(0, -1), { delay: 35 });
  await context.setOffline(true);
  await page.keyboard.type(texto.slice(-1));
  await expect(page.getByText("Resultado salvo localmente, sincronizando…")).toBeVisible({ timeout: 10_000 });
  const fila = await page.evaluate(() => localStorage.getItem("teclar:fila-tentativas"));
  expect(JSON.parse(fila ?? "[]")).toHaveLength(1);
  await context.setOffline(false);
  await expect(page).toHaveURL(/\/resultado\//, { timeout: 20_000 });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("teclar:fila-tentativas") ?? "[]").length)).toBe(0);
});

test("dono: validação do formulário, publicação e pré-visualização sem gravar tentativa", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(DONO.email);
  await page.getByLabel("Senha").fill(DONO.senha);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto("/admin/licoes/nova");
  await page.getByLabel("Título da lição").fill("Lição E2E");
  await page.getByLabel("Desafio de tempo").check();
  await page.getByLabel("Texto que o aluno vai digitar").fill("abc€");
  await page.getByRole("button", { name: "Salvar rascunho" }).click();
  // AC-009 e AC-010 apontados no navegador, antes de ir ao servidor
  await expect(page.getByText("Obrigatório no Desafio de tempo.").first()).toBeVisible();
  await expect(page.getByText(/posição 4/).first()).toBeVisible();

  await page.getByLabel("Texto que o aluno vai digitar").fill("asdf jklç");
  await page.getByLabel("Tempo limite").selectOption({ label: "30 segundos" });
  await page.getByLabel("Posição na trilha").fill("90");
  await page.getByRole("button", { name: "Salvar rascunho" }).click();
  await expect(page.getByText("Lição salva como rascunho.")).toBeVisible();
  const id = page.url().match(/licoes\/([0-9a-f-]{36})/)![1]!;

  // RF-007: pré-visualização no mesmo motor, sem POST /api/tentativas
  const posts: string[] = [];
  page.on("request", (r) => r.method() === "POST" && r.url().includes("/api/tentativas") && posts.push(r.url()));
  await page.goto(`/licao/${id}`);
  await expect(page.getByText("Pré-visualização").first()).toBeVisible();
  await page.keyboard.type("asdf", { delay: 40 });
  await expect(page.getByRole("timer")).not.toHaveText("00:30", { timeout: 5000 });
  expect(posts).toHaveLength(0);

  // limpeza
  const r = await page.request.post(`/api/admin/licoes/${id}/arquivar`, { headers: { origin: "http://localhost:3000" } });
  expect(r.status()).toBe(200);
});

test("dono: testa uma lição pela lista até o resultado, sem gravar tentativa (AC-012)", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(DONO.email);
  await page.getByLabel("Senha").fill(DONO.senha);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/admin$/);

  const posts: string[] = [];
  page.on("request", (r) => r.method() === "POST" && r.url().includes("/api/tentativas") && posts.push(r.url()));

  await page.goto("/admin/licoes?status=PUBLICADA");
  await page.getByRole("link", { name: "Testar Teclas F e J" }).click();
  await expect(page).toHaveURL(/\/licao\//);
  const area = page.getByRole("textbox", { name: /Área de digitação/ });
  await expect(area).toBeFocused();
  const texto = (await area.textContent())!;
  // erra o primeiro toque de propósito para conferir as teclas com mais erros
  await page.keyboard.type(`j${texto}`, { delay: 40 });

  await expect(page.getByRole("heading", { name: "Meta atingida!" })).toBeVisible();
  await expect(page.getByText("nenhuma tentativa foi gravada")).toBeVisible();
  await expect(page.getByText("1 erro · trocou por J")).toBeVisible();

  await page.getByRole("button", { name: "Repetir teste" }).click();
  await expect(area).toBeFocused();
  await expect(page.getByText("0%", { exact: true })).toBeVisible();
  await page.keyboard.type(texto, { delay: 40 });
  const proxima = page.getByRole("link", { name: "Testar próxima lição" });
  const tituloProxima = (await proxima.getAttribute("title"))!; // a ordem da trilha pode ter sido mudada pelo dono
  await proxima.click();
  await expect(page.getByRole("heading", { level: 1, name: tituloProxima })).toBeVisible();
  await page.getByRole("link", { name: "Voltar às lições" }).click();
  await expect(page).toHaveURL(/\/admin\/licoes$/);
  expect(posts).toHaveLength(0);
});

test.describe("AC-031: dispositivo sem teclado físico", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test("mostra o aviso para usar teclado físico", async ({ page }) => {
    await cadastrarAluno(page);
    await page.getByRole("link", { name: "Começar agora" }).click();
    await expect(page.getByRole("heading", { name: "Use um teclado físico para praticar" })).toBeVisible();
  });
});
