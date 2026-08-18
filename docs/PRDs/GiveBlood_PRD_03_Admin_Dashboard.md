# PRD: GiveBlood Admin Dashboard
### Version 1.0 | MVP Scope

---

## 1. OVERVIEW

The Admin Dashboard is the system-wide management layer for GiveBlood. It provides a national view of donors, hospitals, blood requests, inventory levels, and platform health. Used by the GiveBlood team and potentially Ministry of Health officials.

**Target users:** GiveBlood system administrators, MoH Blood Transfusion Services staff.

**Access:** `giveblood.gm/admin` (authenticated, admin role only)

---

## 2. USER STORIES (MVP)

### System Management
- As an admin, I can view platform-wide stats: total donors, active requests, donations completed
- As an admin, I can manage hospital accounts (create, edit, deactivate)
- As an admin, I can create and manage hospital staff accounts
- As an admin, I can view and manage all registered donors
- As an admin, I can seed/edit the donation centres list

### Analytics & Reporting
- As an admin, I can see donor registration trends over time
- As an admin, I can see blood stock levels across ALL hospitals at a glance
- As an admin, I can see request fulfillment rates (% fulfilled, avg response time)
- As an admin, I can see donor distribution by blood type and region
- As an admin, I can identify blood types with the fewest registered donors

### Moderation
- As an admin, I can deactivate a donor account (spam, abuse, ineligible)
- As an admin, I can cancel any active blood request
- As an admin, I can view system logs (requests, alerts sent, responses)

---

## 3. SCREENS (MVP)

### 3.1 Login
```
Screen: /admin/login
Fields: Email + password
Role: Only users with role = super_admin can access
```

### 3.2 Dashboard (Home)
```
Screen: /admin/dashboard
Top stats row (cards):
  - Total Donors: 1,247
  - Verified Donors: 832
  - Active Requests: 3
  - Donations This Month: 47
  - Avg Response Time: 38 min

Charts:
  - Donor registrations over time (line chart, last 30 days)
  - Donors by blood type (bar chart)
  - Donors by region (bar chart)
  - Request fulfillment rate (donut: fulfilled / expired / cancelled)

National blood stock heatmap:
  Table showing all 11 hospitals x 8 blood types with color coding:
  | Hospital     | A+  | A-  | B+  | B-  | AB+ | AB- | O+  | O-  |
  | EFSTH        | 5   | 2   | 3   | 1!  | 2   | 0!! | 4   | 1!  |
  | Kanifing     | 3   | 1!  | 4   | 2   | 1!  | 1!  | 2   | 0!! |
  | ...          |     |     |     |     |     |     |     |     |

  Colors: Green (5+), Amber (2-4), Red (1), Black (0)
```

### 3.3 Donors Management
```
Screen: /admin/donors
Searchable, filterable table:
  | Name     | Phone    | Blood Type | City       | Verified | Eligible | Donations | Joined     | Actions   |
  | Fatou S. | 7XXXXXX  | O+         | Serrekunda | Yes      | Yes      | 3         | Jan 2026   | Edit/Ban  |

Filters: blood type, city, verified (yes/no), eligible (yes/no)
Search: by name or phone

Actions:
  - View full profile
  - Edit details
  - Deactivate account
  - Export to CSV
```

### 3.4 Hospitals Management
```
Screen: /admin/hospitals
List of all hospitals:
  | Hospital            | City     | Region         | Staff Accounts | Active | Actions      |
  | EFSTH               | Banjul   | Greater Banjul | 3              | Yes    | Edit / Staff |
  | Brikama District     | Brikama  | West Coast     | 1              | Yes    | Edit / Staff |

Actions:
  - Edit hospital details (name, location, phone, hours)
  - Manage staff accounts (create, edit, deactivate)
  - View hospital's request history
```

### 3.5 Requests Overview
```
Screen: /admin/requests
All blood requests across all hospitals:
  | ID   | Hospital    | Blood Type | Units | Urgency  | Status    | Responses | Posted       |
  | 142  | EFSTH       | O+         | 2     | Critical | Open      | 3/5       | 10 min ago   |
  | 141  | Brikama     | A-         | 1     | Urgent   | Fulfilled | 2/4       | 2 hours ago  |

Filters: hospital, blood type, urgency, status, date range
Actions: View details, cancel request
```

### 3.6 System Settings
```
Screen: /admin/settings
  - SMS provider config (Twilio/Brevo API keys)
  - WhatsApp Business API config
  - Alert wave timing (default: 15/30/45 min)
  - Eligibility period (default: 90 days)
  - Stock thresholds (default: low=3, critical=1)
  - Manage admin accounts
```

