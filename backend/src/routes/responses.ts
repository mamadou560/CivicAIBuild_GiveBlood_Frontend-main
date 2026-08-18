import { Router } from "express";

import { notImplemented } from "../middleware/error-handler.js";

const router = Router();

router.put("/:id/arrived", notImplemented);
router.put("/:id/donated", notImplemented);

export default router;
