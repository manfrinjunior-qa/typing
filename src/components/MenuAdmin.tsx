"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITENS = [
  { href: "/admin", rotulo: "Visão geral", exato: true },
  { href: "/admin/niveis", rotulo: "Níveis" },
  { href: "/admin/licoes", rotulo: "Lições" },
  { href: "/admin/musicas", rotulo: "Músicas" },
  { href: "/admin/alunos", rotulo: "Alunos" },
];

export function MenuAdmin() {
  const caminho = usePathname();
  return (
    <nav aria-label="Administração">
      <ul className="admin__menu">
        {ITENS.map((i) => {
          const ativo = i.exato ? caminho === i.href : caminho.startsWith(i.href);
          return (
            <li key={i.href}>
              <Link href={i.href} aria-current={ativo ? "page" : undefined}>
                {i.rotulo}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
