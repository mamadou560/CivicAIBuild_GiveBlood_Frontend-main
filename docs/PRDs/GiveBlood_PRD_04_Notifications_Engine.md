# PRD: GiveBlood Notifications Engine
### Version 1.0 | MVP Scope

---

## 1. OVERVIEW

The Notifications Engine is the backbone of GiveBlood. It handles all communication between the platform and its users: emergency alerts to donors, status updates, reminders, and confirmations. It operates across three channels: SMS, WhatsApp, and Web Push.

**This is the most critical component.** If notifications don't work, GiveBlood doesn't work. A donor who doesn't get the alert in time is the same as no donor at all.

---

## 2. CHANNELS

### 2.1 SMS (Primary - via Twilio or Brevo)
- **Why primary:** Works on every phone. No smartphone needed. No internet needed. Reaches 100% of registered donors.
- **Provider:** Twilio (preferred, better API) or Brevo (cheaper)
- **Sender ID:** "GiveBlood" (register alphanumeric sender ID with Gambian PURA)
- **Max length:** 160 chars per segment. Keep messages under 160 when possible.
- **Inbound SMS:** MVP supports basic replies (YES/NO) via Twilio webhook

### 2.2 WhatsApp (Secondary - via WhatsApp Cloud API)
- **Why:** Most Gambians with smartphones use WhatsApp daily. Richer experience than SMS.
- **MVP scope:** One-way notifications using pre-approved message templates
- **Phase 2:** Full E2E chatbot flow (registration, alerts, responses, profile management)
- **Business Account:** Register "GiveBlood" WhatsApp Business account
- **Templates:** Must be pre-approved by Meta. Submit templates early.

### 2.3 Web Push (Tertiary - via Service Worker)
- **Why:** Free, instant, works when PWA is installed
- **Limitation:** Only works on smartphones with the PWA installed and notifications enabled
- **Implementation:** Web Push API via service worker in the React PWA

---

## 3. NOTIFICATION TYPES

### 3.1 Emergency Blood Request Alert
**Trigger:** Blood request created by hospital staff
**Channel:** All channels based on donor preference
**Priority:** HIGHEST

```
SMS (< 160 chars):
"URGENT: [blood_type] blood needed at [hospital], [city]. Reply YES to donate or NO. Info: giveblood.gm/r/[short_id]"

WhatsApp Template:
Header: "Blood Needed Urgently"
Body: "[urgency] request for [blood_type] blood at [hospital], [city]. [units] unit(s) needed. You are [distance] km away."
Buttons: "I'm Available" | "Can't Right Now"
Footer: "GiveBlood - Save Lives"

Web Push:
Title: "[urgency]: [blood_type] needed nearby"
Body: "[hospital] - [distance] km away"
Action: Opens /requests/{id}
Icon: GiveBlood logo
```

### 3.2 Response Confirmation
**Trigger:** Donor responds "available" to a request
**Channel:** Same channel they responded on + SMS as backup

```
SMS:
"Thank you! Please head to [hospital], [city]. Contact [staff_name] at [phone]. Show this SMS at the blood bank."

WhatsApp:
Same as SMS but with location pin (latitude, longitude of hospital)
```

### 3.3 Request Fulfilled / Cancelled
**Trigger:** Hospital marks request as fulfilled or cancelled
**Channel:** SMS/WhatsApp to donors who responded "available" but haven't arrived yet

```
SMS:
"Update: The [blood_type] request at [hospital] has been fulfilled. Thank you for your willingness to help!"

(Only sent to available donors who haven't been marked as arrived)
```

### 3.4 Donation Confirmation
**Trigger:** Hospital confirms donation completed
**Channel:** SMS + WhatsApp

```
SMS:
"Thank you for donating blood at [hospital]! You've helped save a life. You'll be eligible to donate again after [next_eligible_date]. - GiveBlood"

WhatsApp:
Same text + shareable card: "I just donated blood with GiveBlood! 🩸"
```

### 3.5 Eligibility Reminder
**Trigger:** Cron job, when next_eligible_date is reached
**Channel:** SMS + WhatsApp
**Frequency:** Once, on the day they become eligible again

```
SMS:
"You're eligible to donate blood again! Visit your nearest centre or wait for the next request. Thank you for being a donor. - GiveBlood"
```

### 3.6 Registration Welcome
**Trigger:** Donor completes registration
**Channel:** SMS

```
SMS:
"Welcome to GiveBlood! You're registered as [blood_type]. We'll alert you when someone nearby needs your blood type. Reply STOP to opt out."
```

### 3.7 OTP Verification
**Trigger:** Login or registration
**Channel:** SMS only

```
SMS:
"Your GiveBlood verification code is [code]. Valid for 5 minutes. Do not share this code."
```

---

## 4. WAVE DISPATCH SYSTEM

The wave system ensures donors closest to the hospital are alerted first, expanding the radius over time if the request isn't fulfilled.

