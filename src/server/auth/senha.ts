import { hash, verify } from "@node-rs/argon2";

/** RNF-01: Argon2id com os parâmetros recomendados pela OWASP (m=19 MiB, t=2, p=1). */
const OPCOES = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export function gerarHashSenha(senha: string): Promise<string> {
  return hash(senha, OPCOES);
}

export async function verificarSenha(hashArmazenado: string, senha: string): Promise<boolean> {
  try {
    return await verify(hashArmazenado, senha);
  } catch {
    return false;
  }
}

/**
 * Hash fixo usado quando o e-mail não existe, para que o login demore o mesmo
 * tempo com ou sem conta (evita enumerar e-mails pelo tempo de resposta).
 */
let hashFicticio: Promise<string> | undefined;
export function hashParaComparacaoVazia(): Promise<string> {
  hashFicticio ??= gerarHashSenha("senha-ficticia-para-tempo-constante");
  return hashFicticio;
}
