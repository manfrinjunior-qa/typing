/**
 * Seed (T009). Idempotente: rodar várias vezes não duplica nada.
 *
 *   npm run seed               → cria o primeiro DONO (SEED_DONO_*) e os 6 níveis, sem lições
 *   npm run seed -- --exemplo  → também cria lições de exemplo publicadas (para demonstração)
 *
 * O conteúdo definitivo das lições vem do dono da plataforma (spec 10.4).
 */
import "dotenv/config";
import { db } from "../src/server/db";
import { gerarHashSenha } from "../src/server/auth/senha";
import { validarConteudo } from "../src/keyboard/caracteres";
import type { TipoLicao } from "../src/generated/prisma/enums";

type LicaoSeed = {
  titulo: string;
  tipo: TipoLicao;
  conteudo: string;
  teclasFoco?: string[];
  metaPpm: number;
  metaPrecisao: number;
  tempoLimiteS?: number;
  permiteBackspace?: boolean;
};

const NIVEIS: Array<{ nome: string; descricao: string; licoes: LicaoSeed[] }> = [
  {
    nome: "Fileira base",
    descricao: "A S D F G H J K L Ç",
    licoes: [
      { titulo: "Teclas F e J", tipo: "TECLAS", conteudo: "fff jjj fjf jfj ffj jjf fjfj jfjf", teclasFoco: ["f", "j"], metaPpm: 10, metaPrecisao: 90 },
      { titulo: "Teclas D e K", tipo: "TECLAS", conteudo: "ddd kkk dkd kdk fdk jkd dfjk kjfd", teclasFoco: ["d", "k"], metaPpm: 12, metaPrecisao: 90 },
      { titulo: "Teclas S e L", tipo: "TECLAS", conteudo: "sss lll sls lsl sdl kls slkd dlks", teclasFoco: ["s", "l"], metaPpm: 12, metaPrecisao: 90 },
      { titulo: "Teclas A e Ç", tipo: "TECLAS", conteudo: "aaa ççç aça çaç asç lça açsl çlas", teclasFoco: ["a", "ç"], metaPpm: 12, metaPrecisao: 90 },
      { titulo: "Palavras da fileira base", tipo: "PALAVRAS", conteudo: "sala falsa asa jaja fada salada\n\nlaje gala saga falha alfa jaca", teclasFoco: ["a", "s", "d", "f", "g", "h", "j", "k", "l"], metaPpm: 15, metaPrecisao: 92 },
    ],
  },
  {
    nome: "Fileira superior",
    descricao: "Q W E R T Y U I O P",
    licoes: [
      { titulo: "Teclas E e I", tipo: "TECLAS", conteudo: "eee iii eie iei dei kik sei lei", teclasFoco: ["e", "i"], metaPpm: 15, metaPrecisao: 92 },
      { titulo: "Teclas R e U", tipo: "TECLAS", conteudo: "rrr uuu rur uru rua sur ruge furo", teclasFoco: ["r", "u"], metaPpm: 15, metaPrecisao: 92 },
      { titulo: "Palavras da fileira superior", tipo: "PALAVRAS", conteudo: "pato rio tela quero porta sete rua\n\nfruta prato pipoca torre leite tipo", teclasFoco: ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"], metaPpm: 18, metaPrecisao: 93 },
    ],
  },
  {
    nome: "Fileira inferior",
    descricao: "Z X C V B N M",
    licoes: [
      { titulo: "Teclas Z e X", tipo: "TECLAS", conteudo: "zzz xxx zxz xzx zaz xax zxa axz", teclasFoco: ["z", "x"], metaPpm: 18, metaPrecisao: 93 },
      { titulo: "Teclas C e V", tipo: "TECLAS", conteudo: "ccc vvv cvc vcv cava vaca cove vice", teclasFoco: ["c", "v"], metaPpm: 18, metaPrecisao: 93 },
      { titulo: "Teclas B, N e M", tipo: "TECLAS", conteudo: "bbb nnn mmm bnm mnb bom mano nome bem", teclasFoco: ["b", "n", "m"], metaPpm: 18, metaPrecisao: 93 },
      { titulo: "Palavras com a fileira inferior", tipo: "PALAVRAS", conteudo: "a vaca zangada comeu o capim verde na beira do vale e o boi manso cochilou na sombra da cerca.", teclasFoco: ["z", "x", "c", "v", "b", "n", "m"], metaPpm: 25, metaPrecisao: 95 },
    ],
  },
  {
    nome: "Números e símbolos",
    descricao: "1 2 3 … ! ? @ #",
    licoes: [
      { titulo: "Números", tipo: "TECLAS", conteudo: "123 456 789 100 2026 15 30 48 72 1990", teclasFoco: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"], metaPpm: 15, metaPrecisao: 90 },
      { titulo: "Pontuação", tipo: "FRASES", conteudo: "Oi! Tudo bem? Sim, tudo certo; e você: vai sair hoje?", metaPpm: 20, metaPrecisao: 92 },
    ],
  },
  {
    nome: "Palavras e frases",
    descricao: "Acentos, maiúsculas e frases completas",
    licoes: [
      { titulo: "Acentos", tipo: "PALAVRAS", conteudo: "café pão maçã você avó também é está ação lição", metaPpm: 20, metaPrecisao: 92 },
      { titulo: "Frases curtas", tipo: "FRASES", conteudo: "O sol nasceu cedo hoje. A feira da praça abre às oito.\n\nLeve o guarda-chuva, pois o céu está cinzento.", metaPpm: 25, metaPrecisao: 94 },
    ],
  },
  {
    nome: "Textos e velocidade",
    descricao: "Parágrafos e desafios de tempo",
    licoes: [
      {
        titulo: "Texto livre",
        tipo: "TEXTO_LIVRE",
        conteudo:
          "Digitar bem é uma questão de prática constante. Mantenha os dedos na fileira base, olhe para a tela e não para o teclado, e prefira a precisão à pressa: a velocidade chega com o tempo.",
        metaPpm: 30,
        metaPrecisao: 95,
        permiteBackspace: true,
      },
      {
        titulo: "Desafio de 1 minuto",
        tipo: "DESAFIO_TEMPO",
        conteudo: "quem digita todos os dias ganha ritmo e confiança no teclado",
        metaPpm: 35,
        metaPrecisao: 94,
        tempoLimiteS: 60,
      },
    ],
  },
];

async function main() {
  const exemplo = process.argv.includes("--exemplo");
  const email = process.env.SEED_DONO_EMAIL?.trim().toLowerCase();
  const senha = process.env.SEED_DONO_SENHA;
  if (!email || !senha || senha.length < 8) {
    throw new Error("Defina SEED_DONO_EMAIL e SEED_DONO_SENHA (mínimo de 8 caracteres) no .env");
  }

  const dono = await db.usuario.findUnique({ where: { email } });
  const donoId =
    dono?.id ??
    (
      await db.usuario.create({
        data: { email, nome: process.env.SEED_DONO_NOME ?? "Dono", senhaHash: await gerarHashSenha(senha), papel: "DONO" },
      })
    ).id;
  console.log(dono ? `DONO já existia: ${email}` : `DONO criado: ${email}`);

  for (const [i, n] of NIVEIS.entries()) {
    const ordem = i + 1;
    const nivel =
      (await db.nivel.findFirst({ where: { ordem, arquivadoEm: null } })) ??
      (await db.nivel.create({ data: { nome: n.nome, descricao: n.descricao, ordem } }));
    if (!exemplo) continue;

    for (const [j, l] of n.licoes.entries()) {
      const posicao = j + 1;
      const existe = await db.licao.findFirst({ where: { nivelId: nivel.id, ordem: posicao, status: { not: "ARQUIVADA" } } });
      if (existe) continue;
      const v = validarConteudo(l.conteudo);
      if (!v.ok) throw new Error(`Conteúdo inválido na lição "${l.titulo}": ${JSON.stringify(v)}`);
      const criada = await db.licao.create({
        data: {
          nivelId: nivel.id,
          ordem: posicao,
          titulo: l.titulo,
          tipo: l.tipo,
          conteudo: l.conteudo,
          teclasFoco: l.teclasFoco ?? [],
          metaPpm: l.metaPpm,
          metaPrecisao: l.metaPrecisao,
          tempoLimiteS: l.tempoLimiteS ?? null,
          permiteBackspace: l.permiteBackspace ?? false,
          status: "PUBLICADA",
        },
      });
      await db.auditoriaConteudo.create({ data: { usuarioId: donoId, entidade: "Licao", entidadeId: criada.id, acao: "criar" } });
    }
  }
  console.log(exemplo ? "Níveis e lições de exemplo prontos." : "Níveis prontos (sem lições). Use --exemplo para lições de demonstração.");
}

main()
  .then(() => db.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await db.$disconnect();
    process.exit(1);
  });
