import { Suspense } from "react";
import { FormAuth } from "@/components/FormAuth";

export const metadata = { title: "Recuperar senha" };

export default function Pagina() {
  return (
    <Suspense>
      <FormAuth modo="recuperar" />
    </Suspense>
  );
}
