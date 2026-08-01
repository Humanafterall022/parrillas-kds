import { prisma } from "../prisma/client.js";
import { emitEvent } from "../sockets/index.js";
import { EVENTS } from "../sockets/events.js";

const OPEN_STATES = ["PENDIENTE", "PREPARANDO", "LISTA"];

export async function facturasActivas() {
  return prisma.comanda.findMany({
    where: { estado: { in: OPEN_STATES } },
    orderBy: { fechaCreacion: "asc" },
    include: { mesa: true, detalles: { include: { producto: true } } }
  });
}

export function totalComanda(comanda) {
  return comanda.detalles.reduce((sum, item) => sum + Number(item.producto.precio) * item.cantidad, 0);
}

export async function cobrar({ comandaId, metodoPago }) {
  if (!["Efectivo", "Yape"].includes(metodoPago)) {
    throw Object.assign(new Error("Metodo de pago no permitido"), { status: 400 });
  }
  const comanda = await prisma.comanda.findUnique({
    where: { id: comandaId },
    include: { mesa: true, detalles: { include: { producto: true } } }
  });
  if (!comanda) throw Object.assign(new Error("Comanda no encontrada"), { status: 404 });
  const total = totalComanda(comanda);

  const venta = await prisma.$transaction(async (tx) => {
    const created = await tx.venta.create({ data: { mesaId: comanda.mesaId, total, metodoPago } });
    await tx.comanda.update({ where: { id: comandaId }, data: { estado: "COBRADA", ventaId: created.id } });
    await tx.mesa.update({ where: { id: comanda.mesaId }, data: { estado: "LIBRE" } });
    return created;
  });

  emitEvent(EVENTS.COBRO_REALIZADO, { venta, comandaId });
  return venta;
}

export async function cierreDiario() {
  const ventas = await prisma.venta.findMany({ orderBy: { fecha: "asc" }, include: { mesa: true } });
  const movimientos = await prisma.movimientoCaja.findMany({ orderBy: { fecha: "asc" } });
  const totalVentas = ventas.reduce((sum, venta) => sum + Number(venta.total), 0);
  const totalEntradas = movimientos.filter((m) => m.tipo === "ENTRADA").reduce((sum, m) => sum + Number(m.monto), 0);
  const totalSalidas = movimientos.filter((m) => m.tipo === "SALIDA").reduce((sum, m) => sum + Number(m.monto), 0);
  const saldoCaja = totalVentas + totalEntradas - totalSalidas;
  const cierre = await prisma.cierreDiario.create({
    data: {
      totalVentas,
      totalEntradas,
      totalSalidas,
      saldoCaja,
      operaciones: ventas.length + movimientos.length
    }
  });
  emitEvent(EVENTS.CIERRE_DIARIO, { cierre, ventas, movimientos });
  return { cierre, ventas, movimientos, totalVentas, totalEntradas, totalSalidas, saldoCaja };
}

export async function cierresDiarios() {
  return prisma.cierreDiario.findMany({ orderBy: { fecha: "desc" }, take: 60 });
}

export async function movimientosCaja() {
  return prisma.movimientoCaja.findMany({ orderBy: { fecha: "desc" }, take: 100, include: { usuario: true } });
}

export async function crearMovimientoCaja({ tipo, concepto, monto, usuarioId }) {
  if (!["ENTRADA", "SALIDA"].includes(tipo)) {
    throw Object.assign(new Error("Tipo de movimiento no permitido"), { status: 400 });
  }
  if (!concepto?.trim()) {
    throw Object.assign(new Error("Ingrese el concepto del movimiento"), { status: 400 });
  }
  const parsedAmount = Number(monto);
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    throw Object.assign(new Error("Ingrese un monto valido"), { status: 400 });
  }
  return prisma.movimientoCaja.create({
    data: {
      tipo,
      concepto: concepto.trim(),
      monto: parsedAmount,
      usuarioId: usuarioId || null
    },
    include: { usuario: true }
  });
}

export async function ventasRealizadas() {
  return prisma.venta.findMany({
    orderBy: { fecha: "desc" },
    take: 100,
    include: {
      mesa: true,
      comandas: {
        include: {
          detalles: {
            include: {
              producto: true
            }
          }
        }
      }
    }
  });
}
