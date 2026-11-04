import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/** Cliente Prisma único por processo (evita esgotar conexões no hot reload). */
const global = globalThis as unknown as { prisma?: PrismaClient };

function criar(): PrismaClient {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

export const db: PrismaClient = global.prisma ?? criar();
if (process.env.NODE_ENV !== "production") global.prisma = db;
