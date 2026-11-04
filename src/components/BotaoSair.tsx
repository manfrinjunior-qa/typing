"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function BotaoSair({ className = "botao botao--fantasma botao--pequeno" }: { className?: string }) {
  const router = useRouter();
  const [saindo, setSaindo] = useState(false);
  return (
    <button
      type="button"
      className={className}
      disabled={saindo}
      onClick={async () => {
        setSaindo(true);
        await fetch("/api/auth/sair", { method: "POST" }).catch(() => {});
        router.replace("/entrar");
        router.refresh();
      }}
    >
      Sair
    </button>
  );
}
