import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Nunito, Space_Grotesk } from "next/font/google";
import { connection } from "next/server";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-space-grotesk", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Teclar", template: "%s · Teclar" },
  description: "Treino de digitação por níveis.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection(); // o nonce da CSP (proxy.ts) exige renderização por requisição
  return (
    <html lang="pt-BR" className={`${inter.variable} ${grotesk.variable} ${mono.variable} ${nunito.variable}`}>
      <body>
        <a href="#conteudo" className="pular-conteudo">
          Pular para o conteúdo
        </a>
        {children}
      </body>
    </html>
  );
}
