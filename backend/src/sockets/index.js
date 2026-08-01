import { Server } from "socket.io";

let io;

export function configureSockets(server) {
  io = new Server(server, {
    cors: { origin: "*" }
  });

  io.on("connection", (socket) => {
    socket.emit("CONNECTED", { id: socket.id });
  });
}

export function emitEvent(event, payload = {}) {
  if (io) io.emit(event, payload);
}
