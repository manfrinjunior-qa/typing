import { Suspense } from "react";
import { FormAuth } from "@/components/FormAuth";

export const metadata = { title: "Entrar" };

export default function Pagina() {
  return (
    <Suspense>
      <FormAuth modo="entrar" />
    </Suspense>
  );
}
