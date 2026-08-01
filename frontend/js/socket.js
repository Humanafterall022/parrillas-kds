import { loadData, render, toast } from "./app.js";

const events = ["NUEVA_COMANDA", "PRODUCTO_AGREGADO", "PRODUCTO_ELIMINADO", "CAMBIO_ESTADO", "COBRO_REALIZADO", "CIERRE_DIARIO"];

export function connectSocket() {
  if (!window.io) return;
  const socket = window.io();
  for (const event of events) {
    socket.on(event, async () => {
      await loadData();
      render();
      toast("Actualizado en tiempo real");
    });
  }
}
