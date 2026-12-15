# For local `supabase db reset` — demo hospitals + donor profile.
# Auth users must be created via Supabase Auth (phone OTP); link auth_user_id after signup.

INSERT INTO public.hospitals (name, city, region, latitude, longitude, phone, operating_hours) VALUES
  ('Edward Francis Small Teaching Hospital', 'Banjul', 'Banjul', 13.4575, -16.5772, '+2204227711', '24/7'),
  ('Kanifing General Hospital', 'Kanifing', 'Kanifing', 13.4594, -16.6746, '+2204395013', '24/7'),
  ('Ndemban Healthcare Centre', 'Bakau', 'Kanifing', 13.4781, -16.6819, '+2204495200', 'Mon–Sat 8:00–18:00'),
  ('Brikama District Hospital', 'Brikama', 'West Coast', 13.2745, -16.6471, '+2204483006', '24/7'),
  ('Farafenni General Hospital', 'Farafenni', 'North Bank', 13.5746, -15.6068, '+2207350123', '24/7'),
  ('Basse Major Health Centre', 'Basse', 'Upper River', 13.3078, -14.2104, '+2205668110', 'Mon–Sun 8:00–20:00'),
  ('Soma Health Centre', 'Soma', 'Lower River', 13.4333, -15.5333, '+2205311045', 'Mon–Sat 8:00–18:00'),
  ('Bansang Hospital', 'Bansang', 'Central River', 13.4449, -14.666, '+2205674112', '24/7'),
  ('Janjanbureh Health Centre', 'Janjanbureh', 'Central River', 13.5367, -14.7667, '+2205676090', 'Mon–Sun 8:00–20:00'),
  ('Georgetown Health Centre', 'Georgetown', 'Central River', 13.5333, -14.7667, '+2205677120', 'Mon–Sat 8:00–18:00'),
  ('Kerewan Health Centre', 'Kerewan', 'North Bank', 13.4922, -16.0878, '+2207352234', 'Mon–Sat 8:00–18:00'),
  ('Sulayman Junkung General Hospital (Bwiam General Hospital)', 'Bwiam', 'West Coast', 13.2319, -16.0767, '+2204489085', '24/7');

-- Demo donor (link auth_user_id after phone +2207654321 signs up via Supabase Auth)
INSERT INTO public.donors (
  name, email, phone, blood_type_id, age, gender, city, latitude, longitude,
  is_verified, is_available, notification_pref, last_donation_date, next_eligible_date, total_donations
)
SELECT
  'Fatou Jallow', 'dev+2207654321@giveblood.local', '+2207654321', bt.id, 27, 'female', 'Banjul', 13.4549, -16.579,
  TRUE, TRUE, 'email', '2026-01-10', '2026-04-10', 3
FROM public.blood_types bt
WHERE bt.code = 'O+'
ON CONFLICT (phone) DO UPDATE SET
  name = EXCLUDED.name,
  blood_type_id = EXCLUDED.blood_type_id;

-- Demo hospital staff (required FK for blood_requests)
INSERT INTO public.hospital_staff (hospital_id, name, email, phone, role)
SELECT h.id, 'EFSTH Staff', 'staff@efsth.gm', '+2207721100', 'staff'
FROM public.hospitals h
WHERE h.name = 'Edward Francis Small Teaching Hospital'
ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name;

-- Sample open blood requests for dashboard demo (O+ donor in Banjul)
INSERT INTO public.blood_requests (
  hospital_id, staff_id, blood_type_id, units_needed, urgency, status,
  contact_name, contact_phone, current_wave, wave_1_sent_at, expires_at
)
SELECT
  h.id,
  s.id,
  bt.id,
  2,
  'critical',
  'open',
  'Sowe',
  '+2207721100',
  1,
  NOW(),
  NOW() + INTERVAL '2 hours'
FROM public.hospitals h
CROSS JOIN public.hospital_staff s
CROSS JOIN public.blood_types bt
WHERE h.name = 'Edward Francis Small Teaching Hospital'
  AND s.email = 'staff@efsth.gm'
  AND bt.code = 'O+'
  AND NOT EXISTS (
    SELECT 1 FROM public.blood_requests br
    WHERE br.contact_name = 'Sowe' AND br.hospital_id = h.id
  );

