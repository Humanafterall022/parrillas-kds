import { prisma } from "../prisma/client.js";

export function assertMotivo(motivo, mensaje = "Motivo obligatorio") {
  if (!motivo || !String(motivo).trim()) {
    throw Object.assign(new Error(mensaje), { status: 400 });
  }
}

export async function audit({ usuarioId, accion, motivo }) {
  assertMotivo(motivo);
  return prisma.auditoria.create({
    data: { usuarioId: usuarioId || null, accion, motivo: motivo.trim() }
  });
}
