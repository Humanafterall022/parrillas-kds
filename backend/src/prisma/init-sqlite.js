import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbDir = path.resolve(__dirname, "../../database");
const dbPath = path.join(dbDir, "kandy.db");

mkdirSync(dbDir, { recursive: true });

const db = new DatabaseSync(dbPath);
db.exec(`
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS "Usuario" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "nombre" TEXT NOT NULL,
  "username" TEXT NOT NULL UNIQUE,
  "passwordHash" TEXT NOT NULL,
  "activo" BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS "Rol" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "nombre" TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS "UsuarioRol" (
  "usuarioId" INTEGER NOT NULL,
  "rolId" INTEGER NOT NULL,
  PRIMARY KEY ("usuarioId", "rolId"),
  CONSTRAINT "UsuarioRol_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "UsuarioRol_rolId_fkey" FOREIGN KEY ("rolId") REFERENCES "Rol" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "Mesa" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "numero" INTEGER NOT NULL UNIQUE,
  "estado" TEXT NOT NULL DEFAULT 'LIBRE'
);

CREATE TABLE IF NOT EXISTS "Producto" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "nombre" TEXT NOT NULL,
  "categoria" TEXT NOT NULL,
  "precio" DECIMAL NOT NULL,
  "activo" BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS "Comanda" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "mesaId" INTEGER NOT NULL,
  "estado" TEXT NOT NULL DEFAULT 'PENDIENTE',
  "fechaCreacion" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "ventaId" INTEGER,
  CONSTRAINT "Comanda_mesaId_fkey" FOREIGN KEY ("mesaId") REFERENCES "Mesa" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "Comanda_ventaId_fkey" FOREIGN KEY ("ventaId") REFERENCES "Venta" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "DetalleComanda" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "comandaId" INTEGER NOT NULL,
  "productoId" INTEGER NOT NULL,
  "cantidad" INTEGER NOT NULL,
  "observacion" TEXT,
  "estado" TEXT NOT NULL DEFAULT 'PENDIENTE',
  CONSTRAINT "DetalleComanda_comandaId_fkey" FOREIGN KEY ("comandaId") REFERENCES "Comanda" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "DetalleComanda_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "Producto" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "Auditoria" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "usuarioId" INTEGER,
  "accion" TEXT NOT NULL,
  "motivo" TEXT NOT NULL,
  "fecha" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Auditoria_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "Venta" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "mesaId" INTEGER NOT NULL,
  "total" DECIMAL NOT NULL,
  "metodoPago" TEXT NOT NULL,
  "fecha" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Venta_mesaId_fkey" FOREIGN KEY ("mesaId") REFERENCES "Mesa" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "CierreDiario" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "totalVentas" DECIMAL NOT NULL,
  "totalEntradas" DECIMAL NOT NULL DEFAULT 0,
  "totalSalidas" DECIMAL NOT NULL DEFAULT 0,
  "saldoCaja" DECIMAL NOT NULL DEFAULT 0,
  "operaciones" INTEGER NOT NULL DEFAULT 0,
  "fecha" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "MovimientoCaja" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "tipo" TEXT NOT NULL,
  "concepto" TEXT NOT NULL,
  "monto" DECIMAL NOT NULL,
  "usuarioId" INTEGER,
  "fecha" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MovimientoCaja_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
`);

for (const statement of [
  `ALTER TABLE "CierreDiario" ADD COLUMN "totalEntradas" DECIMAL NOT NULL DEFAULT 0`,
  `ALTER TABLE "CierreDiario" ADD COLUMN "totalSalidas" DECIMAL NOT NULL DEFAULT 0`,
  `ALTER TABLE "CierreDiario" ADD COLUMN "saldoCaja" DECIMAL NOT NULL DEFAULT 0`,
  `ALTER TABLE "CierreDiario" ADD COLUMN "operaciones" INTEGER NOT NULL DEFAULT 0`
]) {
  try {
    db.exec(statement);
  } catch (error) {
    if (!String(error.message).includes("duplicate column")) throw error;
  }
}

db.close();
console.log(`Base SQLite lista en ${dbPath}`);