### Wave Configuration (per urgency level)

| Wave | Radius | Delay (Critical) | Delay (Urgent) | Delay (Routine) |
|------|--------|-------------------|----------------|-----------------|
| 1    | 5 km   | Immediate         | Immediate      | Immediate       |
| 2    | 15 km  | +15 min           | +30 min        | +1 hour         |
| 3    | All    | +30 min           | +1 hour        | +2 hours        |

### Implementation

```php
// Pseudocode for wave dispatch

class DispatchBloodRequestAlerts implements ShouldQueue
{
    public function handle(BloodRequest $request, int $wave)
    {
        $compatibleTypes = BloodType::getCompatibleDonors($request->blood_type);
        
        $donors = Donor::query()
            ->whereIn('blood_type', $compatibleTypes)
            ->where('is_available', true)
            ->where(function ($q) {
                $q->whereNull('next_eligible_date')
                  ->orWhere('next_eligible_date', '<=', now());
            })
            ->whereDoesntHave('responses', function ($q) {
                $q->where('status', 'declined')
                  ->where('created_at', '>', now()->subHours(2));
            })
            ->when($wave < 3, function ($q) use ($request, $wave) {
                $radius = $wave === 1 ? 5 : 15;
                return $q->withinRadius(
                    $request->hospital->latitude,
                    $request->hospital->longitude,
                    $radius
                );
            })
            ->whereNotAlreadyAlerted($request->id)
            ->orderByVerified()
            ->orderByDistance($request->hospital)
            ->get();

        foreach ($donors as $donor) {
            SendDonorAlert::dispatch($donor, $request);
        }

        // Schedule next wave if request still open
        if ($wave < 3) {
            $delay = $this->getWaveDelay($request->urgency, $wave + 1);
            DispatchBloodRequestAlerts::dispatch($request, $wave + 1)
                ->delay($delay);
        }
    }
}
```

### Wave Cancellation
- When a request is fulfilled or cancelled, cancel all pending wave jobs
- Use Laravel's job batching or a `cancelled_at` check at the start of each wave job
- Track `current_wave` on the blood_request record

---

## 5. INBOUND MESSAGE HANDLING (SMS)

### Twilio Webhook
```
POST /api/webhooks/twilio/inbound

Parse incoming SMS:
  - From: donor's phone number
  - Body: donor's reply text

Routing logic:
  1. Lookup donor by phone number
  2. Check for active pending alerts for this donor
  3. Parse response:
     - "YES" / "Y" / "1" / "AVAILABLE" -> mark as accepted
     - "NO" / "N" / "0" / "CANT" -> mark as declined
     - "STOP" / "UNSUBSCRIBE" -> deactivate donor, send confirmation
     - "STATUS" -> reply with eligibility status
     - Anything else -> reply with "Reply YES to donate or NO to decline. Text STOP to unsubscribe."
```

---

## 6. DATA MODELS

### notification_logs
```
id                    - bigint, PK
donor_id              - bigint, FK -> donors, nullable
hospital_staff_id     - bigint, FK -> hospital_staff, nullable
blood_request_id      - bigint, FK -> blood_requests, nullable
channel               - enum(sms, whatsapp, push)
type                  - enum(emergency_alert, response_confirm, request_update, 
                              donation_confirm, eligibility_reminder, welcome, otp)
recipient_phone       - string(20)
message_body          - text
status                - enum(queued, sent, delivered, failed, rejected)
provider_message_id   - string(255), nullable (Twilio/Meta message ID)
error_message         - text, nullable
sent_at               - timestamp, nullable
delivered_at          - timestamp, nullable
created_at            - timestamp
```

### alert_waves
```
id                    - bigint, PK
blood_request_id      - bigint, FK -> blood_requests
wave_number           - integer (1, 2, 3)
radius_km             - integer
donors_alerted        - integer, default 0
status                - enum(pending, dispatched, cancelled)
scheduled_at          - timestamp
dispatched_at         - timestamp, nullable
created_at            - timestamp
```

---

## 7. TECHNICAL ARCHITECTURE

```
Blood Request Created
        │
        ▼
┌─────────────────┐
│  Laravel Queue   │
│  (Redis/Database)│
└────────┬────────┘
         │
         ├── Wave 1 Job (immediate)
         │      │
         │      ├── SendDonorAlert (SMS via Twilio)
         │      ├── SendDonorAlert (WhatsApp via Meta)
         │      └── SendDonorAlert (Web Push)
         │
         ├── Wave 2 Job (delayed 15-60 min)
         │      └── (same as above, wider radius)
         │
         └── Wave 3 Job (delayed 30-120 min)
                └── (same as above, all donors)

Inbound SMS (Twilio Webhook)
        │
        ▼
┌─────────────────┐
│ Parse & Route    │
│ YES -> Accept    │──→ Notify Hospital (real-time)
│ NO  -> Decline   │──→ Log response
│ STOP -> Unsub    │──→ Deactivate donor
└─────────────────┘
```

