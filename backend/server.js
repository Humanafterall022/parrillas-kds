import http from "node:http";
import "dotenv/config";
import { app } from "./src/app.js";
import { configureSockets } from "./src/sockets/index.js";

const port = Number(process.env.PORT || 3000);
const server = http.createServer(app);

configureSockets(server);

server.listen(port, "0.0.0.0", () => {
  console.log(`Parrillas Kandy escuchando en http://localhost:${port}`);
});
