import Link from "next/link";
import { notFound } from "next/navigation";
import { PraticaMusica } from "@/components/PraticaMusica";
import { env } from "@/lib/env";
import { usuarioAtual } from "@/server/auth/pagina";
import { ErroDominio } from "@/server/http/erros";
import { iniciarMusica, type InicioMusica } from "@/server/services/praticaMusica";

export const metadata = { title: "Praticar música" };
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ de?: string | string[] }> };

export default async function PaginaMusica({ params, searchParams }: Props) {
  const sessao = await usuarioAtual();
  const usuario = sessao?.papel === "ALUNO" && !env().CADASTRO_ABERTO ? null : sessao;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  let inicio: InicioMusica;
  try {
    inicio = await iniciarMusica(usuario, id);
  } catch (e) {
    if (e instanceof ErroDominio && e.codigo === "NAO_ENCONTRADO") notFound();
    if (e instanceof ErroDominio && e.codigo === "SEM_PERMISSAO") {
      return (
        <main id="conteudo" className="auth">
          <div className="auth__caixa">
            <div className="cartao">
              <h1>Música bloqueada</h1>
              <p>Avance na trilha para liberar esta música.</p>
              <Link className="botao botao--primario" href="/musicas">
                Ver músicas
              </Link>
            </div>
          </div>
        </main>
      );
    }
    throw e;
  }

  const { de } = await searchParams;
  const voltar =
    inicio.quem === "dono"
      ? de === "lista"
        ? { voltarPara: "/admin/licoes", rotuloVoltar: "Voltar às lições" }
        : { voltarPara: "/admin/musicas", rotuloVoltar: "Voltar às músicas" }
      : de === "trilha"
        ? { voltarPara: inicio.quem === "aluno" ? "/painel" : "/", rotuloVoltar: "Todas as lições" }
        : { voltarPara: "/musicas", rotuloVoltar: "Todas as músicas" };
  return <PraticaMusica key={`${id}:${inicio.musica.versao}`} inicio={inicio} {...voltar} />;
}
