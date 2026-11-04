import { redirect } from "next/navigation";
import { usuarioAtual } from "@/server/auth/pagina";
import { destinoPorPapel } from "@/server/services/auth";

export default async function Inicio() {
  const usuario = await usuarioAtual();
  redirect(usuario ? destinoPorPapel(usuario.papel) : "/entrar");
}
