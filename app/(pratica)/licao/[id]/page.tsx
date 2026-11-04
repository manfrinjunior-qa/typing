import { notFound } from "next/navigation";
import Link from "next/link";
import { Pratica } from "@/components/Pratica";
import { SincronizadorFila } from "@/components/SincronizadorFila";
import { exigirPagina } from "@/server/auth/pagina";
import { ErroDominio } from "@/server/http/erros";
import { iniciarLicao, type InicioLicao } from "@/server/services/pratica";
import { ROTULO_TIPO, type TipoLicaoValor } from "@/server/validation/conteudo";

export const metadata = { title: "Praticar" };
export const dynamic = "force-dynamic";

export default async function PaginaLicao({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await exigirPagina("ALUNO", "DONO");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  let inicio: InicioLicao;
  try {
    inicio = await iniciarLicao(usuario, id);
  } catch (e) {
    if (e instanceof ErroDominio && e.codigo === "NAO_ENCONTRADO") notFound();
    if (e instanceof ErroDominio && e.codigo === "SEM_PERMISSAO") {
      return (
        <main id="conteudo" className="auth">
          <div className="auth__caixa">
            <div className="cartao">
              <h1>Lição bloqueada</h1>
              <p>Conclua as lições anteriores para liberar esta.</p>
              <Link className="botao botao--primario" href="/painel">
                Voltar ao painel
              </Link>
            </div>
          </div>
        </main>
      );
    }
    throw e;
  }

  return (
    <>
      {!inicio.previa && <SincronizadorFila />}
      <Pratica
        // a chave reinicia o componente se a lição mudar de versão
        key={`${inicio.licao.id}:${inicio.licao.versao}:${inicio.variacao}`}
        dados={{
          ...inicio,
          rotuloTipo: ROTULO_TIPO[inicio.licao.tipo as TipoLicaoValor],
          voltarPara: inicio.previa ? `/admin/licoes/${inicio.licao.id}` : "/painel",
        }}
      />
    </>
  );
}
