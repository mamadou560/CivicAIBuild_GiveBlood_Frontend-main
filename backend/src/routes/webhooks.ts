import { Router } from "express";

import { notImplemented } from "../middleware/error-handler.js";

const router = Router();

router.post("/twilio/inbound", notImplemented);

export default router;
