import { Suspense } from "react";
import { FormAuth } from "@/components/FormAuth";
import { env } from "@/lib/env";

export const metadata = { title: "Entrar" };
export const dynamic = "force-dynamic";

export default function Pagina() {
  return (
    <Suspense>
      <FormAuth modo="entrar" cadastroAberto={env().CADASTRO_ABERTO} />
    </Suspense>
  );
}
