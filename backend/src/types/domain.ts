import type { RowDataPacket } from "mysql2";

export type BloodType =
  | "A+"
  | "A-"
  | "B+"
  | "B-"
  | "AB+"
  | "AB-"
  | "O+"
  | "O-"
  | "unknown";

export type Gender = "male" | "female";
export type NotificationPref = "sms" | "whatsapp" | "both";

export interface DonorRow extends RowDataPacket {
  id: number;
  name: string;
  phone: string;
  blood_type_id: number;
  blood_type: BloodType;
  age: number;
  gender: Gender;
  city: string;
  latitude: number | null;
  longitude: number | null;
  is_verified: 0 | 1;
  is_available: 0 | 1;
  notification_pref: NotificationPref;
  last_donation_date: string | null;
  next_eligible_date: string | null;
  total_donations: number;
  otp_code: string | null;
  otp_expires_at: Date | null;
  otp_attempts_remaining: number | null;
  is_active: 0 | 1;
  created_at: Date;
}

export interface HospitalRow extends RowDataPacket {
  id: number;
  name: string;
  city: string;
  region: string;
  latitude: number;
  longitude: number;
  phone: string;
  operating_hours: string;
  is_active: 0 | 1;
}

export interface ApiDonor {
  id: number;
  name: string;
  phone: string;
  blood_type: BloodType;
  age: number;
  gender: Gender;
  city: string;
  latitude: number | null;
  longitude: number | null;
  is_verified: boolean;
  is_available: boolean;
  notification_pref: NotificationPref;
  last_donation_date: string | null;
  next_eligible_date: string | null;
  is_eligible: boolean;
  total_donations: number;
  created_at: string;
}

export interface ApiHospital {
  id: number;
  name: string;
  city: string;
  region: string;
  latitude: number;
  longitude: number;
  phone: string;
  operating_hours: string;
  is_active: boolean;
}

export interface ApiDonationRecord {
  id: number;
  hospital_name: string;
  blood_type: BloodType;
  donated_at: string;
}
