import { Router } from "express";

import { notImplemented } from "../middleware/error-handler.js";

const router = Router();

router.get("/:id/inventory", notImplemented);
router.put("/:id/inventory", notImplemented);

export default router;
