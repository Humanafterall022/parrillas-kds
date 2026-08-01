import { prisma } from "../prisma/client.js";
import { audit, assertMotivo } from "./audit.service.js";
import { emitEvent } from "../sockets/index.js";
import { EVENTS } from "../sockets/events.js";

const OPEN_STATES = ["PENDIENTE", "PREPARANDO", "LISTA"];

export async function getMesas() {
  return prisma.mesa.findMany({
    orderBy: { numero: "asc" },
    include: {
      comandas: {
        where: { estado: { in: OPEN_STATES } },
        include: { detalles: { include: { producto: true } } }
      }
    }
  });
}

export async function createMesa() {
  const last = await prisma.mesa.findFirst({ orderBy: { numero: "desc" } });
  return prisma.mesa.create({ data: { numero: (last?.numero || 0) + 1 } });
}

export async function deleteMesa(id) {
  const open = await prisma.comanda.findFirst({ where: { mesaId: id, estado: { in: OPEN_STATES } } });
  if (open) throw Object.assign(new Error("No se puede eliminar una mesa con comanda abierta"), { status: 400 });
  return prisma.mesa.delete({ where: { id } });
}

export async function listProductos() {
  return prisma.producto.findMany({ where: { activo: true }, orderBy: [{ categoria: "asc" }, { nombre: "asc" }] });
}

export async function createProducto({ nombre, categoria, precio }) {
  if (!nombre?.trim() || !categoria?.trim()) {
    throw Object.assign(new Error("Nombre y categoria son obligatorios"), { status: 400 });
  }
  const parsedPrice = Number(precio);
  if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
    throw Object.assign(new Error("Ingrese un precio valido"), { status: 400 });
  }
  return prisma.producto.create({
    data: {
      nombre: nombre.trim(),
      categoria: categoria.trim(),
      precio: parsedPrice,
      activo: true
    }
  });
}

export async function updateProducto(id, { nombre, categoria, precio, activo }) {
  if (!nombre?.trim() || !categoria?.trim()) {
    throw Object.assign(new Error("Nombre y categoria son obligatorios"), { status: 400 });
  }
  const parsedPrice = Number(precio);
  if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
    throw Object.assign(new Error("Ingrese un precio valido"), { status: 400 });
  }
  return prisma.producto.update({
    where: { id },
    data: {
      nombre: nombre.trim(),
      categoria: categoria.trim(),
      precio: parsedPrice,
      activo: activo !== false
    }
  });
}

export async function deleteProducto(id) {
  const used = await prisma.detalleComanda.findFirst({ where: { productoId: id } });
  if (used) return prisma.producto.update({ where: { id }, data: { activo: false } });
  return prisma.producto.delete({ where: { id } });
}

export async function getComandasActivas() {
  return prisma.comanda.findMany({
    where: { estado: { in: OPEN_STATES } },
    orderBy: { fechaCreacion: "asc" },
    include: { mesa: true, detalles: { include: { producto: true } } }
  });
}

export async function upsertComanda({ mesaId, items, motivoAdicion, usuarioId }) {
  if (!items?.length) throw Object.assign(new Error("Agregue productos a la comanda"), { status: 400 });

  const open = await prisma.comanda.findFirst({
    where: { mesaId, estado: { in: OPEN_STATES } },
    include: { detalles: true }
  });
  if (open) assertMotivo(motivoAdicion, "Ingrese motivo de adicion para la comanda abierta");

  const comanda = await prisma.$transaction(async (tx) => {
    const base = open || await tx.comanda.create({ data: { mesaId, estado: "PENDIENTE" } });
    await tx.mesa.update({ where: { id: mesaId }, data: { estado: "OCUPADA" } });

    for (const item of items) {
      const current = await tx.detalleComanda.findFirst({
        where: { comandaId: base.id, productoId: item.productoId, observacion: item.observacion || null }
      });
      if (current) {
        await tx.detalleComanda.update({
          where: { id: current.id },
          data: { cantidad: current.cantidad + Number(item.cantidad || 1) }
        });
      } else {
        await tx.detalleComanda.create({
          data: {
            comandaId: base.id,
            productoId: item.productoId,
            cantidad: Number(item.cantidad || 1),
            observacion: item.observacion || null
          }
        });
      }
    }

    return tx.comanda.findUnique({
      where: { id: base.id },
      include: { mesa: true, detalles: { include: { producto: true } } }
    });
  });

  if (open) await audit({ usuarioId, accion: "PRODUCTO_AGREGADO", motivo: motivoAdicion });
  emitEvent(open ? EVENTS.PRODUCTO_AGREGADO : EVENTS.NUEVA_COMANDA, comanda);
  return comanda;
}

export async function updateDetalle({ detalleId, cantidad, motivo, usuarioId }) {
  const detalle = await prisma.detalleComanda.findUnique({ where: { id: detalleId } });
  if (!detalle) throw Object.assign(new Error("Detalle no encontrado"), { status: 404 });
  if (cantidad < detalle.cantidad) await audit({ usuarioId, accion: "REDUCCION_PRODUCTO", motivo });
  if (cantidad <= 0) return removeDetalle({ detalleId, motivo, usuarioId });

  const updated = await prisma.detalleComanda.update({ where: { id: detalleId }, data: { cantidad } });
  emitEvent(EVENTS.PRODUCTO_AGREGADO, updated);
  return updated;
}

export async function removeDetalle({ detalleId, motivo, usuarioId }) {
  assertMotivo(motivo, "Ingrese motivo para eliminar el producto");
  await audit({ usuarioId, accion: "PRODUCTO_ELIMINADO", motivo });
  const deleted = await prisma.detalleComanda.delete({ where: { id: detalleId } });
  emitEvent(EVENTS.PRODUCTO_ELIMINADO, deleted);
  return deleted;
}

export async function changeEstado({ comandaId, estado }) {
  const comanda = await prisma.comanda.update({
    where: { id: comandaId },
    data: { estado },
    include: { mesa: true, detalles: { include: { producto: true } } }
  });
  emitEvent(EVENTS.CAMBIO_ESTADO, comanda);
  return comanda;
}
