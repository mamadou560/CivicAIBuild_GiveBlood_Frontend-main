import { Router } from "express";
import { z } from "zod";

import { success } from "../lib/envelope.js";
import { requireAuth } from "../middleware/auth.js";
import {
  getDonorRequestView,
  listActiveRequestsForDonor,
  respondToRequest,
} from "../services/blood-request.service.js";

const router = Router();

router.get("/active", requireAuth("donor"), async (req, res, next) => {
  try {
    const data = await listActiveRequestsForDonor(req.actor!.id);
    return success(res, data);
  } catch (err) {
    next(err);
  }
});

router.get("/:id", requireAuth("donor"), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = await getDonorRequestView(id, req.actor!.id);
    return success(res, data);
  } catch (err) {
    next(err);
  }
});

router.post("/:id/respond", requireAuth("donor"), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const body = z.object({ status: z.enum(["accepted", "declined"]) }).parse(req.body);
    const data = await respondToRequest(id, req.actor!.id, body.status);
    return success(res, data);
  } catch (err) {
    next(err);
  }
});

export default router;
