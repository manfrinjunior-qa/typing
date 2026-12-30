import { FormMusica } from "@/components/admin/FormMusica";
import { exigirPagina } from "@/server/auth/pagina";
import { opcoesDeNivel } from "@/server/services/opcoesForm";

export const metadata = { title: "Cadastrar música" };

export default async function NovaMusica() {
  await exigirPagina("DONO");
  return (
    <FormMusica
      niveis={await opcoesDeNivel()}
      inicial={{
        titulo: "",
        artista: "",
        genero: "Pop",
        dificuldade: "FACIL",
        idioma: "PT",
        linhas: [],
        semAcento: false,
        pularRefrao: false,
        modos: ["INGLES", "VER", "DIGITAR"],
        metaPpm: 20,
        metaPrecisao: 90,
        noMenu: true,
        menuLiberaAposNivelId: null,
        nivelId: null,
        ordem: 1,
        direitos: false,
      }}
    />
  );
}
