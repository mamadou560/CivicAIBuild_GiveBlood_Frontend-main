import { Router } from "express";
import { z } from "zod";

import { success } from "../lib/envelope.js";
import { requireAuth } from "../middleware/auth.js";
import {
  createBloodRequest,
  createBloodRequestSchema,
  expandRequestWave,
  getBloodRequestDetail,
  listHospitalRequests,
  listMatchedDonors,
  updateRequestStatus,
} from "../services/blood-request.service.js";
import { findStaffById } from "../services/staff.service.js";
import { AppError } from "../lib/errors.js";

const router = Router();

async function staffHospitalId(staffUserId: number): Promise<number> {
  const staff = await findStaffById(staffUserId);
  if (!staff) throw new AppError(403, "FORBIDDEN", "Staff account not found");
  return staff.hospital_id;
}

router.post("/", requireAuth("staff"), async (req, res, next) => {
  try {
    const body = createBloodRequestSchema.parse(req.body);
    const hospitalId = await staffHospitalId(req.actor!.id);
    const data = await createBloodRequest(req.actor!.id, hospitalId, body);
    return success(res, data, 201);
  } catch (err) {
    next(err);
  }
});

router.get("/", requireAuth("staff"), async (req, res, next) => {
  try {
    const hospitalId = await staffHospitalId(req.actor!.id);
    const page = Math.max(1, Number(req.query.page) || 1);
    const perPage = Math.min(100, Math.max(1, Number(req.query.per_page) || 20));
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const { data, meta } = await listHospitalRequests(hospitalId, page, perPage, status);
    return success(res, data, 200, meta);
  } catch (err) {
    next(err);
  }
});

router.get("/:id/responses", requireAuth("staff"), async (req, res, next) => {
  try {
    const hospitalId = await staffHospitalId(req.actor!.id);
    const id = Number(req.params.id);
    const detail = await getBloodRequestDetail(id, hospitalId);
    return success(res, detail.responses);
  } catch (err) {
    next(err);
  }
});

router.get("/:id/matched-donors", requireAuth("staff"), async (req, res, next) => {
  try {
    const hospitalId = await staffHospitalId(req.actor!.id);
    const id = Number(req.params.id);
    const data = await listMatchedDonors(id, hospitalId);
    return success(res, data);
  } catch (err) {
    next(err);
  }
});

router.put("/:id/status", requireAuth("staff"), async (req, res, next) => {
  try {
    const hospitalId = await staffHospitalId(req.actor!.id);
    const id = Number(req.params.id);
    const body = z.object({ status: z.enum(["fulfilled", "cancelled"]) }).parse(req.body);
    const data = await updateRequestStatus(id, hospitalId, body.status);
    return success(res, data);
  } catch (err) {
    next(err);
  }
});

router.post("/:id/expand", requireAuth("staff"), async (req, res, next) => {
  try {
    const hospitalId = await staffHospitalId(req.actor!.id);
    const id = Number(req.params.id);
    const data = await expandRequestWave(id, hospitalId);
    return success(res, data);
  } catch (err) {
    next(err);
  }
});

router.get("/:id", requireAuth("staff"), async (req, res, next) => {
  try {
    const hospitalId = await staffHospitalId(req.actor!.id);
    const id = Number(req.params.id);
    const data = await getBloodRequestDetail(id, hospitalId);
    return success(res, data);
  } catch (err) {
    next(err);
  }
});

export default router;
