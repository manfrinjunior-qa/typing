"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { api, FalhaApi } from "@/lib/api";
import { Campo } from "./Campo";

type Modo = "entrar" | "cadastro" | "recuperar" | "redefinir";

/** Só aceita caminhos internos para evitar redirecionamento aberto. */
function destinoSeguro(volta: string | null, padrao: string): string {
  return volta && volta.startsWith("/") && !volta.startsWith("//") ? volta : padrao;
}

export function FormAuth({ modo, cadastroAberto = false }: { modo: Modo; cadastroAberto?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [sucesso, setSucesso] = useState<string | null>(null);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const dados = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setEnviando(true);
    setErro(null);
    setCampos({});
    try {
      if (modo === "entrar" || modo === "cadastro") {
        const r = await api<{ destino: string }>(modo === "entrar" ? "/api/auth/entrar" : "/api/auth/cadastro", { body: dados });
        router.replace(modo === "entrar" ? destinoSeguro(params.get("volta"), r.destino) : r.destino);
        router.refresh();
        return;
      }
      if (modo === "recuperar") {
        const r = await api<{ mensagem: string }>("/api/auth/recuperar", { body: dados });
        setSucesso(r.mensagem);
      } else {
        if (dados.senha !== dados.confirmacao) {
          setCampos({ confirmacao: "As senhas não conferem." });
          return;
        }
        await api("/api/auth/redefinir", { body: { token: params.get("token") ?? "", senha: dados.senha } });
        setSucesso("Senha alterada. Entre com a nova senha.");
      }
    } catch (falha) {
      if (falha instanceof FalhaApi) {
        setErro(falha.erro.mensagem);
        setCampos(falha.erro.campos);
      } else setErro("Ocorreu um erro inesperado.");
    } finally {
      setEnviando(false);
    }
  }

  const titulo = { entrar: "Entrar", cadastro: "Criar conta", recuperar: "Recuperar senha", redefinir: "Nova senha" }[modo];

  return (
    <form className="cartao" onSubmit={enviar} noValidate>
      <h1>{titulo}</h1>
      {modo === "recuperar" && !sucesso && <p>Informe seu e-mail. Se ele estiver cadastrado, enviaremos um link para criar uma nova senha.</p>}
      {erro && (
        <div className="aviso aviso--erro" role="alert">
          {erro}
          {modo === "cadastro" && erro.includes("recupere") && (
            <>
              {" "}
              <Link href="/recuperar-senha">Recuperar senha</Link>
            </>
          )}
        </div>
      )}
      {sucesso ? (
        <>
          <div className="aviso aviso--sucesso" role="status">
            {sucesso}
          </div>
          <Link className="botao botao--primario" href="/entrar">
            Ir para o login
          </Link>
        </>
      ) : (
        <>
          {modo === "cadastro" && (
            <Campo rotulo="Nome" erro={campos.nome}>
              {(p) => <input {...p} className="entrada" name="nome" autoComplete="name" required minLength={2} maxLength={80} />}
            </Campo>
          )}
          {modo !== "redefinir" && (
            <Campo rotulo="E-mail" erro={campos.email}>
              {(p) => <input {...p} className="entrada" name="email" type="email" autoComplete="email" required />}
            </Campo>
          )}
          {modo !== "recuperar" && (
            <Campo
              rotulo={modo === "redefinir" ? "Nova senha" : "Senha"}
              erro={campos.senha}
              ajuda={modo === "entrar" ? undefined : "Mínimo de 8 caracteres."}
            >
              {(p) => (
                <input
                  {...p}
                  className="entrada"
                  name="senha"
                  type="password"
                  autoComplete={modo === "entrar" ? "current-password" : "new-password"}
                  required
                  minLength={modo === "entrar" ? 1 : 8}
                />
              )}
            </Campo>
          )}
          {modo === "redefinir" && (
            <Campo rotulo="Confirme a nova senha" erro={campos.confirmacao ?? campos.token}>
              {(p) => <input {...p} className="entrada" name="confirmacao" type="password" autoComplete="new-password" required />}
            </Campo>
          )}
          <button className="botao botao--primario botao--bloco" type="submit" disabled={enviando}>
            {enviando ? "Enviando…" : { entrar: "Entrar", cadastro: "Criar conta", recuperar: "Enviar link", redefinir: "Salvar nova senha" }[modo]}
          </button>
        </>
      )}
      <div className="auth__rodape">
        {modo === "entrar" && (
          <>
            <Link href="/recuperar-senha">Esqueci minha senha</Link>
            {cadastroAberto && (
              <>
                {" "}
                · <Link href="/cadastro">Criar conta</Link>
              </>
            )}
          </>
        )}
        {modo === "cadastro" && (
          <>
            Já tem conta? <Link href="/entrar">Entrar</Link>
          </>
        )}
        {(modo === "recuperar" || modo === "redefinir") && !sucesso && <Link href="/entrar">Voltar ao login</Link>}
      </div>
    </form>
  );
}
