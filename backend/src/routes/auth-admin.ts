import { Router } from "express";

import { notImplemented } from "../middleware/error-handler.js";

const router = Router();

router.post("/login", notImplemented);
router.post("/logout", notImplemented);

export default router;
