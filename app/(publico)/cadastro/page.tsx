import { Suspense } from "react";
import Link from "next/link";
import { env } from "@/lib/env";
import { FormAuth } from "@/components/FormAuth";

export const metadata = { title: "Criar conta" };
export const dynamic = "force-dynamic";

export default function Pagina() {
  if (!env().CADASTRO_ABERTO) {
    return (
      <div className="cartao">
        <h1>Cadastro fechado</h1>
        <p>Você não precisa de conta para praticar: todas as lições estão abertas.</p>
        <Link className="botao" href="/">
          Ver lições
        </Link>
      </div>
    );
  }
  return (
    <Suspense>
      <FormAuth modo="cadastro" />
    </Suspense>
  );
}
