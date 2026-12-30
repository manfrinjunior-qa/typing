import { after } from "next/server";

/**
 * Executa a tarefa depois de enviar a resposta, para que a duração dela não seja
 * observável por quem chamou. Fora de uma requisição do Next (testes), executa na hora.
 */
export async function depoisDaResposta(tarefa: () => Promise<unknown>): Promise<void> {
  try {
    after(tarefa);
  } catch {
    await tarefa();
  }
}