### Queue Configuration
```php
// config/queue.php
'connections' => [
    'database' => [           // MVP: use database driver
        'driver' => 'database',
        'table' => 'jobs',
        'queue' => 'default',
        'retry_after' => 90,
    ],
],

// Separate queues for priority
'sms'          => high priority (emergency alerts)
'whatsapp'     => high priority
'push'         => default priority
'reminders'    => low priority (eligibility reminders)
```

### Rate Limiting
- Twilio: ~1 msg/sec per number (account dependent)
- WhatsApp: 80 msgs/sec (business tier)
- Batch donors in chunks of 50, process sequentially
- Log all send attempts for debugging

### Retry Logic
- SMS: retry 2x with 30s delay on failure
- WhatsApp: retry 1x, fall back to SMS if WhatsApp fails
- Push: no retry (best effort)

---

## 8. WHATSAPP MESSAGE TEMPLATES

Templates must be pre-approved by Meta. Submit these:

### Template 1: emergency_blood_request
```
Category: UTILITY
Header: Blood Needed Urgently
Body: {{1}} request for {{2}} blood at {{3}}, {{4}}. {{5}} unit(s) needed. You are approximately {{6}} km away.
Footer: GiveBlood - giveblood.gm
Buttons: 
  - Quick Reply: "I'm Available"
  - Quick Reply: "Can't Right Now"

Variables:
{{1}} = urgency (CRITICAL/URGENT/ROUTINE)
{{2}} = blood_type
{{3}} = hospital_name
{{4}} = city
{{5}} = units_needed
{{6}} = distance_km
```

### Template 2: donation_thanks
```
Category: UTILITY
Body: Thank you for donating blood at {{1}}! You've helped save a life. You'll be eligible to donate again after {{2}}.
Footer: GiveBlood
```

### Template 3: welcome
```
Category: UTILITY
Body: Welcome to GiveBlood! You're registered as blood type {{1}}. We'll alert you when someone nearby needs your blood type.
Footer: GiveBlood - giveblood.gm
```

---

## 9. CRON JOBS

```php
// app/Console/Kernel.php

// Send eligibility reminders (daily at 9 AM)
$schedule->command('giveblood:send-eligibility-reminders')->dailyAt('09:00');

// Expire old requests (every 30 minutes)
$schedule->command('giveblood:expire-requests')->everyThirtyMinutes();

// Clean up old OTPs (hourly)
$schedule->command('giveblood:cleanup-otps')->hourly();
```

---

## 10. MVP CUTS

- Full WhatsApp chatbot (E2E registration, profile mgmt) -> Phase 2
- USSD gateway -> Phase 2
- Email notifications -> not planned (low email usage in Gambia)
- Notification preferences UI (granular per-type control) -> Phase 2
- Delivery receipts tracking (read receipts) -> Phase 2
- Template A/B testing -> Phase 2
- Analytics on notification performance (open rates, response rates) -> Phase 2

---

## 11. ENVIRONMENT VARIABLES

```env
# SMS - Twilio
TWILIO_SID=your_sid
TWILIO_AUTH_TOKEN=your_token
TWILIO_FROM_NUMBER=+1234567890
TWILIO_WEBHOOK_URL=https://giveblood.gm/api/webhooks/twilio/inbound

# SMS - Brevo (alternative)
BREVO_API_KEY=your_key
BREVO_SENDER_NAME=GiveBlood

# WhatsApp - Meta Cloud API
WHATSAPP_TOKEN=your_token
WHATSAPP_PHONE_NUMBER_ID=your_phone_id
WHATSAPP_BUSINESS_ACCOUNT_ID=your_ba_id
WHATSAPP_WEBHOOK_VERIFY_TOKEN=your_verify_token

# Push Notifications
VAPID_PUBLIC_KEY=your_public_key
VAPID_PRIVATE_KEY=your_private_key

# Queue
QUEUE_CONNECTION=database
```

---

## 12. ACCEPTANCE CRITERIA

- [ ] SMS sent to compatible donors when blood request is created
- [ ] Donors within 5km alerted first (Wave 1)
- [ ] Wave 2 fires after configured delay if request still open
- [ ] Wave 3 fires after configured delay if request still open
- [ ] Waves cancelled when request is fulfilled or cancelled
- [ ] Donor can reply YES via SMS and get confirmation with hospital details
- [ ] Donor can reply NO via SMS
- [ ] Donor can reply STOP to unsubscribe
- [ ] WhatsApp notification sent (one-way, template-based)
- [ ] Web push notification sent to PWA users
- [ ] All notifications logged in notification_logs table
- [ ] OTP sent for authentication
- [ ] Eligibility reminders sent on schedule
- [ ] Failed sends retry with fallback (WhatsApp -> SMS)

---

*PRD v1.0 | GiveBlood Notifications Engine | April 2026*
