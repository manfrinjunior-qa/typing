import { notFound, redirect } from "next/navigation";
import { FormLicao } from "@/components/admin/FormLicao";
import { exigirPagina } from "@/server/auth/pagina";
import { db } from "@/server/db";
import { opcoesDeNivel } from "@/server/services/opcoesForm";

export const metadata = { title: "Editar lição" };

export default async function EditarLicao({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ salvo?: string }>;
}) {
  await exigirPagina("DONO");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [licao, niveis, q] = await Promise.all([
    db.licao.findUnique({ where: { id }, include: { _count: { select: { tentativas: true } } } }),
    opcoesDeNivel(),
    searchParams,
  ]);
  if (!licao) notFound();
  if (licao.musicaId || licao.tipo === "MUSICA") redirect(`/admin/musicas/${licao.musicaId}`);

  return (
    <>
      {q.salvo && (
        <div className="aviso aviso--sucesso" role="status" style={{ marginBottom: 20 }}>
          {q.salvo === "publicar" ? "Lição criada e publicada." : "Lição salva como rascunho."}
        </div>
      )}
      <FormLicao
        // remonta o formulário quando a versão salva muda
        key={`${licao.id}:${licao.atualizadoEm.getTime()}`}
        niveis={niveis}
        licao={{ id: licao.id, status: licao.status, versao: licao.versao, tentativas: licao._count.tentativas }}
        inicial={{
          titulo: licao.titulo,
          nivelId: licao.nivelId,
          ordem: licao.ordem,
          tipo: licao.tipo,
          conteudo: licao.conteudo,
          teclasFoco: licao.teclasFoco,
          metaPpm: licao.metaPpm,
          metaPrecisao: licao.metaPrecisao,
          tempoLimiteS: licao.tempoLimiteS,
          exigeAnterior: licao.exigeAnterior,
          mostraTeclado: licao.mostraTeclado,
          permiteBackspace: licao.permiteBackspace,
        }}
      />
    </>
  );
}
