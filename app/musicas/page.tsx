import { MenuMusicas } from "@/components/MenuMusicas";
import { env } from "@/lib/env";
import { usuarioAtual } from "@/server/auth/pagina";
import { menuDeMusicas } from "@/server/services/praticaMusica";

export const metadata = { title: "Músicas" };
export const dynamic = "force-dynamic";

export default async function PaginaMusicas() {
  const sessao = await usuarioAtual();
  const usuario = sessao?.papel === "ALUNO" && !env().CADASTRO_ABERTO ? null : sessao;
  return <MenuMusicas musicas={await menuDeMusicas(usuario)} inicio={usuario?.papel === "ALUNO" ? "/painel" : "/"} dono={usuario?.papel === "DONO"} />;
}
