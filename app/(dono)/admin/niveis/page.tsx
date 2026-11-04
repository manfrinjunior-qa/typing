import { GerenciarNiveis } from "@/components/admin/GerenciarNiveis";
import { exigirPagina } from "@/server/auth/pagina";
import { listarNiveis, proximaOrdemNivel } from "@/server/services/niveis";

export const metadata = { title: "Níveis" };

export default async function PaginaNiveis() {
  await exigirPagina("DONO");
  const [niveis, proximaOrdem] = await Promise.all([listarNiveis(), proximaOrdemNivel()]);
  return (
    <>
      <div className="pagina-cabecalho">
        <div>
          <h1>Níveis</h1>
          <p>A trilha do aluno segue a ordem abaixo. Níveis arquivados somem da trilha, mas o histórico é mantido.</p>
        </div>
      </div>
      <GerenciarNiveis
        niveis={niveis.map((n) => ({
          id: n.id,
          nome: n.nome,
          descricao: n.descricao,
          ordem: n.ordem,
          arquivado: n.arquivadoEm !== null,
          totalLicoes: n.totalLicoes,
        }))}
        proximaOrdem={proximaOrdem}
      />
    </>
  );
}
