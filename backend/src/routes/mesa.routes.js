import { Router } from "express";
import * as controller from "../controllers/mesa.controller.js";
import { requireAuth, requireRole } from "../middlewares/auth.js";

const router = Router();
router.use(requireAuth);
router.get("/", requireRole("MESERO", "ADMIN", "CAJA"), controller.list);
router.post("/", requireRole("MESERO", "ADMIN"), controller.create);
router.delete("/:id", requireRole("MESERO", "ADMIN"), controller.remove);
export default router;
