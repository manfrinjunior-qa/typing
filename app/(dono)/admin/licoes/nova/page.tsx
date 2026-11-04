import Link from "next/link";
import { FormLicao } from "@/components/admin/FormLicao";
import { exigirPagina } from "@/server/auth/pagina";
import { opcoesDeNivel } from "@/server/services/opcoesForm";

export const metadata = { title: "Nova lição" };

export default async function NovaLicao({ searchParams }: { searchParams: Promise<{ nivel?: string }> }) {
  await exigirPagina("DONO");
  const [niveis, q] = await Promise.all([opcoesDeNivel(), searchParams]);

  if (niveis.length === 0) {
    return (
      <div className="cartao estado-vazio">
        <h1>Crie um nível primeiro</h1>
        <p>Toda lição pertence a um nível da trilha.</p>
        <Link className="botao botao--primario" href="/admin/niveis">
          Ir para níveis
        </Link>
      </div>
    );
  }

  const nivel = niveis.find((n) => n.id === q.nivel) ?? niveis[0]!;
  return (
    <FormLicao
      niveis={niveis}
      inicial={{
        titulo: "",
        nivelId: nivel.id,
        ordem: nivel.proximaOrdem,
        tipo: "PALAVRAS",
        conteudo: "",
        teclasFoco: [],
        metaPpm: 20,
        metaPrecisao: 90,
        tempoLimiteS: null,
        exigeAnterior: true,
        mostraTeclado: true,
        permiteBackspace: false,
      }}
    />
  );
}
