import { Suspense } from "react";
import { FormAuth } from "@/components/FormAuth";

export const metadata = { title: "Nova senha" };

export default function Pagina() {
  return (
    <Suspense>
      <FormAuth modo="redefinir" />
    </Suspense>
  );
}
