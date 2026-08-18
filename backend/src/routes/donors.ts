import { Router } from "express";
import { z } from "zod";

import { success } from "../lib/envelope.js";
import { requireAuth } from "../middleware/auth.js";
import {
  createDonor,
  createDonorSchema,
  findDonorById,
  getDonationHistory,
  setAvailability,
  updateDonor,
  updateDonorSchema,
} from "../services/donor.service.js";
import { toApiDonor } from "../utils/donor-mapper.js";
import { AppError } from "../lib/errors.js";

const router = Router();

router.post("/", async (req, res, next) => {
  try {
    const body = createDonorSchema.parse(req.body);
    const donor = await createDonor(body);
    return success(res, donor, 201);
  } catch (err) {
    next(err);
  }
});

router.get("/me", requireAuth("donor"), async (req, res, next) => {
  try {
    const donor = await findDonorById(req.actor!.id);
    if (!donor) throw new AppError(404, "NOT_FOUND", "Donor not found");
    return success(res, toApiDonor(donor));
  } catch (err) {
    next(err);
  }
});

router.put("/me", requireAuth("donor"), async (req, res, next) => {
  try {
    const body = updateDonorSchema.parse(req.body);
    const donor = await updateDonor(req.actor!.id, body);
    return success(res, donor);
  } catch (err) {
    next(err);
  }
});

router.put("/me/availability", requireAuth("donor"), async (req, res, next) => {
  try {
    const body = z.object({ is_available: z.boolean() }).parse(req.body);
    const donor = await setAvailability(req.actor!.id, body.is_available);
    return success(res, donor);
  } catch (err) {
    next(err);
  }
});

router.get("/me/donations", requireAuth("donor"), async (req, res, next) => {
  try {
    const history = await getDonationHistory(req.actor!.id);
    return success(res, history);
  } catch (err) {
    next(err);
  }
});

export default router;
