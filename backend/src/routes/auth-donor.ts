import { Router } from "express";
import { z } from "zod";

import { success } from "../lib/envelope.js";
import { sendDonorOtp, verifyDonorOtp } from "../services/otp.service.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

const phoneSchema = z.object({
  phone: z.string().regex(/^\+220\d{7}$/),
});

const verifySchema = z.object({
  phone: z.string().regex(/^\+220\d{7}$/),
  otp: z.string().length(6),
});

router.post("/otp/send", async (req, res, next) => {
  try {
    const body = phoneSchema.parse(req.body);
    const data = await sendDonorOtp(body.phone);
    return success(res, data);
  } catch (err) {
    next(err);
  }
});

router.post("/otp/verify", async (req, res, next) => {
  try {
    const body = verifySchema.parse(req.body);
    const data = await verifyDonorOtp(body.phone, body.otp);
    return success(res, data);
  } catch (err) {
    next(err);
  }
});

router.post("/logout", requireAuth("donor"), (_req, res) => {
  return success(res, null, 204);
});

export default router;
