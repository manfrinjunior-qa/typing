import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { Pratica } from "@/components/Pratica";
import { SincronizadorFila } from "@/components/SincronizadorFila";
import { env } from "@/lib/env";
import { usuarioAtual } from "@/server/auth/pagina";
import { ErroDominio } from "@/server/http/erros";
import { iniciarLicao, proximaSemRegistro, type InicioLicao } from "@/server/services/pratica";
import { musicaDaLicao } from "@/server/services/praticaMusica";
import { ROTULO_TIPO, type TipoLicaoValor } from "@/server/validation/conteudo";

export const metadata = { title: "Praticar" };
export const dynamic = "force-dynamic";

export default async function PaginaLicao({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ de?: string | string[] }>;
}) {
  const sessao = await usuarioAtual();
  // Sem contas de aluno (CADASTRO_ABERTO=false), só o dono é diferente de um visitante.
  const usuario = sessao?.papel === "ALUNO" && !env().CADASTRO_ABERTO ? null : sessao;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const daLista = (await searchParams).de === "lista";
  const musicaId = await musicaDaLicao(id);
  if (musicaId) redirect(`/musicas/${musicaId}?de=${daLista ? "lista" : "trilha"}`);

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

  // O dono volta para onde estava: a lista de lições ou o formulário da lição.
  const voltar = !inicio.previa
    ? { voltarPara: "/painel", rotuloVoltar: "Voltar ao painel" }
    : !usuario
      ? { voltarPara: "/", rotuloVoltar: "Todas as lições" }
      : daLista
        ? { voltarPara: "/admin/licoes", rotuloVoltar: "Voltar às lições" }
        : { voltarPara: `/admin/licoes/${inicio.licao.id}`, rotuloVoltar: "Voltar à lição" };

  return (
    <>
      {!inicio.previa && <SincronizadorFila />}
      <Pratica
        // a chave reinicia o componente se a lição mudar de versão
        key={`${inicio.licao.id}:${inicio.licao.versao}:${inicio.variacao}`}
        dados={{
          ...inicio,
          rotuloTipo: ROTULO_TIPO[inicio.licao.tipo as TipoLicaoValor],
          ...voltar,
          visitante: !usuario,
          proximaSemRegistro: inicio.previa ? await proximaSemRegistro(inicio.licao.id, !!usuario) : null,
        }}
      />
    </>
  );
}
