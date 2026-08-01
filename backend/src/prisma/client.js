import { PrismaClient } from "@prisma/client";

export const prisma = globalThis.__kandyPrisma || new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalThis.__kandyPrisma = prisma;
}
