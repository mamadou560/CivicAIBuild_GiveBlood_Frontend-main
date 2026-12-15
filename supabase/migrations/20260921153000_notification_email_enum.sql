-- Email channel / preference for Blood Request alerts (replaces SMS/WhatsApp).
ALTER TYPE public.notification_channel_type ADD VALUE IF NOT EXISTS 'email';
ALTER TYPE public.notification_pref_type ADD VALUE IF NOT EXISTS 'email';
