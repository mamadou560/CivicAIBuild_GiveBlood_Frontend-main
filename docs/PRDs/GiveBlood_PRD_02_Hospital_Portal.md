# PRD: GiveBlood Hospital Portal
### Version 1.0 | MVP Scope

---

## 1. OVERVIEW

The Hospital Portal is the supply-side tool for GiveBlood. Hospital blood bank staff use it to post emergency blood requests, view available donors, track responses, and confirm donations. Desktop-first but responsive.

**Target users:** Blood bank staff, nurses, and doctors at The Gambia's 11 Blood Transfusion centres.

**Access:** `giveblood.gm/hospital` (authenticated, role-based)

---

## 2. USER STORIES (MVP)

### Blood Requests
- As hospital staff, I can post an emergency blood request specifying blood type, units needed, and urgency level
- As hospital staff, I can see all active requests from my hospital
- As hospital staff, I can view real-time responses from donors (who's available, who declined)
- As hospital staff, I can mark a request as fulfilled or cancel it
- As hospital staff, I can see estimated time for donors to arrive based on their distance

### Donor Management
- As hospital staff, I can view a list of compatible donors sorted by proximity
- As hospital staff, I can see a donor's verification status and last donation date
- As hospital staff, I can confirm a donor has arrived at the hospital
- As hospital staff, I can confirm a donation was completed (updates donor's record)
- As hospital staff, I can verify a donor's blood type after their first donation

### Inventory (Basic)
- As hospital staff, I can log current blood stock levels by type
- As hospital staff, I can see which blood types are low or critical

---

## 3. SCREENS (MVP)

### 3.1 Login
```
Screen: /hospital/login
Fields:
  - Email *
  - Password *
  - Hospital auto-detected from staff account

Note: Hospital accounts are pre-created by admin.
Staff accounts created by hospital admin or system admin.
```

### 3.2 Dashboard
```
Screen: /hospital/dashboard
Shows:
  - Hospital name and location
  - Active requests: list with status indicators
    - [CRITICAL] O+ - 2 units - 3 donors responded - Posted 15 min ago
    - [URGENT] B- - 1 unit - 0 responses - Posted 5 min ago
  - Blood stock summary: mini bar chart showing units by type
    - A+ (5) | B+ (3) | O+ (1!) | O- (0!!) | ...
    - Red highlight for critically low types
  - Quick action: "New Blood Request" button (prominent)
  - Today's stats: requests posted, donors responded, donations completed
```

### 3.3 New Blood Request
```
Screen: /hospital/requests/new
Fields:
  - Blood type needed * (dropdown, includes "Any - Critical Emergency")
  - Units needed * (number, 1-10)
  - Urgency * (radio buttons):
    - CRITICAL - needed within 1 hour (red)
    - URGENT - needed within 4 hours (amber)
    - ROUTINE - needed within 24 hours (blue)
  - Patient notes (optional, internal, e.g., "maternity ward, c-section")
  - Contact person * (name of staff handling this request)
  - Contact phone * (direct line for donor coordination)

Action: "Send Alert to Donors" button
Result: 
  - Request created
  - Matching algorithm triggered
  - SMS/WhatsApp/Push sent to compatible donors in waves
  - Redirect to request tracking screen
```

### 3.4 Request Tracking
```
Screen: /hospital/requests/{id}
Shows:
  - Request details (blood type, units, urgency, time posted)
  - Donor responses in real-time:
    Table:
    | Donor Name | Blood Type | Verified | Distance | Status    | Actions        |
    | Fatou S.   | O+         | Yes      | 2.1 km   | Available | Confirm Arrival |
    | Modou J.   | O+         | No       | 5.4 km   | Available | Confirm Arrival |
    | Awa B.     | O-         | Yes      | 8.2 km   | Declined  | -              |
  
  - Response stats: X available, Y declined, Z no response
  - Alert wave status: "Wave 1 sent (5km) | Wave 2 pending in 8 min"

Actions:
  - "Confirm Arrival" -> donor arrived at hospital
  - "Confirm Donation" -> donation completed (updates donor record)
  - "Mark Fulfilled" -> all units received, close request
  - "Cancel Request" -> no longer needed
  - "Expand Search" -> manually trigger next wave early
```

### 3.5 Donor Directory
```
Screen: /hospital/donors
Searchable list of all registered donors:
  - Filter by: blood type, city/area, verification status, eligibility
  - Sort by: proximity, last donation date, total donations
  
  Table:
  | Name     | Blood Type | City       | Verified | Eligible | Last Donated | Actions      |
  | Fatou S. | O+         | Serrekunda | Yes      | Yes      | Jan 2026     | Verify / SMS |
  | Lamin D. | A+         | Banjul     | No       | Yes      | Never        | Verify / SMS |

Actions:
  - "Verify" -> mark blood type as hospital-verified
  - "SMS" -> send a direct message to donor
```

### 3.6 Blood Inventory
```
Screen: /hospital/inventory
Simple grid showing current stock:

  | Blood Type | Units in Stock | Status    | Last Updated     |
  | A+         | 5              | OK        | Today, 09:30 AM  |
  | A-         | 2              | Low       | Today, 09:30 AM  |
  | B+         | 3              | OK        | Today, 09:30 AM  |
  | O+         | 1              | Critical  | Today, 09:30 AM  |
  | O-         | 0              | Empty     | Today, 09:30 AM  |
  | ...        |                |           |                  |

Actions:
  - "Update Stock" -> inline edit units per type
  - Status auto-calculated: 0 = Empty, 1-2 = Critical, 3-4 = Low, 5+ = OK

Thresholds configurable by admin per hospital.
```

---

## 4. API ENDPOINTS (Laravel)

### Auth (Hospital Staff)
```
POST   /api/hospital/auth/login       - Email + password login
POST   /api/hospital/auth/logout      - Revoke token
```

### Blood Requests
```
POST   /api/hospital/requests              - Create new blood request
GET    /api/hospital/requests              - List hospital's requests (active + recent)
GET    /api/hospital/requests/{id}         - Get request with donor responses
PUT    /api/hospital/requests/{id}/status  - Update status (fulfilled/cancelled)
POST   /api/hospital/requests/{id}/expand  - Manually trigger next alert wave
```

### Donor Responses (from hospital side)
```
GET    /api/hospital/requests/{id}/responses     - List donor responses
PUT    /api/hospital/responses/{id}/arrived       - Confirm donor arrived
PUT    /api/hospital/responses/{id}/donated       - Confirm donation completed
```

### Donors
```
GET    /api/hospital/donors                - List/search donors (filterable)
PUT    /api/hospital/donors/{id}/verify    - Verify donor's blood type
```

### Inventory
```
GET    /api/hospital/inventory             - Get current stock levels
PUT    /api/hospital/inventory             - Update stock levels (batch update)
```

---

## 5. DATA MODELS

### hospitals
```
id                    - bigint, PK
name                  - string(255)
city                  - string(100)
region                - string(100)
latitude              - decimal(10,8)
longitude             - decimal(11,8)
phone                 - string(20)
operating_hours       - string(100)
is_active             - boolean, default true
created_at            - timestamp
updated_at            - timestamp
```

### hospital_staff
```
id                    - bigint, PK
hospital_id           - bigint, FK -> hospitals
name                  - string(255)
email                 - string(255), unique
password              - string(255), hashed
phone                 - string(20)
role                  - enum(admin, staff)
is_active             - boolean, default true
created_at            - timestamp
updated_at            - timestamp
```

### blood_requests
```
id                    - bigint, PK
hospital_id           - bigint, FK -> hospitals
staff_id              - bigint, FK -> hospital_staff
blood_type            - enum(A+, A-, B+, B-, AB+, AB-, O+, O-, any)
units_needed          - integer
units_fulfilled       - integer, default 0
urgency               - enum(critical, urgent, routine)
status                - enum(open, partially_fulfilled, fulfilled, cancelled, expired)
patient_notes         - text, nullable (internal)
contact_name          - string(255)
contact_phone         - string(20)
current_wave          - integer, default 1
wave_1_sent_at        - timestamp, nullable
wave_2_sent_at        - timestamp, nullable
wave_3_sent_at        - timestamp, nullable
expires_at            - timestamp (auto: critical=2hr, urgent=8hr, routine=48hr)
created_at            - timestamp
updated_at            - timestamp
```

### blood_inventory
```
id                    - bigint, PK
hospital_id           - bigint, FK -> hospitals
blood_type            - enum(A+, A-, B+, B-, AB+, AB-, O+, O-)
units_available       - integer, default 0
threshold_low         - integer, default 3
threshold_critical    - integer, default 1
updated_by            - bigint, FK -> hospital_staff
updated_at            - timestamp
```

---

## 6. MATCHING ALGORITHM

When a blood request is created:

```
1. Determine compatible donor blood types (using compatibility matrix)
2. Query donors WHERE:
   - blood_type IN (compatible_types)
   - is_available = true
   - is_eligible (next_eligible_date IS NULL OR next_eligible_date <= today)
   - has not declined a request in last 2 hours (prevent alert fatigue)
3. Sort by:
   - Verified donors first
   - Then by proximity (haversine distance from hospital)
4. Send alerts in waves:
   - Wave 1 (immediate): donors within 5km radius
   - Wave 2 (+15 min for critical, +30 min for urgent, +1hr for routine): within 15km
   - Wave 3 (+30 min / +1hr / +2hr): all compatible donors nationally
5. Waves dispatched via Laravel Queue jobs (delayed dispatch)
6. If request fulfilled before next wave, cancel pending wave jobs
```

---

## 7. TECHNICAL NOTES

### Hospital Authentication
- Email + password (not OTP, since these are institutional accounts)
- Laravel Sanctum with SPA cookie auth for the portal
- Accounts pre-seeded for the 11 centres; staff accounts created by hospital admin

### Real-time Updates
- Request tracking page uses polling (every 15 seconds) for MVP
- Phase 2: upgrade to WebSockets (Laravel Reverb or Pusher) for true real-time

### Data Seeding
- Pre-seed all 11 hospitals with location data
- Pre-seed blood inventory at zero for all types
- Create one admin staff account per hospital for hackathon demo

---

## 8. MVP CUTS

- Real-time WebSocket updates -> polling for MVP
- Detailed reporting/analytics -> Admin Dashboard PRD
- Appointment scheduling for routine donations -> Phase 2
- Walk-in donation logging (non-request) -> Phase 2
- Multi-hospital staff accounts -> Phase 2
- Audit trail for inventory changes -> Phase 2

---

## 9. ACCEPTANCE CRITERIA

- [ ] Hospital staff can log in with email/password
- [ ] Staff can post a new blood request with type, units, and urgency
- [ ] System sends SMS alerts to compatible, eligible, nearby donors
- [ ] Staff can see donor responses in real-time (polling)
- [ ] Staff can confirm donor arrival and completed donation
- [ ] Donor's record auto-updates (last_donation_date, next_eligible_date, total_donations)
- [ ] Staff can view and update blood inventory
- [ ] Staff can verify a donor's blood type
- [ ] Requests auto-expire based on urgency level
- [ ] Alert waves fire on schedule (queue jobs)

---

*PRD v1.0 | GiveBlood Hospital Portal | April 2026*
