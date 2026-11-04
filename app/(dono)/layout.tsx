import Link from "next/link";
import { BotaoSair } from "@/components/BotaoSair";
import { Marca } from "@/components/Icone";
import { MenuAdmin } from "@/components/MenuAdmin";
import { exigirPagina } from "@/server/auth/pagina";

export default async function LayoutDono({ children }: { children: React.ReactNode }) {
  const usuario = await exigirPagina("DONO");
  return (
    <div className="admin">
      <aside className="admin__lateral">
        <Link href="/admin" className="marca" aria-label="Teclar, administração">
          <Marca sub="Administração" />
        </Link>
        <MenuAdmin />
        <div className="admin__lateral-rodape">
          <div className="admin__usuario">
            Conectado como
            <br />
            <strong>{usuario.nome}</strong>
          </div>
          <BotaoSair className="botao botao--bloco" />
        </div>
      </aside>
      <main id="conteudo" className="admin__principal">
        {children}
      </main>
    </div>
  );
}
