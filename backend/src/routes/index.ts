import { Router } from "express";

import authAdminRouter from "./auth-admin.js";
import authDonorRouter from "./auth-donor.js";
import authStaffRouter from "./auth-staff.js";
import adminRouter from "./admin.js";
import centresRouter from "./centres.js";
import donorRequestsRouter from "./donor-requests.js";
import donorVerifyRouter from "./donor-verify.js";
import donorsRouter from "./donors.js";
import inventoryRouter from "./inventory.js";
import requestsRouter from "./requests.js";
import responsesRouter from "./responses.js";
import webhooksRouter from "./webhooks.js";

const router = Router();

router.get("/health", (_req, res) => {
  res.json({ data: { status: "ok", service: "giveblood-api" } });
});

// Auth
router.use("/auth/donor", authDonorRouter);
router.use("/auth/staff", authStaffRouter);
router.use("/auth/admin", authAdminRouter);

// Donors
router.use("/donors", donorsRouter);
router.use("/donors", donorVerifyRouter);

// Blood requests (staff)
router.use("/requests", requestsRouter);

// Donor-facing requests
router.use("/donor/requests", donorRequestsRouter);

// Responses (staff)
router.use("/responses", responsesRouter);

// Inventory
router.use("/hospitals", inventoryRouter);

// Public centres
router.use("/centres", centresRouter);

// Admin
router.use("/admin", adminRouter);

// Webhooks
router.use("/webhooks", webhooksRouter);

export default router;
