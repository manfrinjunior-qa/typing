import Link from "next/link";
import { exigirPagina } from "@/server/auth/pagina";
import { listarAlunos } from "@/server/services/alunos";

export const metadata = { title: "Alunos" };

const dataHora = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

export default async function PaginaAlunos({ searchParams }: { searchParams: Promise<{ busca?: string; pagina?: string }> }) {
  await exigirPagina("DONO");
  const q = await searchParams;
  const busca = q.busca?.slice(0, 100) ?? "";
  const pagina = Math.max(1, Number.parseInt(q.pagina ?? "1", 10) || 1);
  const r = await listarAlunos({ busca, pagina });

  const link = (p: number) => `/admin/alunos?${new URLSearchParams({ ...(busca ? { busca } : {}), pagina: String(p) })}`;

  return (
    <>
      <div className="pagina-cabecalho">
        <div>
          <h1>Alunos</h1>
          <p>Progresso de cada aluno na trilha (somente leitura).</p>
        </div>
      </div>

      <form className="filtros" method="get" role="search" aria-label="Buscar alunos">
        <div className="campo" style={{ flex: 1, maxWidth: 420 }}>
          <label className="campo__rotulo" htmlFor="busca">
            Buscar por nome ou e-mail
          </label>
          <input id="busca" name="busca" className="entrada" defaultValue={busca} maxLength={100} type="search" />
        </div>
        <button className="botao" type="submit">
          Buscar
        </button>
      </form>

      <section className="cartao" style={{ padding: 0 }}>
        {r.alunos.length === 0 ? (
          <div className="estado-vazio">
            <h2>{busca ? "Nenhum aluno encontrado" : "Nenhum aluno cadastrado ainda"}</h2>
          </div>
        ) : (
          <>
            <div className="tabela-rolagem" tabIndex={0} role="region" aria-label="Tabela de alunos">
              <table className="tabela">
                <caption className="sr-only">
                  Alunos, página {r.pagina} de {r.totalPaginas}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Nome</th>
                    <th scope="col">E-mail</th>
                    <th scope="col">Nível atual</th>
                    <th scope="col">Lições aprovadas</th>
                    <th scope="col">PPM médio</th>
                    <th scope="col">Precisão média</th>
                    <th scope="col">Último acesso</th>
                  </tr>
                </thead>
                <tbody>
                  {r.alunos.map((a) => (
                    <tr key={a.id}>
                      <td style={{ fontWeight: 600 }}>{a.nome}</td>
                      <td>{a.email}</td>
                      <td>{a.nivelAtual ?? "—"}</td>
                      <td>{a.licoesAprovadas}</td>
                      <td>{a.ppmMedio ?? "—"}</td>
                      <td>{a.precisaoMedia !== null ? `${a.precisaoMedia}%` : "—"}</td>
                      <td style={{ whiteSpace: "nowrap" }}>{a.ultimoAcesso ? dataHora.format(new Date(a.ultimoAcesso)) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <nav className="paginacao" aria-label="Paginação">
              <span style={{ color: "var(--texto-2)" }}>
                {r.total} aluno(s) · página {r.pagina} de {r.totalPaginas}
              </span>
              {r.pagina > 1 && (
                <Link className="botao botao--pequeno" href={link(r.pagina - 1)}>
                  Anterior
                </Link>
              )}
              {r.pagina < r.totalPaginas && (
                <Link className="botao botao--pequeno" href={link(r.pagina + 1)}>
                  Próxima
                </Link>
              )}
            </nav>
          </>
        )}
      </section>
    </>
  );
}
