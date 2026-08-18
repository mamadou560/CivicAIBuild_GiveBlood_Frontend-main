import type { RowDataPacket } from "mysql2";

import type { BloodTypeWithAny } from "../lib/compatibility.js";
import type { BloodType } from "../types/domain.js";

export type Urgency = "critical" | "urgent" | "routine";
export type BloodRequestStatus =
  | "open"
  | "partially_fulfilled"
  | "fulfilled"
  | "cancelled"
  | "expired";
export type DonorResponseStatus = "accepted" | "declined" | "no_response";

export interface BloodRequestRow extends RowDataPacket {
  id: number;
  hospital_id: number;
  staff_id: number;
  blood_type_id: number;
  blood_type: BloodTypeWithAny;
  units_needed: number;
  units_fulfilled: number;
  urgency: Urgency;
  status: BloodRequestStatus;
  patient_notes: string | null;
  contact_name: string;
  contact_phone: string;
  current_wave: number;
  wave_1_sent_at: Date | null;
  wave_2_sent_at: Date | null;
  wave_3_sent_at: Date | null;
  expires_at: Date;
  created_at: Date;
  updated_at: Date;
}

export interface StaffRow extends RowDataPacket {
  id: number;
  hospital_id: number;
  name: string;
  email: string;
  password: string;
  phone: string;
  role: "admin" | "staff";
  is_active: 0 | 1;
}

export interface DonorResponseRow extends RowDataPacket {
  id: number;
  blood_request_id: number;
  donor_id: number;
  status: DonorResponseStatus;
  responded_at: Date | null;
  arrived_at: Date | null;
  donated_at: Date | null;
  created_at: Date;
}

export interface ApiHospitalStaff {
  id: number;
  hospital_id: number;
  name: string;
  email: string;
  phone: string;
  role: "admin" | "staff";
  is_active: boolean;
}

import type { ApiHospital } from "./domain.js";

export interface ApiBloodRequest {
  id: number;
  hospital_id: number;
  hospital?: ApiHospital;
  staff_id: number;
  blood_type: BloodTypeWithAny;
  units_needed: number;
  units_fulfilled: number;
  urgency: Urgency;
  status: BloodRequestStatus;
  contact_name: string;
  contact_phone: string;
  current_wave: number;
  expires_at: string;
  created_at: string;
}

export interface ApiDonorRequestView {
  id: number;
  blood_type: BloodTypeWithAny;
  units_needed: number;
  urgency: Urgency;
  status: BloodRequestStatus;
  hospital_name: string;
  hospital_city: string;
  hospital_latitude: number;
  hospital_longitude: number;
  distance_km: number;
  contact_name: string | null;
  contact_phone: string | null;
  my_response: DonorResponseStatus | null;
  created_at: string;
}

export interface ApiDonorResponse {
  id: number;
  blood_request_id: number;
  donor_id: number;
  status: "accepted" | "declined";
  responded_at: string;
}
