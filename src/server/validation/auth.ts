import { z } from "zod";

export const emailSchema = z
  .string({ error: "Informe o e-mail." })
  .trim()
  .toLowerCase()
  .max(254, "E-mail longo demais.")
  .pipe(z.email({ error: "E-mail inválido." }));

export const senhaSchema = z
  .string({ error: "Informe a senha." })
  .min(8, "A senha precisa ter pelo menos 8 caracteres.")
  .max(200, "A senha pode ter no máximo 200 caracteres.");

export const cadastroSchema = z.object({
  nome: z
    .string({ error: "Informe o nome." })
    .trim()
    .min(2, "O nome precisa ter pelo menos 2 caracteres.")
    .max(80, "O nome pode ter no máximo 80 caracteres."),
  email: emailSchema,
  senha: senhaSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  senha: z.string({ error: "Informe a senha." }).min(1, "Informe a senha.").max(200),
});

export const recuperarSchema = z.object({ email: emailSchema });

export const redefinirSchema = z.object({
  token: z.string().min(10).max(100),
  senha: senhaSchema,
});