INSERT INTO public.blood_requests (
  hospital_id, staff_id, blood_type_id, units_needed, urgency, status,
  contact_name, contact_phone, current_wave, wave_1_sent_at, expires_at
)
SELECT
  h.id,
  s.id,
  bt.id,
  1,
  'urgent',
  'open',
  'Lamin',
  '+2204395013',
  1,
  NOW(),
  NOW() + INTERVAL '8 hours'
FROM public.hospitals h
CROSS JOIN public.hospital_staff s
CROSS JOIN public.blood_types bt
WHERE h.name = 'Kanifing General Hospital'
  AND s.email = 'staff@efsth.gm'
  AND bt.code = 'any'
  AND NOT EXISTS (
    SELECT 1 FROM public.blood_requests br
    WHERE br.contact_name = 'Lamin' AND br.hospital_id = h.id
  );

-- Demo donation history: uneven counts Jan–Dec 2026 (2,1,3,1,2,4,1,3,2,1,3,2).
INSERT INTO public.donations (donor_id, hospital_id, blood_type_id, donated_at)
SELECT d.id, h.id, bt.id, v.donated_at::timestamptz
FROM public.donors d
CROSS JOIN public.blood_types bt
CROSS JOIN (
  VALUES
    ('Edward Francis Small Teaching Hospital', '2026-01-08 10:00:00+00'),
    ('Brikama District Hospital',             '2026-01-11 10:00:00+00'),
    ('Edward Francis Small Teaching Hospital', '2026-02-08 10:00:00+00'),
    ('Edward Francis Small Teaching Hospital', '2026-03-08 10:00:00+00'),
    ('Brikama District Hospital',             '2026-03-11 10:00:00+00'),
    ('Edward Francis Small Teaching Hospital', '2026-03-14 10:00:00+00'),
    ('Edward Francis Small Teaching Hospital', '2026-04-08 10:00:00+00'),
    ('Edward Francis Small Teaching Hospital', '2026-05-08 10:00:00+00'),
    ('Brikama District Hospital',             '2026-05-11 10:00:00+00'),
    ('Edward Francis Small Teaching Hospital', '2026-06-08 10:00:00+00'),
    ('Brikama District Hospital',             '2026-06-11 10:00:00+00'),
    ('Edward Francis Small Teaching Hospital', '2026-06-14 10:00:00+00'),
    ('Brikama District Hospital',             '2026-06-17 10:00:00+00'),
    ('Edward Francis Small Teaching Hospital', '2026-07-08 10:00:00+00'),
    ('Edward Francis Small Teaching Hospital', '2026-08-08 10:00:00+00'),
    ('Brikama District Hospital',             '2026-08-11 10:00:00+00'),
    ('Edward Francis Small Teaching Hospital', '2026-08-14 10:00:00+00'),
    ('Edward Francis Small Teaching Hospital', '2026-09-08 10:00:00+00'),
    ('Brikama District Hospital',             '2026-09-11 10:00:00+00'),
    ('Edward Francis Small Teaching Hospital', '2026-10-08 10:00:00+00'),
    ('Edward Francis Small Teaching Hospital', '2026-11-08 10:00:00+00'),
    ('Brikama District Hospital',             '2026-11-11 10:00:00+00'),
    ('Edward Francis Small Teaching Hospital', '2026-11-14 10:00:00+00'),
    ('Edward Francis Small Teaching Hospital', '2026-12-08 10:00:00+00'),
    ('Brikama District Hospital',             '2026-12-11 10:00:00+00')
) AS v(hospital_name, donated_at)
JOIN public.hospitals h ON h.name = v.hospital_name
WHERE d.phone = '+2207654321'
  AND bt.code = 'O+'
  AND NOT EXISTS (
    SELECT 1
    FROM public.donations dn
    WHERE dn.donor_id = d.id
      AND dn.donated_at = v.donated_at::timestamptz
  );

UPDATE public.donors d
SET
  total_donations = (
    SELECT COUNT(*)::int FROM public.donations dn WHERE dn.donor_id = d.id
  ),
  last_donation_date = (
    SELECT (MAX(dn.donated_at) AT TIME ZONE 'UTC')::date
    FROM public.donations dn
    WHERE dn.donor_id = d.id
  ),
  next_eligible_date = (
    SELECT ((MAX(dn.donated_at) AT TIME ZONE 'UTC')::date + 90)
    FROM public.donations dn
    WHERE dn.donor_id = d.id
  )
WHERE d.phone = '+2207654321';
