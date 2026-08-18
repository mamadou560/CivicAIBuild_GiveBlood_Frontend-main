import { Router } from "express";
import { z } from "zod";

import { success } from "../lib/envelope.js";
import { requireAuth } from "../middleware/auth.js";
import { loginStaff } from "../services/staff.service.js";

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post("/login", async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const data = await loginStaff(body.email, body.password);
    return success(res, data);
  } catch (err) {
    next(err);
  }
});

router.post("/logout", requireAuth("staff"), (_req, res) => {
  return success(res, null, 204);
});

export default router;
