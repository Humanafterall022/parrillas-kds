import { Router } from "express";
import * as controller from "../controllers/admin.controller.js";
import { requireAuth, requireRole } from "../middlewares/auth.js";

const router = Router();
router.use(requireAuth, requireRole("ADMIN"));
router.get("/usuarios", controller.usuarios);
router.post("/usuarios", controller.saveUsuario);
router.delete("/usuarios/:id", controller.removeUsuario);
router.get("/auditoria", controller.auditoria);
router.get("/ventas-mensuales", controller.ventasMensuales);
router.get("/productos-populares", controller.productosPopulares);
export default router;
