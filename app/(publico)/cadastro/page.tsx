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
        <h1>Cadastro por convite</h1>
        <p>No momento, novas contas são criadas pelo responsável pela plataforma.</p>
        <Link className="botao" href="/entrar">
          Voltar ao login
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
