"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { sincronizarPendentes } from "@/lib/filaTentativas";

/** Reenvia tentativas pendentes ao abrir uma página e quando a conexão volta (AC-022). */
export function SincronizadorFila() {
  const router = useRouter();
  useEffect(() => {
    const sincronizar = () =>
      void sincronizarPendentes().then((n) => {
        if (n > 0) router.refresh();
      });
    sincronizar();
    window.addEventListener("online", sincronizar);
    return () => window.removeEventListener("online", sincronizar);
  }, [router]);
  return null;
}
