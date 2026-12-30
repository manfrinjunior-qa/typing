import Link from "next/link";
import { BotaoSair } from "@/components/BotaoSair";
import { Icone, Marca } from "@/components/Icone";
import { SincronizadorFila } from "@/components/SincronizadorFila";
import { exigirPagina } from "@/server/auth/pagina";
import { sequenciaDoAluno } from "@/server/services/aluno";

function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/);
  return ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1]![0] : "")).toUpperCase();
}

export default async function LayoutAluno({ children }: { children: React.ReactNode }) {
  const usuario = await exigirPagina("ALUNO");
  const dias = await sequenciaDoAluno(usuario.id);
  return (
    <>
      <SincronizadorFila />
      <header className="topo">
        <div className="conteiner topo__interno">
          <Link href="/painel" className="marca" aria-label="Teclar, início">
            <Marca />
          </Link>
          <nav aria-label="Principal">
            <ul className="menu">
              <li>
                <Link href="/painel" aria-current="page">
                  Início
                </Link>
              </li>
              <li>
                <Link href="/musicas">Músicas</Link>
              </li>
            </ul>
          </nav>
          <div className="topo__direita">
            {dias > 0 && (
              <span className="sequencia">
                <Icone nome="chama" tamanho={16} />
                {dias} {dias === 1 ? "dia seguido" : "dias seguidos"}
              </span>
            )}
            <span className="avatar" title={usuario.nome} aria-label={`Conta de ${usuario.nome}`} role="img">
              {iniciais(usuario.nome)}
            </span>
            <BotaoSair />
          </div>
        </div>
      </header>
      <main id="conteudo" className="principal">
        <div className="conteiner">{children}</div>
      </main>
    </>
  );
}
