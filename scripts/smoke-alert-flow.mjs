/**
 * One-shot smoke test for alert RLS + matching + accept.
 * Uses demo staff/donor. Creates then cancels a request.
 */
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config({ path: ".env.local" });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const staffEmail = process.env.STAFF_SEED_EMAIL ?? "staff@efsth.gm";
const staffPassword = process.env.STAFF_SEED_PASSWORD ?? "giveblood-staff";
const donorPhone = "+2207654321";
const donorEmail = `dev+${donorPhone.replace(/\D/g, "")}@giveblood.local`;
const donorPassword = process.env.DEV_AUTH_PASSWORD ?? "giveblood-dev-only";

const fail = (step, detail) => {
  console.error(`FAIL  ${step}: ${detail}`);
  process.exitCode = 1;
};

const pass = (step, detail = "") => {
  console.log(`PASS  ${step}${detail ? ` — ${detail}` : ""}`);
};

if (!url || !anon) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY");
  process.exit(1);
}

const staffSb = createClient(url, anon, { auth: { persistSession: false } });
const donorSb = createClient(url, anon, { auth: { persistSession: false } });

let requestId = null;

try {
  const staffAuth = await staffSb.auth.signInWithPassword({
    email: staffEmail,
    password: staffPassword,
  });
  if (staffAuth.error) throw new Error(`Staff login: ${staffAuth.error.message}`);
  pass("staff login");

  const { data: staffRow, error: staffErr } = await staffSb
    .from("hospital_staff")
    .select("id, hospital_id, hospitals ( latitude, longitude )")
    .eq("auth_user_id", staffAuth.data.user.id)
    .eq("is_active", true)
    .maybeSingle();
  if (staffErr || !staffRow) {
    throw new Error(`Staff profile missing: ${staffErr?.message ?? "no row"}`);
  }
  pass("staff profile", `hospital ${staffRow.hospital_id}`);

  const { data: typeRow, error: typeErr } = await staffSb
    .from("blood_types")
    .select("id")
    .eq("code", "O+")
    .single();
  if (typeErr) throw new Error(typeErr.message);

  const expires = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
  const { data: created, error: createErr } = await staffSb
    .from("blood_requests")
    .insert({
      hospital_id: staffRow.hospital_id,
      staff_id: staffRow.id,
      blood_type_id: typeRow.id,
      units_needed: 1,
      urgency: "critical",
      status: "open",
      patient_notes: "SMOKE_NOTES_DO_NOT_LEAK",
      contact_name: "Smoke Contact",
      contact_phone: "+2207721100",
      current_wave: 1,
      expires_at: expires,
    })
    .select("id")
    .single();
  if (createErr) throw new Error(`Create request: ${createErr.message}`);
  requestId = created.id;
  pass("create blood request", `id ${requestId}`);

  const { data: donorRow, error: donorLookupErr } = await staffSb
    .from("donors")
    .select("id, phone, is_available, is_verified")
    .eq("phone", donorPhone)
    .maybeSingle();
  if (donorLookupErr) {
    fail("staff can see demo donor", donorLookupErr.message);
  } else if (!donorRow) {
    fail("staff can see demo donor", "no row (directory/matching select)");
  } else {
    pass("staff can see demo donor", `id ${donorRow.id}`);
  }

  if (donorRow) {
    const { error: insertRespErr } = await staffSb.from("donor_responses").upsert(
      {
        blood_request_id: requestId,
        donor_id: donorRow.id,
        status: "no_response",
      },
      { onConflict: "blood_request_id,donor_id", ignoreDuplicates: true },
    );
    if (insertRespErr) {
      fail("matching insert donor_responses", insertRespErr.message);
    } else {
      pass("matching insert donor_responses");
    }
  }

  const now = new Date().toISOString();
  const { error: waveErr } = await staffSb.from("alert_waves").insert({
    blood_request_id: requestId,
    wave_number: 1,
    radius_km: 5,
    donors_alerted: donorRow ? 1 : 0,
    status: "dispatched",
    scheduled_at: now,
    dispatched_at: now,
  });
  if (waveErr) fail("insert alert_waves", waveErr.message);
  else pass("insert alert_waves");

  const { error: waveUpdateErr } = await staffSb
    .from("blood_requests")
    .update({ current_wave: 1, wave_1_sent_at: now })
    .eq("id", requestId);
  if (waveUpdateErr) fail("update wave timestamps", waveUpdateErr.message);
  else pass("update wave timestamps");

  const donorAuth = await donorSb.auth.signInWithPassword({
    email: donorEmail,
    password: donorPassword,
  });
  if (donorAuth.error) throw new Error(`Donor login: ${donorAuth.error.message}`);
  pass("donor login");

  const { data: leakRows, error: leakErr } = await donorSb
    .from("blood_requests")
    .select("id, patient_notes, contact_phone")
    .eq("id", requestId);
  if (leakErr) {
    pass("donor table SELECT blocked or filtered", leakErr.message);
  } else if (!leakRows || leakRows.length === 0) {
    pass("donor cannot SELECT unmatched/open table rows");
  } else if (leakRows.some((r) => r.patient_notes || r.contact_phone)) {
    fail(
      "donor table must not expose notes/phone",
      JSON.stringify(leakRows.map((r) => ({ notes: r.patient_notes, phone: r.contact_phone }))),
    );
  } else {
    pass("donor table row has no notes/phone");
  }

  const { data: feed, error: feedErr } = await donorSb.rpc("donor_active_requests");
  if (feedErr) {
    fail("donor_active_requests RPC", feedErr.message);
  } else {
    const hit = (feed ?? []).find((r) => r.id === requestId);
    if (!hit) {
      fail(
        "donor feed contains new alert",
        `got ${feed?.length ?? 0} rows, none id=${requestId}`,
      );
    } else if (hit.contact_phone || hit.contact_name) {
      fail("contact hidden before accept", `${hit.contact_name} ${hit.contact_phone}`);
    } else if ("patient_notes" in hit && hit.patient_notes) {
      fail("patient_notes leaked in RPC", String(hit.patient_notes));
    } else {
      pass("donor feed shows alert, contact hidden");
    }
  }

  const { data: meBefore } = await donorSb
    .from("donors")
    .select("id, is_verified, next_eligible_date, is_available")
    .eq("auth_user_id", donorAuth.data.user.id)
    .maybeSingle();
  if (meBefore) {
    await donorSb.from("donors").update({ is_verified: !meBefore.is_verified }).eq("id", meBefore.id);
    const { data: meAfter } = await donorSb
      .from("donors")
      .select("is_verified")
      .eq("id", meBefore.id)
      .maybeSingle();
    if (meAfter && meAfter.is_verified === meBefore.is_verified) {
      pass("donor cannot flip is_verified");
    } else {
      fail("donor column guard", "is_verified changed");
      await donorSb.from("donors").update({ is_verified: meBefore.is_verified }).eq("id", meBefore.id);
    }
  }

  const blocked = await donorSb.rpc("donor_respond_to_request", {
    p_request_id: requestId,
    p_status: "accepted",
  });
  const blockedMsg = (blocked.error?.message ?? "").toUpperCase();
  if (blocked.error && blockedMsg.includes("NOT_ELIGIBLE")) {
    pass("accept blocked while in wait period");
  } else if (blocked.error && blockedMsg.includes("NOT_AVAILABLE")) {
    pass("accept blocked while unavailable");
  } else if (blocked.error) {
    fail("donor accept (eligibility probe)", blocked.error.message);
  } else {
    pass("donor accept", `status ${blocked.data?.[0]?.status ?? "?"}`);
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (serviceKey && meBefore && blocked.error) {
    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    await admin
      .from("donors")
      .update({ next_eligible_date: null, is_available: true })
      .eq("id", meBefore.id);

    const { data: responded, error: respondErr } = await donorSb.rpc(
      "donor_respond_to_request",
      { p_request_id: requestId, p_status: "accepted" },
    );
    if (respondErr) fail("donor accept after clearing wait", respondErr.message);
    else pass("donor accept after clearing wait", `status ${responded?.[0]?.status ?? "?"}`);

    await admin
      .from("donors")
      .update({
        next_eligible_date: meBefore.next_eligible_date,
        is_available: meBefore.is_available,
      })
      .eq("id", meBefore.id);
  }

  const { data: after, error: afterErr } = await donorSb.rpc("donor_request_by_id", {
    p_request_id: requestId,
  });
  if (afterErr) fail("donor_request_by_id", afterErr.message);
  else {
    const row = after?.[0];
    if (!row) fail("donor_request_by_id", "empty");
    else if (row.my_response === "accepted" && !row.contact_phone) {
      fail("contact after accept", "phone still null");
    } else if (row.my_response === "accepted") {
      pass("contact visible after accept", row.contact_phone);
    } else {
      pass("request still visible after blocked accept", `response=${row.my_response}`);
    }
  }
} catch (err) {
  fail("unhandled", err instanceof Error ? err.message : String(err));
} finally {
  if (requestId) {
    const { error: cancelErr } = await staffSb
      .from("blood_requests")
      .update({ status: "cancelled" })
      .eq("id", requestId);
    if (cancelErr) console.log(`WARN  cleanup cancel: ${cancelErr.message}`);
    else pass("cleanup cancelled smoke request", `id ${requestId}`);
  }
  await staffSb.auth.signOut();
  await donorSb.auth.signOut();
}
