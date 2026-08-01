import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import authRoutes from "./routes/auth.routes.js";
import mesaRoutes from "./routes/mesa.routes.js";
import productoRoutes from "./routes/producto.routes.js";
import comandaRoutes from "./routes/comanda.routes.js";
import cajaRoutes from "./routes/caja.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import { errorHandler } from "./middlewares/errorHandler.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(__dirname, "../../frontend");

export const app = express();

app.use(express.json({ limit: "512kb" }));
app.use(express.static(frontendDir));

app.get("/api/health", (_req, res) => res.json({ ok: true, app: "Parrillas Kandy" }));
app.use("/api/auth", authRoutes);
app.use("/api/mesas", mesaRoutes);
app.use("/api/productos", productoRoutes);
app.use("/api/comandas", comandaRoutes);
app.use("/api/caja", cajaRoutes);
app.use("/api/admin", adminRoutes);

app.get("*", (_req, res) => res.sendFile(path.join(frontendDir, "index.html")));
app.use(errorHandler);
