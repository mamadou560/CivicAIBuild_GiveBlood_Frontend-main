import { Router } from "express";

import { notImplemented } from "../middleware/error-handler.js";

const router = Router();

router.get("/stats/overview", notImplemented);
router.get("/stats/inventory", notImplemented);
router.get("/donors", notImplemented);
router.put("/donors/:id/status", notImplemented);
router.get("/hospitals", notImplemented);
router.get("/hospitals/:id/staff", notImplemented);
router.post("/hospitals/:id/staff", notImplemented);
router.get("/requests", notImplemented);
router.put("/requests/:id/cancel", notImplemented);

export default router;
