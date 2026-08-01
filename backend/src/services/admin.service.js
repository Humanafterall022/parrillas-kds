import bcrypt from "bcrypt";
import { prisma } from "../prisma/client.js";

export async function listUsuarios() {
  return prisma.usuario.findMany({
    orderBy: { nombre: "asc" },
    include: { roles: { include: { rol: true } } }
  });
}

export async function saveUsuario(data) {
  const payload = {
    nombre: data.nombre,
    username: data.username,
    activo: data.activo !== false
  };
  if (data.password) payload.passwordHash = await bcrypt.hash(data.password, 10);

  const usuario = data.id
    ? await prisma.usuario.update({ where: { id: data.id }, data: payload })
    : await prisma.usuario.create({ data: { ...payload, passwordHash: payload.passwordHash || await bcrypt.hash("123456", 10) } });

  await prisma.usuarioRol.deleteMany({ where: { usuarioId: usuario.id } });
  const roles = await prisma.rol.findMany({ where: { nombre: { in: data.roles || [] } } });
  for (const rol of roles) {
    await prisma.usuarioRol.create({ data: { usuarioId: usuario.id, rolId: rol.id } });
  }
  return usuario;
}

export async function auditoria() {
  return prisma.auditoria.findMany({ orderBy: { fecha: "desc" }, take: 100, include: { usuario: true } });
}

export async function ventasMensuales() {
  const ventas = await prisma.venta.findMany();
  const buckets = new Map();
  for (const venta of ventas) {
    const key = venta.fecha.toISOString().slice(0, 7);
    buckets.set(key, (buckets.get(key) || 0) + Number(venta.total));
  }
  return [...buckets.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([mes, total]) => ({ mes, total }));
}

export async function productosMasPopulares() {
  const result = await prisma.detalleComanda.groupBy({
    by: ['productoId'],
    _sum: {
      cantidad: true
    },
    where: {
      comanda: {
        estado: 'COBRADA'
      }
    },
    orderBy: {
      _sum: {
        cantidad: 'desc'
      }
    },
    take: 5
  });

  const popularProducts = await Promise.all(
    result.map(async (item) => {
      const producto = await prisma.producto.findUnique({
        where: { id: item.productoId }
      });
      return {
        id: item.productoId,
        nombre: producto ? producto.nombre : `Producto #${item.productoId}`,
        categoria: producto ? producto.categoria : 'Desconocido',
        cantidad: item._sum.cantidad || 0
      };
    })
  );

  return popularProducts;
}

export async function deleteUsuario(id) {
  return prisma.usuario.delete({ where: { id } });
}

