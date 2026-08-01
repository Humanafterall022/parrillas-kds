import { Router } from "express";
import * as controller from "../controllers/caja.controller.js";
import { requireAuth, requireRole } from "../middlewares/auth.js";

const router = Router();
router.use(requireAuth, requireRole("CAJA", "ADMIN"));
router.get("/facturas", controller.facturas);
router.post("/cobrar", controller.cobrar);
router.get("/movimientos", controller.movimientos);
router.post("/movimientos", controller.crearMovimiento);
router.get("/cierres-diarios", controller.cierres);
router.post("/cierre-diario", controller.cierre);
router.get("/ventas", controller.ventas);
export default router;
