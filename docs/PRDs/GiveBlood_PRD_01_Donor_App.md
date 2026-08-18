# PRD: GiveBlood Donor App (PWA)
### Version 1.0 | MVP Scope

---

## 1. OVERVIEW

The Donor App is the public-facing side of GiveBlood. It's a mobile-first Progressive Web App where Gambian citizens register as blood donors, receive emergency blood requests, and manage their donor profile. No app store download required.

**Target users:** Gambian citizens aged 18-65 willing to donate blood.

**Access:** `giveblood.gm` (installable PWA)

---

## 2. USER STORIES (MVP)

### Registration & Profile
- As a donor, I can register with my name, phone, blood type, location, and age so I'm in the system
- As a donor, I can view my profile showing my blood type, verification status, and donation history
- As a donor, I can update my phone number and location
- As a donor, I can set my availability status (available / temporarily unavailable)
- As a donor, I can see my eligibility status ("You can donate" or "Wait until [date]" based on 3-month rule)

### Emergency Alerts & Responses
- As a donor, I receive a notification when compatible blood is needed near me
- As a donor, I can respond to a request with "I'm available" or "Can't right now" with one tap
- As a donor, I can see the requesting hospital name, location, and urgency level
- As a donor, I can view directions to the hospital
- As a donor, I can see my response history (requests I responded to)

### Information
- As a donor, I can see a list of the 11 blood transfusion centres with locations and contact info
- As a donor, I can read FAQs about blood donation (myths vs facts, eligibility, process)

---

## 3. SCREENS (MVP)

### 3.1 Onboarding / Registration
```
Screen: /register
Fields:
  - Full name *
  - Phone number * (with +220 prefix)
  - Age *
  - Blood type * (dropdown: A+, A-, B+, B-, AB+, AB-, O+, O-)
  - "I don't know my blood type" checkbox (registers as unknown, prompted to visit a centre)
  - City / Area * (dropdown: Banjul, Serrekunda, Bakau, Brikama, Farafenni, Basse, etc.)
  - Gender * (Male / Female)
  - Notification preference * (SMS / WhatsApp / Both)
  - Consent checkbox: "I agree to receive emergency blood request alerts"

Action: "Register as Donor" button
Result: Account created, SMS verification code sent, redirect to profile

Validation:
  - Age must be 18-65
  - Phone must be valid Gambian number (7 digits after country code)
  - Blood type required unless "I don't know" is checked
```

### 3.2 Login
```
Screen: /login
Method: Phone number + OTP (SMS)
No passwords. Simple, secure, works for everyone.
```

### 3.3 Dashboard / Home
```
Screen: /dashboard
Shows:
  - Greeting: "Hi [name]"
  - Blood type badge: "O+" (with verified/unverified indicator)
  - Eligibility status: "You can donate" (green) or "Wait until June 15" (amber)
  - Availability toggle: Available / Unavailable
  - Active requests nearby (if any): card with hospital name, blood type, urgency
  - Stats: "You've saved [X] lives" (total donations)
  - Quick link: "Find nearest donation centre"
```

### 3.4 Emergency Request Alert
```
Screen: /requests/{id}  (also shown as push/SMS notification)
Shows:
  - Urgency badge: CRITICAL (red) / URGENT (amber) / ROUTINE (blue)
  - Blood type needed: "B+ needed"
  - Units needed: "2 units"
  - Hospital: "EFSTH, Banjul"
  - Distance: "3.2 km from you"
  - Time posted: "12 minutes ago"
  - Map with directions (OpenStreetMap)

Actions:
  - "I'm Available" button (green) -> confirms, notifies hospital
  - "Can't Right Now" button (grey) -> declines, no penalty
```

### 3.5 Profile
```
Screen: /profile
Shows:
  - Name, phone, blood type, location
  - Verification status: "Verified" (green check) or "Unverified - visit a centre to verify"
  - Donation history: list of past donations with date, hospital
  - Next eligible date
  - Edit button for phone/location/availability

Actions:
  - "Edit Profile"
  - "Temporarily Unavailable" toggle (e.g., travelling, sick, pregnant)
  - "Deactivate Account"
```

### 3.6 Donation Centres
```
Screen: /centres
List of 11 blood transfusion centres:
  - Name
  - Location (with map pin)
  - Phone number
  - Operating hours
  - "Get Directions" button (opens map)
```

### 3.7 FAQ / Education
```
Screen: /faq
Static content:
  - "Is blood donation safe?" -> Yes, brief explanation
  - "How often can I donate?" -> Every 3 months
  - "Does it hurt?" -> Brief, honest answer
  - "Who can donate?" -> Age 18-65, weight > 50kg, no recent illness
  - "How long does it take?" -> ~30 minutes
  - "What blood types are most needed?" -> O+ and O- (universal)
```

---

## 4. API ENDPOINTS (Laravel)

### Auth
```
POST   /api/auth/register          - Register new donor
POST   /api/auth/otp/send          - Send OTP to phone
POST   /api/auth/otp/verify        - Verify OTP, return token
POST   /api/auth/logout             - Revoke token
```

