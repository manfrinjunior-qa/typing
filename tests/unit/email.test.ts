/** T050: envio de e-mail com o fornecedor simulado. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetEnvCache } from "@/lib/env";
import { caixaDeSaida, enviarEmail } from "@/server/email";

const email = { para: "ana@exemplo.com", assunto: "Teste", texto: "https://teclar.local/redefinir-senha?token=segredo" };
const fetchFalso = vi.fn<typeof fetch>();
let log: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.stubEnv("DATABASE_URL", "postgresql://u:s@localhost:5432/x");
  vi.stubEnv("EMAIL_PROVIDER", "resend");
  vi.stubEnv("RESEND_API_KEY", "chave-falsa");
  vi.stubEnv("EMAIL_FROM", "Teclar <nao-responda@teclar.local>");
  vi.stubGlobal("fetch", fetchFalso);
  log = vi.spyOn(console, "error").mockImplementation(() => {});
  resetEnvCache();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetchFalso.mockReset();
  caixaDeSaida.length = 0;
  resetEnvCache();
});

const logado = () => JSON.stringify(log.mock.calls);

describe("enviarEmail", () => {
  it("Resend: envia destinatário, assunto, texto e um limite de tempo", async () => {
    fetchFalso.mockResolvedValue(new Response("{}", { status: 200 }));
    expect(await enviarEmail(email)).toBe(true);
    const [url, init] = fetchFalso.mock.calls[0]!;
    expect(url).toBe("https://api.resend.com/emails");
    expect(JSON.parse(String(init!.body))).toEqual({
      from: "Teclar <nao-responda@teclar.local>",
      to: ["ana@exemplo.com"],
      subject: "Teste",
      text: email.texto,
    });
    expect(init!.signal).toBeInstanceOf(AbortSignal);
  });

  it("erro do fornecedor ou da rede: devolve false e não registra segredo", async () => {
    fetchFalso.mockResolvedValueOnce(new Response("", { status: 500 }));
    expect(await enviarEmail(email)).toBe(false);
    fetchFalso.mockRejectedValueOnce(new DOMException("tempo esgotado", "TimeoutError"));
    expect(await enviarEmail(email)).toBe(false);
    expect(log).toHaveBeenCalledTimes(2);
    expect(logado()).not.toMatch(/segredo|chave-falsa/);
  });

  it("console em produção: recusa e nunca escreve o link no log", async () => {
    vi.stubEnv("EMAIL_PROVIDER", "console");
    vi.stubEnv("NODE_ENV", "production");
    resetEnvCache();
    const saida = vi.spyOn(console, "log").mockImplementation(() => {});
    expect(await enviarEmail(email)).toBe(false);
    expect(saida).not.toHaveBeenCalled();
    expect(logado()).not.toContain("segredo");
    expect(caixaDeSaida).toHaveLength(0);
  });
});
