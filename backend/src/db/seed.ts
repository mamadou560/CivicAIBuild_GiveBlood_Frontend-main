import bcrypt from "bcrypt";
import type { ResultSetHeader, RowDataPacket } from "mysql2";

import { pool } from "./pool.js";
import { BLOOD_TYPE_SEEDS, findCity, HOSPITAL_SEEDS } from "./seed-data.js";

const INVENTORY_BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

async function seedBloodTypes(
  conn: Awaited<ReturnType<typeof pool.getConnection>>,
): Promise<Map<string, number>> {
  for (const bt of BLOOD_TYPE_SEEDS) {
    await conn.query(
      `INSERT IGNORE INTO blood_types (code, label, sort_order) VALUES (?, ?, ?)`,
      [bt.code, bt.label, bt.sort_order],
    );
  }

  const [rows] = await conn.query<(RowDataPacket & { id: number; code: string })[]>(
    "SELECT id, code FROM blood_types",
  );
  return new Map(rows.map((r) => [r.code, r.id]));
}

async function seed() {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const bloodTypeIds = await seedBloodTypes(conn);

    for (const h of HOSPITAL_SEEDS) {
      const city = findCity(h.city);
      if (!city) throw new Error(`Missing city coords for ${h.city}`);

      const [existing] = await conn.query<(RowDataPacket & { id: number })[]>(
        "SELECT id FROM hospitals WHERE name = ? LIMIT 1",
        [h.name],
      );
      let hospitalId: number;

      if (existing.length > 0) {
        hospitalId = existing[0]!.id;
      } else {
        const [result] = await conn.query<ResultSetHeader>(
          `INSERT INTO hospitals (name, city, region, latitude, longitude, phone, operating_hours)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [h.name, h.city, h.region, city.latitude, city.longitude, h.phone, h.operating_hours],
        );
        hospitalId = result.insertId;
      }

      for (const bloodType of INVENTORY_BLOOD_TYPES) {
        const bloodTypeId = bloodTypeIds.get(bloodType);
        if (!bloodTypeId) continue;
        await conn.query(
          `INSERT IGNORE INTO blood_inventory (hospital_id, blood_type_id, units_available)
           VALUES (?, ?, ?)`,
          [hospitalId, bloodTypeId, Math.floor(Math.random() * 8)],
        );
      }
    }

    const oPositiveId = bloodTypeIds.get("O+");
    if (!oPositiveId) throw new Error("Missing O+ blood type seed");

    // Demo donor (matches MSW fixture phone for easy testing)
    await conn.query(
      `INSERT INTO donors (name, phone, blood_type_id, age, gender, city, latitude, longitude,
         is_verified, is_available, notification_pref, last_donation_date, next_eligible_date, total_donations)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name = VALUES(name), blood_type_id = VALUES(blood_type_id)`,
      [
        "Fatou Jallow",
        "+2207654321",
        oPositiveId,
        27,
        "female",
        "Banjul",
        13.4549,
        -16.579,
        1,
        1,
        "both",
        "2026-01-10",
        "2026-04-10",
        3,
      ],
    );

    const passwordHash = await bcrypt.hash("password", 10);

    const [efsthRows] = await conn.query<(RowDataPacket & { id: number })[]>(
      "SELECT id FROM hospitals WHERE name LIKE 'Edward Francis%' LIMIT 1",
    );
    const [brikamaRows] = await conn.query<(RowDataPacket & { id: number })[]>(
      "SELECT id FROM hospitals WHERE city = 'Brikama' LIMIT 1",
    );
    const efsth = efsthRows[0];
    const brikama = brikamaRows[0];

    if (efsth?.id) {
      await conn.query(
        `INSERT INTO hospital_staff (hospital_id, name, email, password, phone, role)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE name = VALUES(name)`,
        [efsth.id, "EFSTH Staff", "staff@efsth.gm", passwordHash, "+2207721100", "staff"],
      );
      await conn.query(
        `INSERT INTO hospital_staff (hospital_id, name, email, password, phone, role)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE name = VALUES(name)`,
        [efsth.id, "EFSTH Admin", "admin@efsth.gm", passwordHash, "+2207721101", "admin"],
      );
    }

    if (brikama?.id) {
      await conn.query(
        `INSERT INTO hospital_staff (hospital_id, name, email, password, phone, role)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE name = VALUES(name)`,
        [brikama.id, "Brikama Staff", "staff@brikama.gm", passwordHash, "+2207722200", "staff"],
      );
    }

    await conn.query(
      `INSERT INTO admins (name, email, password, role)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE name = VALUES(name)`,
      ["GiveBlood Admin", "admin@giveblood.gm", passwordHash, "super_admin"],
    );

    const [donorRows] = await conn.query<(RowDataPacket & { id: number })[]>(
      "SELECT id FROM donors WHERE phone = '+2207654321' LIMIT 1",
    );
    const donorId = donorRows[0]?.id;

    const [staffRows] = await conn.query<(RowDataPacket & { id: number; hospital_id: number })[]>(
      "SELECT id, hospital_id FROM hospital_staff WHERE email = 'staff@efsth.gm' LIMIT 1",
    );
    const efsthStaff = staffRows[0];

    const [serrekundaHospital] = await conn.query<(RowDataPacket & { id: number })[]>(
      "SELECT id FROM hospitals WHERE city = 'Serrekunda' LIMIT 1",
    );

    const anyTypeId = bloodTypeIds.get("any");

    if (efsthStaff && efsth?.id) {
      const expiresCritical = new Date(Date.now() + 2 * 60 * 60 * 1000);
      await conn.query(
        `INSERT INTO blood_requests
           (id, hospital_id, staff_id, blood_type_id, units_needed, urgency, status,
            contact_name, contact_phone, current_wave, wave_1_sent_at, expires_at)
         VALUES (101, ?, ?, ?, 2, 'critical', 'open', 'Sowe', '+2207721100', 1, UTC_TIMESTAMP(), ?)
         ON DUPLICATE KEY UPDATE status = 'open', expires_at = VALUES(expires_at)`,
        [efsth.id, efsthStaff.id, oPositiveId, expiresCritical],
      );
    }

    if (efsthStaff && serrekundaHospital[0]?.id && anyTypeId) {
      const expiresUrgent = new Date(Date.now() + 8 * 60 * 60 * 1000);
      await conn.query(
        `INSERT INTO blood_requests
           (id, hospital_id, staff_id, blood_type_id, units_needed, urgency, status,
            contact_name, contact_phone, current_wave, wave_1_sent_at, expires_at)
         VALUES (102, ?, ?, ?, 1, 'urgent', 'open', 'Lamin', '+2204395013', 1, UTC_TIMESTAMP(), ?)
         ON DUPLICATE KEY UPDATE status = 'open', expires_at = VALUES(expires_at)`,
        [serrekundaHospital[0].id, efsthStaff.id, anyTypeId, expiresUrgent],
      );
    }

    if (donorId && efsth?.id) {
      const [brikamaHosp] = await conn.query<(RowDataPacket & { id: number })[]>(
        "SELECT id FROM hospitals WHERE city = 'Brikama' LIMIT 1",
      );
      const brikamaId = brikamaHosp[0]?.id;

      const [donationCount] = await conn.query<(RowDataPacket & { c: number })[]>(
        "SELECT COUNT(*) AS c FROM donations WHERE donor_id = ?",
        [donorId],
      );

      if ((donationCount[0]?.c ?? 0) === 0 && brikamaId) {
        await conn.query(
          `INSERT INTO donations (donor_id, hospital_id, blood_type_id, donated_at) VALUES
           (?, ?, ?, '2026-01-10 09:15:00'),
           (?, ?, ?, '2025-10-02 14:22:00'),
           (?, ?, ?, '2025-06-14 11:05:00')`,
          [donorId, efsth.id, oPositiveId, donorId, brikamaId, oPositiveId, donorId, efsth.id, oPositiveId],
        );
      }
    }

    await conn.commit();
    console.log("Seed complete.");
    console.log("  Demo donor phone: +2207654321 (OTP logged to console in dev)");
    console.log("  Staff: staff@efsth.gm / password");
    console.log("  Admin: admin@giveblood.gm / password");
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
    await pool.end();
  }
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