### Donor Profile
```
GET    /api/donor/profile           - Get current donor profile
PUT    /api/donor/profile           - Update profile (phone, location, availability)
GET    /api/donor/donations         - Get donation history
PUT    /api/donor/availability      - Toggle available/unavailable
```

### Blood Requests
```
GET    /api/requests/active         - Get active requests matching donor's blood type
GET    /api/requests/{id}           - Get single request details
POST   /api/requests/{id}/respond   - Respond to request (available/unavailable)
GET    /api/requests/history        - Past requests donor responded to
```

### Centres
```
GET    /api/centres                 - List all donation centres
GET    /api/centres/{id}            - Single centre details
```

---

## 5. DATA MODELS

### donors
```
id                    - bigint, PK
name                  - string(255)
phone                 - string(20), unique, indexed
blood_type            - enum(A+, A-, B+, B-, AB+, AB-, O+, O-, unknown)
age                   - integer
gender                - enum(male, female)
city                  - string(100)
latitude              - decimal(10,8), nullable
longitude             - decimal(11,8), nullable
is_verified           - boolean, default false (hospital verifies on first donation)
is_available          - boolean, default true
notification_pref     - enum(sms, whatsapp, both), default both
last_donation_date    - date, nullable
next_eligible_date    - date, nullable (auto: last_donation + 90 days)
total_donations       - integer, default 0
otp_code              - string(6), nullable
otp_expires_at        - timestamp, nullable
created_at            - timestamp
updated_at            - timestamp
```

### donor_responses
```
id                    - bigint, PK
donor_id              - bigint, FK -> donors
blood_request_id      - bigint, FK -> blood_requests
status                - enum(accepted, declined, no_response)
responded_at          - timestamp, nullable
arrived_at            - timestamp, nullable (hospital confirms arrival)
donated_at            - timestamp, nullable (hospital confirms donation)
created_at            - timestamp
```

---

## 6. NOTIFICATIONS

### SMS (via Twilio/Brevo)
```
Registration:     "Welcome to GiveBlood! You're registered as [blood_type]. We'll alert you when someone needs your blood. Reply STOP to unsubscribe."

Emergency Alert:  "URGENT: [blood_type] blood needed at [hospital], [city]. Reply YES if you can donate now or NO. More info: giveblood.gm/r/[id]"

Response YES:     "Thank you! Please head to [hospital]. Show this SMS at the blood bank. Directions: [map_link]"

Reminder:         "You're eligible to donate blood again! Visit your nearest centre: giveblood.gm/centres"
```

### WhatsApp (MVP: one-way notifications via WhatsApp Cloud API)
```
Same content as SMS but with richer formatting:
- Hospital location map embed
- One-tap "I'm Available" button (message template with quick reply)
- Donation centre list with clickable phone numbers
```

### Push Notifications (Web Push via service worker)
```
Title: "Blood needed nearby"
Body: "[blood_type] needed at [hospital] - [distance] km away"
Action: Opens /requests/{id}
```

---

## 7. TECHNICAL NOTES

### PWA Requirements
- Service worker for offline caching (centre list, FAQ, profile)
- Web app manifest for "Add to Home Screen"
- Push notification permission prompt (on first login, not registration)
- Responsive: works on 320px+ screens

### Authentication
- Phone + OTP only (no passwords)
- Laravel Sanctum for API token management
- OTP valid for 5 minutes, max 3 attempts
- Rate limit: 1 OTP per 60 seconds per phone number

### Location
- Request GPS permission on registration (optional, not blocking)
- If denied, use city/area dropdown for approximate matching
- Used for proximity sorting in emergency requests

### Blood Type Compatibility Matrix (for matching)
```
Patient needs -> Compatible donor types:
A+  -> A+, A-, O+, O-
A-  -> A-, O-
B+  -> B+, B-, O+, O-
B-  -> B-, O-
AB+ -> Any (universal recipient)
AB- -> A-, B-, AB-, O-
O+  -> O+, O-
O-  -> O- (universal donor)
```

---

## 8. MVP CUTS (What we're NOT building in 2 days)

- Gamification (badges, leaderboard) -> Phase 2
- USSD registration -> Phase 2
- WhatsApp chatbot (full E2E flow) -> Phase 2
- Health screening questionnaire -> Phase 2
- Social sharing -> Phase 2
- Multi-language support -> Phase 2
- Offline-first sync -> Phase 2 (PWA caches static content only for MVP)

---

## 9. ACCEPTANCE CRITERIA

- [ ] Donor can register with phone + OTP
- [ ] Donor can view and edit their profile
- [ ] Donor receives SMS when compatible blood is needed
- [ ] Donor can respond "available" or "can't right now"
- [ ] Donor can view requesting hospital location and directions
- [ ] Donor can see list of donation centres
- [ ] Donor can toggle availability status
- [ ] Eligibility auto-calculated (3-month rule)
- [ ] PWA installable on mobile

---

*PRD v1.0 | GiveBlood | April 2026*
