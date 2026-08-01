import bcrypt from "bcrypt";
import { prisma } from "./client.js";

const roles = ["MESERO", "COCINA", "CAJA", "ADMIN"];
const productos = [
  ["Pollo a la brasa 1/4", "Brasas", 18],
  ["Pollo a la brasa 1/2", "Brasas", 34],
  ["Parrilla personal", "Parrillas", 32],
  ["Anticucho", "Parrillas", 16],
  ["Chuleta", "Parrillas", 28],
  ["Papas fritas", "Guarniciones", 8],
  ["Ensalada fresca", "Guarniciones", 7],
  ["Gaseosa personal", "Bebidas", 5],
  ["Chicha morada", "Bebidas", 6]
];

async function main() {
  for (const nombre of roles) {
    await prisma.rol.upsert({ where: { nombre }, update: {}, create: { nombre } });
  }

  for (let numero = 1; numero <= 12; numero += 1) {
    await prisma.mesa.upsert({ where: { numero }, update: {}, create: { numero } });
  }

  for (const [nombre, categoria, precio] of productos) {
    const found = await prisma.producto.findFirst({ where: { nombre } });
    if (!found) await prisma.producto.create({ data: { nombre, categoria, precio } });
  }

  const passwordHash = await bcrypt.hash("admin123", 10);
  const admin = await prisma.usuario.upsert({
    where: { username: "admin" },
    update: {},
    create: { nombre: "Administrador", username: "admin", passwordHash }
  });

  const allRoles = await prisma.rol.findMany();
  for (const rol of allRoles) {
    await prisma.usuarioRol.upsert({
      where: { usuarioId_rolId: { usuarioId: admin.id, rolId: rol.id } },
      update: {},
      create: { usuarioId: admin.id, rolId: rol.id }
    });
  }
}

main()
  .then(() => console.log("Datos iniciales listos. Usuario: admin / admin123"))
  .finally(() => prisma.$disconnect());