---

## 4. API ENDPOINTS (Laravel)

### Auth
```
POST   /api/admin/auth/login           - Admin login
POST   /api/admin/auth/logout          - Logout
```

### Dashboard Stats
```
GET    /api/admin/stats/overview        - Top-level counts
GET    /api/admin/stats/registrations   - Donor registrations over time
GET    /api/admin/stats/blood-types     - Donor count by blood type
GET    /api/admin/stats/regions         - Donor count by region
GET    /api/admin/stats/fulfillment     - Request fulfillment rates
GET    /api/admin/stats/inventory       - National stock levels (all hospitals)
```

### Donors
```
GET    /api/admin/donors               - List/search/filter donors
GET    /api/admin/donors/{id}          - Single donor detail
PUT    /api/admin/donors/{id}          - Edit donor
PUT    /api/admin/donors/{id}/status   - Activate/deactivate
GET    /api/admin/donors/export        - CSV export
```

### Hospitals
```
GET    /api/admin/hospitals            - List hospitals
POST   /api/admin/hospitals            - Create hospital
PUT    /api/admin/hospitals/{id}       - Edit hospital
GET    /api/admin/hospitals/{id}/staff - List staff
POST   /api/admin/hospitals/{id}/staff - Create staff account
PUT    /api/admin/staff/{id}           - Edit staff
```

### Requests
```
GET    /api/admin/requests             - List all requests (filterable)
GET    /api/admin/requests/{id}        - Request detail with responses
PUT    /api/admin/requests/{id}/cancel - Cancel request
```

### Settings
```
GET    /api/admin/settings             - Get system settings
PUT    /api/admin/settings             - Update settings
```

---

## 5. DATA MODELS

### admins
```
id                    - bigint, PK
name                  - string(255)
email                 - string(255), unique
password              - string(255), hashed
role                  - enum(super_admin, moh_viewer)
is_active             - boolean, default true
created_at            - timestamp
updated_at            - timestamp
```

### system_settings
```
id                    - bigint, PK
key                   - string(100), unique
value                 - text
updated_by            - bigint, FK -> admins
updated_at            - timestamp
```

Pre-seeded settings:
```
eligibility_period_days     = 90
wave_1_radius_km            = 5
wave_2_radius_km            = 15
wave_2_delay_critical_min   = 15
wave_2_delay_urgent_min     = 30
wave_2_delay_routine_min    = 60
wave_3_delay_critical_min   = 30
wave_3_delay_urgent_min     = 60
wave_3_delay_routine_min    = 120
stock_threshold_low         = 3
stock_threshold_critical    = 1
sms_provider                = twilio
whatsapp_enabled            = true
```

---

## 6. TECHNICAL NOTES

### Authorization
- Middleware: `auth:admin` for all admin routes
- Two roles:
  - `super_admin`: full access (CRUD everything)
  - `moh_viewer`: read-only access to stats and reports (for MoH officials)

### Data Seeding (Hackathon Demo)
Pre-seed for demo:
- 11 hospitals with real names, locations, and contact info
- 1 admin staff account per hospital
- 1 super_admin account
- 50-100 fake donors spread across regions and blood types
- 5-10 sample blood requests with varied statuses
- Sample inventory data

### Performance
- Stats endpoints should use database aggregation (COUNT, AVG, GROUP BY)
- Cache dashboard stats for 5 minutes (Laravel Cache)
- Donor list pagination: 25 per page

---

## 7. MVP CUTS

- Campaign management (blood drive scheduling) -> Phase 2
- PDF/Excel report exports -> Phase 2
- MoH role with custom dashboards -> Phase 2
- Audit logs viewer -> Phase 2
- Notification templates editor -> Phase 2
- Multi-tenant (multiple organizations) -> Phase 2

---

## 8. ACCEPTANCE CRITERIA

- [ ] Admin can log in and see dashboard with live stats
- [ ] Dashboard shows donor counts by blood type and region
- [ ] National blood stock table shows all hospitals with color-coded levels
- [ ] Admin can search, filter, and view donor list
- [ ] Admin can create and manage hospital accounts
- [ ] Admin can create hospital staff accounts
- [ ] Admin can view all blood requests across hospitals
- [ ] Admin can cancel a request
- [ ] Admin can deactivate a donor account
- [ ] Stats auto-refresh on page load

---

*PRD v1.0 | GiveBlood Admin Dashboard | April 2026*
