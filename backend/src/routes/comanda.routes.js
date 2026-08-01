import { Router } from "express";
import * as controller from "../controllers/comanda.controller.js";
import { requireAuth, requireRole } from "../middlewares/auth.js";

const router = Router();
router.use(requireAuth);
router.get("/activas", requireRole("MESERO", "COCINA", "CAJA", "ADMIN"), controller.active);
router.post("/", requireRole("MESERO", "ADMIN"), controller.upsert);
router.patch("/detalle/:id", requireRole("MESERO", "ADMIN"), controller.updateDetalle);
router.delete("/detalle/:id", requireRole("MESERO", "ADMIN"), controller.removeDetalle);
router.patch("/:id/estado", requireRole("COCINA", "ADMIN"), controller.estado);
export default router;
