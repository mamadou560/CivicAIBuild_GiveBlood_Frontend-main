ALTER TABLE public.donors
  ADD COLUMN IF NOT EXISTS email VARCHAR(255);

CREATE UNIQUE INDEX IF NOT EXISTS idx_donors_email_unique
  ON public.donors (lower(email))
  WHERE email IS NOT NULL;

ALTER TABLE public.notification_logs
  ALTER COLUMN recipient_phone DROP NOT NULL;

ALTER TABLE public.notification_logs
  ADD COLUMN IF NOT EXISTS recipient_email VARCHAR(255);

ALTER TABLE public.donors
  ALTER COLUMN notification_pref SET DEFAULT 'email';
