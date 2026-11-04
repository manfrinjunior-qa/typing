import Link from "next/link";
import { indicadoresAdmin } from "@/server/services/alunos";
import { exigirPagina } from "@/server/auth/pagina";

export const metadata = { title: "Visão geral" };

export default async function VisaoGeral() {
  await exigirPagina("DONO");
  const { alunos, publicadas, rascunhos, niveis, tentativas24h, ativos24h } = await indicadoresAdmin();

  const cartoes = [
    { rotulo: "Alunos cadastrados", valor: alunos, nota: `${ativos24h} ativos nas últimas 24 h` },
    { rotulo: "Tentativas (24 h)", valor: tentativas24h, nota: "Envios registrados" },
    { rotulo: "Lições publicadas", valor: publicadas, nota: `${rascunhos} em rascunho` },
    { rotulo: "Níveis ativos", valor: niveis, nota: "Na trilha dos alunos" },
  ];

  return (
    <>
      <div className="pagina-cabecalho">
        <div>
          <h1>Visão geral</h1>
          <p>Acompanhe a plataforma e mantenha o conteúdo das lições em dia.</p>
        </div>
        <div className="barra-acoes">
          <Link className="botao" href="/admin/niveis">
            Gerenciar níveis
          </Link>
          <Link className="botao botao--primario" href="/admin/licoes/nova">
            Criar lição
          </Link>
        </div>
      </div>
      <section className="grade-estatisticas" aria-label="Indicadores">
        {cartoes.map((c) => (
          <div key={c.rotulo} className="cartao">
            <div className="estatistica__rotulo">{c.rotulo}</div>
            <div className="estatistica__valor">{c.valor}</div>
            <div className="estatistica__nota">{c.nota}</div>
          </div>
        ))}
      </section>
      {publicadas === 0 && (
        <div className="aviso aviso--aviso">
          Nenhuma lição publicada ainda: os alunos verão “Ainda não há lições disponíveis”. Comece criando uma lição no Nível 1.
        </div>
      )}
    </>
  );
}
