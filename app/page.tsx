import { redirect } from "next/navigation";
import { PainelAberto } from "@/components/PainelAberto";
import { env } from "@/lib/env";
import { usuarioAtual } from "@/server/auth/pagina";
import { carregarConteudoPublicado } from "@/server/services/progresso";
import { ROTULO_TIPO } from "@/server/validation/conteudo";

export const dynamic = "force-dynamic";

/** Página inicial aberta: todas as lições publicadas, sem conta e sem bloqueio. */
export default async function Inicio() {
  const usuario = await usuarioAtual();
  if (usuario?.papel === "ALUNO" && env().CADASTRO_ABERTO) redirect("/painel");
  const niveis = (await carregarConteudoPublicado())
    .filter((n) => n.licoes.length > 0)
    .map((n) => ({
      id: n.id,
      nome: n.nome,
      descricao: n.descricao,
      licoes: n.licoes.map((l) => ({
        // música: o progresso é o dela, feito pela trilha ou pelo menu (PM-01)
        id: l.musicaId ?? l.id,
        href: l.musicaId ? `/musicas/${l.musicaId}?de=trilha` : `/licao/${l.id}`,
        titulo: l.titulo,
        tipo: l.tipo,
        rotuloTipo: ROTULO_TIPO[l.tipo],
        metaPpm: l.metaPpm,
        metaPrecisao: l.metaPrecisao,
        tempoLimiteS: l.tempoLimiteS,
        teclasFoco: l.teclasFoco,
      })),
    }));
  return <PainelAberto niveis={niveis} dono={usuario?.papel === "DONO"} />;
}
