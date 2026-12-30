import { notFound } from "next/navigation";
import { FormMusica } from "@/components/admin/FormMusica";
import type { ModoIngles } from "@/typing-engine";
import { exigirPagina } from "@/server/auth/pagina";
import { ErroDominio } from "@/server/http/erros";
import { obterMusica } from "@/server/services/musicas";
import { opcoesDeNivel } from "@/server/services/opcoesForm";

export const metadata = { title: "Editar música" };

export default async function EditarMusica({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string }> }) {
  await exigirPagina("DONO");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [m, niveis, q] = await Promise.all([
    obterMusica(id).catch((e: unknown) => {
      if (e instanceof ErroDominio && e.codigo === "NAO_ENCONTRADO") notFound();
      throw e;
    }),
    opcoesDeNivel(),
    searchParams,
  ]);
  return (
    <>
      {q.salvo && (
        <div className="aviso aviso--sucesso" role="status" style={{ marginBottom: 20 }}>
          {q.salvo === "publicar" ? "Música cadastrada e publicada." : "Música salva como rascunho."}
        </div>
      )}
      <FormMusica
        key={`${m.id}:${m.atualizadoEm.getTime()}`}
        niveis={niveis}
        musica={{ id: m.id, status: m.status }}
        inicial={{
          titulo: m.titulo,
          artista: m.artista,
          genero: m.genero,
          dificuldade: m.dificuldade,
          idioma: m.idioma,
          linhas: m.linhas.map((l) => ({
            texto: l.texto,
            traducao: l.traducao ?? "",
            vocabulario: l.vocabulos.map(({ termo, significado }) => ({ termo, significado })),
          })),
          semAcento: m.semAcento,
          pularRefrao: m.pularRefrao,
          modos: (m.idioma === "EN" ? m.modos : ["INGLES", "VER", "DIGITAR"]) as ModoIngles[],
          metaPpm: m.metaPpm,
          metaPrecisao: m.metaPrecisao,
          noMenu: m.noMenu,
          menuLiberaAposNivelId: m.menuLiberaAposNivelId,
          nivelId: m.naTrilha ? (m.licao?.nivelId ?? null) : null,
          ordem: m.licao?.ordem ?? 1,
          direitos: m.direitosConfirmadosEm !== null,
        }}
      />
    </>
  );
}
