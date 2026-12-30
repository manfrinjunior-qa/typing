import Link from "next/link";
import { AcoesMusica } from "@/components/admin/AcoesMusica";
import { DIFICULDADES, IDIOMAS } from "@/lib/musica";
import { exigirPagina } from "@/server/auth/pagina";
import { listarMusicas } from "@/server/services/musicas";

export const metadata = { title: "Músicas" };

const STATUS = { RASCUNHO: "Rascunho", PUBLICADA: "Publicada", ARQUIVADA: "Arquivada" } as const;
const CLASSE_STATUS = { RASCUNHO: "etiqueta--aviso", PUBLICADA: "etiqueta--sucesso", ARQUIVADA: "etiqueta--neutra" } as const;

export default async function PaginaMusicasDono() {
  await exigirPagina("DONO");
  const musicas = await listarMusicas();
  return (
    <>
      <div className="pagina-cabecalho">
        <div>
          <h1>Músicas</h1>
          <p>Cadastre letras em português ou inglês e escolha onde cada uma aparece.</p>
        </div>
        <Link className="botao botao--primario" href="/admin/musicas/nova">
          Cadastrar música
        </Link>
      </div>
      <section className="cartao" style={{ padding: 0 }}>
        {musicas.length === 0 ? (
          <div className="estado-vazio">
            <h2>Nenhuma música cadastrada</h2>
            <p>Cadastre a primeira música para ela aparecer no menu ou na trilha.</p>
          </div>
        ) : (
          <div className="tabela-rolagem" tabIndex={0} role="region" aria-label="Tabela de músicas">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Título</th>
                  <th scope="col">Idioma</th>
                  <th scope="col">Dificuldade</th>
                  <th scope="col">Onde aparece</th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {musicas.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <Link href={`/admin/musicas/${m.id}`} style={{ fontWeight: 600 }}>
                        {m.titulo}
                      </Link>
                      <div style={{ color: "var(--texto-3)", fontSize: "0.9rem" }}>
                        {m.artista} · {m._count.linhas} {m._count.linhas === 1 ? "linha" : "linhas"}
                      </div>
                    </td>
                    <td>{IDIOMAS[m.idioma]}</td>
                    <td>{DIFICULDADES[m.dificuldade]}</td>
                    <td>
                      {[m.noMenu && "Menu", m.naTrilha && m.licao && `Nível ${m.licao.nivel.ordem}, posição ${m.licao.ordem}`].filter(Boolean).join(" e ")}
                    </td>
                    <td>
                      <span className={`etiqueta ${CLASSE_STATUS[m.status]}`}>{STATUS[m.status]}</span>
                    </td>
                    <td>
                      <AcoesMusica id={m.id} titulo={m.titulo} status={m.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
