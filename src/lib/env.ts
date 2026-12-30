import { z } from "zod";

/** Variáveis de ambiente validadas na primeira leitura (T006). */
const esquema = z.object({
  DATABASE_URL: z.string().url(),
  APP_URL: z.string().url().default("http://localhost:3000"),
  CADASTRO_ABERTO: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  EMAIL_PROVIDER: z.enum(["console", "resend"]).default("console"),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("Teclar <nao-responda@teclar.local>"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

export type Env = z.infer<typeof esquema>;

let cache: Env | undefined;

export function env(): Env {
  if (cache) return cache;
  const r = esquema.safeParse(process.env);
  if (!r.success) {
    const campos = r.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Variáveis de ambiente inválidas ou ausentes: ${campos}`);
  }
  if (r.data.EMAIL_PROVIDER === "resend" && !r.data.RESEND_API_KEY) {
    throw new Error("RESEND_API_KEY é obrigatória quando EMAIL_PROVIDER=resend");
  }
  cache = r.data;
  return cache;
}

/** Apenas para testes. */
export function resetEnvCache() {
  cache = undefined;
}
