import { NextResponse, type NextRequest } from "next/server";

/**
 * Redireciona cedo para o login quem não tem cookie de sessão.
 * A validação de verdade (sessão válida, papel) acontece no servidor, em cada página e rota.
 */
export function proxy(req: NextRequest) {
  if (!req.cookies.has("teclar_sessao")) {
    const url = new URL("/entrar", req.url);
    url.searchParams.set("volta", req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/painel/:path*", "/licao/:path*", "/resultado/:path*", "/admin/:path*"],
};
