import Link from "next/link";
import { AcoesLicao } from "@/components/admin/AcoesLicao";
import { exigirPagina } from "@/server/auth/pagina";
import { listarLicoes } from "@/server/services/licoes";
import { listarNiveis } from "@/server/services/niveis";
import { ROTULO_TIPO } from "@/server/validation/conteudo";

export const metadata = { title: "Lições" };

const STATUS = { RASCUNHO: "Rascunho", PUBLICADA: "Publicada", ARQUIVADA: "Arquivada" } as const;
const CLASSE_STATUS = { RASCUNHO: "etiqueta--aviso", PUBLICADA: "etiqueta--sucesso", ARQUIVADA: "etiqueta--neutra" } as const;

export default async function PaginaLicoes({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await exigirPagina("DONO");
  const q = await searchParams;
  const uuid = /^[0-9a-f-]{36}$/i;
  const nivelId = q.nivel && uuid.test(q.nivel) ? q.nivel : undefined;
  const status = q.status && q.status in STATUS ? (q.status as keyof typeof STATUS) : undefined;
  const [licoes, niveis] = await Promise.all([listarLicoes({ nivelId, status }), listarNiveis()]);

  // vizinhas na trilha para os botões subir/descer
  const ativasPorNivel = new Map<string, number[]>();
  for (const l of licoes) {
    if (l.status === "ARQUIVADA") continue;
    ativasPorNivel.set(l.nivelId, [...(ativasPorNivel.get(l.nivelId) ?? []), l.ordem]);
  }

  return (
    <>
      <div className="pagina-cabecalho">
        <div>
          <h1>Lições</h1>
          <p>Crie, publique e organize as lições de cada nível.</p>
        </div>
        <Link className="botao botao--primario" href={`/admin/licoes/nova${nivelId ? `?nivel=${nivelId}` : ""}`}>
          Criar lição
        </Link>
      </div>

      <form className="filtros" method="get" role="search" aria-label="Filtrar lições">
        <div className="campo">
          <label className="campo__rotulo" htmlFor="f-nivel">
            Nível
          </label>
          <select id="f-nivel" name="nivel" className="entrada" defaultValue={nivelId ?? ""}>
            <option value="">Todos</option>
            {niveis.map((n) => (
              <option key={n.id} value={n.id}>
                {n.ordem} — {n.nome}
                {n.arquivadoEm ? " (arquivado)" : ""}
              </option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label className="campo__rotulo" htmlFor="f-status">
            Status
          </label>
          <select id="f-status" name="status" className="entrada" defaultValue={status ?? ""}>
            <option value="">Todos</option>
            {Object.entries(STATUS).map(([v, r]) => (
              <option key={v} value={v}>
                {r}
              </option>
            ))}
          </select>
        </div>
        <button className="botao" type="submit">
          Filtrar
        </button>
      </form>

      <section className="cartao" style={{ padding: 0 }}>
        {licoes.length === 0 ? (
          <div className="estado-vazio">
            <h2>Nenhuma lição encontrada</h2>
            <p>{nivelId || status ? "Tente outros filtros." : "Crie a primeira lição para começar a trilha."}</p>
          </div>
        ) : (
          <div className="tabela-rolagem" tabIndex={0} role="region" aria-label="Tabela de lições">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Nível</th>
                  <th scope="col">Pos.</th>
                  <th scope="col">Título</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Metas</th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {licoes.map((l) => {
                  const ordens = ativasPorNivel.get(l.nivelId) ?? [];
                  const i = ordens.indexOf(l.ordem);
                  return (
                    <tr key={l.id}>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {l.nivel.ordem} · {l.nivel.nome}
                      </td>
                      <td style={{ fontFamily: "var(--fonte-mono)" }}>{l.status === "ARQUIVADA" ? "–" : l.ordem}</td>
                      <td>
                        <Link href={`/admin/licoes/${l.id}`} style={{ fontWeight: 600 }}>
                          {l.titulo}
                        </Link>
                        {l.versao > 1 && <span style={{ color: "var(--texto-3)", fontSize: "0.85rem" }}> · v{l.versao}</span>}
                      </td>
                      <td>
                        <span className="etiqueta">{ROTULO_TIPO[l.tipo]}</span>
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {l.metaPpm} PPM · {l.metaPrecisao}%
                      </td>
                      <td>
                        <span className={`etiqueta ${CLASSE_STATUS[l.status]}`}>{STATUS[l.status]}</span>
                      </td>
                      <td>
                        <AcoesLicao
                          id={l.id}
                          titulo={l.titulo}
                          status={l.status}
                          musicaId={l.musicaId}
                          ordemAnterior={i > 0 ? ordens[i - 1]! : null}
                          ordemSeguinte={i >= 0 && i < ordens.length - 1 ? ordens[i + 1]! : null}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
