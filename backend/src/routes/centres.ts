import { Router } from "express";

import { success } from "../lib/envelope.js";
import { listCentres } from "../services/donor.service.js";

const router = Router();

router.get("/", async (_req, res, next) => {
  try {
    const centres = await listCentres();
    return success(res, centres);
  } catch (err) {
    next(err);
  }
});

export default router;
