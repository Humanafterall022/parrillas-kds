import { prisma } from "./client.js";

async function main() {
  console.log("==========================================");
  echoCyan(" Reiniciando base de datos para pruebas...");
  console.log("==========================================");

  try {
    // 1. Eliminar detalles de comandas
    const deletedDetalles = await prisma.detalleComanda.deleteMany({});
    console.log(`[+] Detalles de comanda eliminados: ${deletedDetalles.count}`);

    // 2. Eliminar comandas
    const deletedComandas = await prisma.comanda.deleteMany({});
    console.log(`[+] Comandas eliminadas: ${deletedComandas.count}`);

    // 3. Eliminar ventas
    const deletedVentas = await prisma.venta.deleteMany({});
    console.log(`[+] Ventas eliminadas: ${deletedVentas.count}`);

    // 4. Eliminar movimientos de caja (entradas y salidas)
    const deletedMovimientos = await prisma.movimientoCaja.deleteMany({});
    console.log(`[+] Movimientos de caja eliminados: ${deletedMovimientos.count}`);

    // 5. Eliminar cierres diarios registrados
    const deletedCierres = await prisma.cierreDiario.deleteMany({});
    console.log(`[+] Cierres de caja diarios eliminados: ${deletedCierres.count}`);

    // 6. Eliminar logs de auditoría
    const deletedAuditoria = await prisma.auditoria.deleteMany({});
    console.log(`[+] Registros de auditoría eliminados: ${deletedAuditoria.count}`);

    // 7. Restablecer el estado de todas las mesas a "LIBRE"
    const updatedMesas = await prisma.mesa.updateMany({
      data: { estado: "LIBRE" }
    });
    console.log(`[+] Estado de todas las mesas (${updatedMesas.count}) restablecido a 'LIBRE'`);

    console.log("\n==========================================");
    console.log(" Base de datos lista para enviar a pruebas");
    console.log(" (Se conservaron Usuarios, Roles y Platos)");
    console.log("==========================================");
  } catch (error) {
    console.error("[-] Error durante el reinicio de la base de datos:", error);
    throw error;
  }
}

function echoCyan(text) {
  console.log(`\x1b[36m${text}\x1b[0m`);
}

main()
  .catch((e) => {
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
