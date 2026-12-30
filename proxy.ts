import { NextResponse, type NextRequest } from "next/server";

const PROTEGIDAS = /^\/(painel|resultado|admin)(\/|$)/;

/** CSP com nonce por requisição: um script injetado na página não executa (RNF-01). */
function montarCsp(nonce: string): string {
  const dev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    // atributos style="" do React não aceitam nonce
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${dev ? " ws: wss:" : ""}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}

/**
 * Redireciona cedo para o login quem não tem cookie de sessão e aplica a CSP.
 * A validação de verdade (sessão válida, papel) acontece no servidor, em cada página e rota.
 */
export function proxy(req: NextRequest) {
  if (PROTEGIDAS.test(req.nextUrl.pathname) && !req.cookies.has("teclar_sessao")) {
    const url = new URL("/entrar", req.url);
    url.searchParams.set("volta", req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  const csp = montarCsp(Buffer.from(crypto.randomUUID()).toString("base64"));
  // O Next lê o nonce deste cabeçalho e o aplica aos próprios scripts.
  const headers = new Headers(req.headers);
  headers.set("Content-Security-Policy", csp);
  const resposta = NextResponse.next({ request: { headers } });
  resposta.headers.set("Content-Security-Policy", csp);
  return resposta;
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
