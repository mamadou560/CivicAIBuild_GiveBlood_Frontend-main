# PROJECT INITIATION DOCUMENT (PID)
# "GiveBlood" - Blood Donor Platform for The Gambia
### (GiveBlood - Save Lives, One Donation at a Time)

---

## 1. PROJECT OVERVIEW

### 1.1 Problem Statement

Every week in The Gambia, urgent requests for blood donors circulate on WhatsApp groups and Facebook pages. There is no central system to find compatible donors quickly. The process is entirely informal: someone posts "URGENT: O+ blood needed at EFSTH", and hopes a willing donor sees it in time.

Key facts:
- Up to 54% of blood transfusions in The Gambia (critical for women and children) face limitations due to supply shortages
- Only 24.1% of the 15,000-20,000 units collected annually come from voluntary unpaid donors; the rest are family/replacement donors
- The Gambia has 7.2 donations per 1,000 inhabitants, below the WHO benchmark of 10 per 1,000
- 11 Blood Transfusion centres exist across the country (EFSTH, Kanifing, Bundung Maternal, Brikama, Bwiam, Soma, Bansang, Basse, and others)
- The Blood Transfusion Services directorate faces significant challenges recruiting voluntary donors
- Cultural misconceptions about blood donation persist, with many believing it has negative health effects

### 1.2 Proposed Solution

**GiveBlood** is a platform that connects blood donors with patients and hospitals in real-time across The Gambia. It maintains a registry of voluntary donors searchable by blood type, location, and availability, and enables hospitals and individuals to send targeted emergency requests to compatible donors nearby.

### 1.3 Vision

Every Gambian who needs blood gets it on time. No more WhatsApp prayers.

### 1.4 Project Name

**GiveBlood** - a direct call to action. No explanation needed. Target domain: `giveblood.gm`

---

## 2. OBJECTIVES

### 2.1 Primary Objectives

1. Build a centralized, searchable registry of voluntary blood donors in The Gambia
2. Enable real-time emergency blood requests that reach compatible donors within minutes
3. Reduce the time between a blood request and a donor arriving at the hospital
4. Increase the base of regular voluntary blood donors nationally

### 2.2 Secondary Objectives

5. Provide hospitals/blood banks with inventory management tools
6. Track donation history for donor safety (minimum 3-month gap between donations)
7. Run awareness campaigns and gamified incentives to normalize blood donation
8. Generate data for the Ministry of Health on blood supply patterns and gaps

---

## 3. STAKEHOLDERS

| Stakeholder | Role | Interest Level |
|-------------|------|---------------|
| Ministry of Health - Blood Transfusion Services | Primary institutional partner, data authority | HIGH |
| EFSTH (Edward Francis Small Teaching Hospital) | Largest hospital, highest demand for blood | HIGH |
| Regional hospitals (Brikama, Bwiam, Soma, Bansang, Basse) | Distributed demand points | HIGH |
| Voluntary blood donors (public) | Core users - the supply side | HIGH |
| Patients and families | Demand side - people in need | HIGH |
| WHO Gambia | Technical guidance, funding potential | MEDIUM |
| Gambia Red Cross Society | Existing blood drive organizer | MEDIUM |
| WhatsOnGambia / social media groups | Current informal channel, potential awareness partner | MEDIUM |
| PURA / MoCDE | Regulatory alignment | LOW |
| Telecom operators (Africell, QCell, Comium) | SMS/USSD integration, zero-rating | MEDIUM |

---

## 4. SCOPE

### 4.1 In Scope (MVP)

**Consumer/Donor App (Mobile-first PWA)**
- Donor registration: name, blood type, location, phone, health screening questionnaire
- Donor profile: donation history, eligibility status, badges/achievements
- Emergency alerts: push notification + SMS + WhatsApp when compatible blood is needed nearby
- Respond to requests: "I'm available" / "Can't right now" with one tap
- Find nearest donation centre with directions
- Educational content on blood donation myths vs facts

**Hospital/Blood Bank Portal**
- Submit emergency blood requests (blood type, urgency level, hospital location)
- View available donors by blood type and proximity
- Track incoming donor responses in real-time
- Blood inventory management (units in stock by type)
- Donation scheduling and appointment management

**Notifications Engine**
- SMS alerts for non-smartphone users (critical for reach)
- WhatsApp integration (where most requests already happen)
- Push notifications for PWA users
- Escalation: if no response in 15 min, widen radius; if 30 min, blast all compatible donors

**Admin Dashboard**
- Donor registry analytics (total donors, by blood type, by region)
- Request/response metrics (avg time to find donor, fulfillment rate)
- Blood stock levels across all 11 transfusion centres
- Campaign management (schedule blood drives, track turnout)

### 4.2 Out of Scope (Future Phases)

- Blood delivery logistics (e.g., Zipline drone model)
- Automated lab testing integration
- Cross-border donor matching (Senegal, ECOWAS)
- Paid blood donation (against WHO recommendations, voluntary only)
- Full EMR/EHR integration

---

## 5. SOLUTION ARCHITECTURE

### 5.1 System Components

```
DONOR APP (PWA)          HOSPITAL PORTAL           ADMIN DASHBOARD
─────────────           ──────────────           ───────────────
Register/Login          Post blood request        Donor analytics
View profile            View compatible donors    Stock levels
Receive alerts          Track responses           Campaign mgmt
Respond to requests     Manage inventory          Regional data
Find donation centre    Schedule appointments     Reports
Share on social media   Confirm donations

                    ┌─────────────────┐
                    │   LARAVEL API   │
                    │   + MySQL DB    │
                    │   + Queue Jobs  │
                    └────────┬────────┘
                             │
              ┌──────────────┼──────────────┐
              │              │              │
        SMS Gateway    WhatsApp API    Push Notifs
        (Africell/     (Cloud API)    (Web Push)
         QCell)
```

### 5.2 Tech Stack

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| Frontend (Donor) | React PWA | Offline-capable, installable, no app store needed |
| Frontend (Hospital) | React web app | Desktop-friendly for hospital staff |
| Backend | Laravel | API-first, queues for async notifications, Sanctum auth |
| Database | MySQL | Reliable, well-supported, easy to host locally |
| SMS | Africell/QCell API or Twilio | Reach non-smartphone users (critical) |
| WhatsApp | WhatsApp Cloud API | Where requests already happen organically |
| Maps | OpenStreetMap / Leaflet | Free, works offline, good Gambia coverage |
| Hosting | VPS (African provider or local) | Data sovereignty, low latency |

### 5.3 Data Model (Core Entities)

```
DONORS
- id, name, phone, email, blood_type, location (lat/lng)
- region, health_screening_status, last_donation_date
- is_eligible (auto-calculated: 3 months since last donation)
- notification_preference (sms/whatsapp/push)
- total_donations, created_at

BLOOD_REQUESTS
- id, hospital_id, blood_type, units_needed, urgency (critical/urgent/routine)
- status (open/partially_fulfilled/fulfilled/expired)
- radius_km, created_at, fulfilled_at

DONOR_RESPONSES
- id, request_id, donor_id, status (accepted/declined/no_response)
- responded_at, arrived_at, donated_at

HOSPITALS
- id, name, location, region, contact_phone
- blood_stock (JSON: {A+: 5, O-: 2, ...})

DONATIONS (confirmed, completed donations)
- id, donor_id, hospital_id, request_id (nullable for walk-ins)
- blood_type, units, donated_at, next_eligible_date
```

---

## 6. KEY FEATURES DEEP DIVE

### 6.1 Smart Matching Algorithm

When a hospital posts a request:
1. Query all eligible donors with matching blood type
2. Sort by proximity (nearest first)
3. Filter out donors who donated in last 3 months
4. Filter out donors who declined in last 24 hours (avoid alert fatigue)
5. Send alerts in waves:
   - Wave 1 (0 min): Donors within 5km
   - Wave 2 (15 min): Donors within 15km
   - Wave 3 (30 min): All compatible donors nationally
   - Wave 4 (45 min): Compatible donors + universal donors (O-)

### 6.2 SMS-First Design

Most Gambians don't have smartphones. The platform MUST work via SMS:
- Register: Send "JOIN A+" to shortcode -> registered as blood type A+
- Receive alert: "URGENT: A+ blood needed at EFSTH Banjul. Reply YES if available or NO"
- Respond: Reply "YES" -> hospital gets notified, donor gets directions via SMS
- Check status: Send "STATUS" -> "You are eligible to donate. Last donation: 4 months ago"

### 6.3 WhatsApp Bot

For smartphone users:
- Same registration flow but richer (photo of blood type card, location sharing)
- Emergency alerts with hospital map link
- Donation reminders ("You're eligible to donate again!")
- Share donation badges on WhatsApp status

### 6.4 Gamification & Incentives

- **Donation streak badges**: Bronze (1), Silver (3), Gold (5), Platinum (10)
- **Leaderboard**: Top donors by region (anonymous or opt-in)
- **Certificates**: Digital certificate after each donation (shareable)
- **Partner perks**: Discounts from local businesses for regular donors (restaurants, phone credit)
- **Community challenges**: "Brikama vs Serrekunda: which region donates more this month?"

---

## 7. AFRICAN CASE STUDIES & LESSONS

### 7.1 LifeBank (Nigeria) - The Success Story
- On-demand delivery of blood to hospitals using cold-chain logistics
- Served 500+ hospitals
- Expanded to Kenya
- **Lesson for GiveBlood:** Started by solving the logistics/matching problem first, expanded to delivery later

### 7.2 Damu Sasa (Kenya) - The Platform Model
- 43,000+ registered donors, 10,000+ medical professionals
- Connects donors, hospitals, blood banks, and logistics in one platform
- **Lesson for GiveBlood:** Succeeded because it made hospital workflows MORE efficient, not more complicated. Provided training and ongoing support. Other apps in Uganda and Zambia failed because hospitals never participated.

### 7.3 Senegal (ICT-based Donor Network)
- Uses SMS, email, and app to maintain a national donor registry
- Public awareness campaigns integrated into the platform
- **Lesson for GiveBlood:** SMS-first approach works in West African context. Same mobile infrastructure as Gambia.

### 7.4 Zipline (Rwanda) - Drone Delivery
- Delivers blood via drone to remote hospitals in 30 minutes
- Required cross-sectoral government support to succeed
- **Lesson for GiveBlood:** Don't start with drones. Start with matching. If delivery becomes a bottleneck later, explore logistics partnerships.

### 7.5 Key Failure Patterns
- Apps in Uganda and Zambia failed because hospitals didn't participate. "No clear value to the hospital."
- Swift Lab (Kenya drones) was blocked by unclear aviation and health regulations
- Most blood tech startups never make it past pilot phase because they don't align with national health systems
- **Critical lesson:** Build WITH the Ministry of Health, not around them. Get institutional buy-in from day one.

---

## 8. RISKS & MITIGATIONS

| Risk | Severity | Mitigation |
|------|----------|------------|
| Low donor registration | HIGH | Partner with universities, mosques, churches for drives. Gamification. Media partnerships (WhatsOnGambia). |
| Hospital non-adoption | HIGH | Co-design with hospital staff. Make their workflow easier, not harder. Start with EFSTH as pilot. |
| SMS costs | MEDIUM | Negotiate with Africell/QCell for zero-rated shortcode. Or partner with WHO/Red Cross for funding. |
| Cultural resistance to donation | MEDIUM | Involve religious leaders (Imams, pastors) in awareness campaigns. Use testimonials from beneficiaries. |
| Data privacy concerns | MEDIUM | Minimal data collection. Clear consent. Donors control their visibility. |
| Donor fatigue (too many alerts) | MEDIUM | Smart matching limits alerts to relevant requests. Cooldown periods. Opt-in frequency settings. |
| Internet connectivity | LOW | SMS-first design means platform works without internet. PWA caches data offline. |
| Blood type verification | MEDIUM | Require photo of blood type card or hospital-verified blood type. Flag unverified donors. |

---

## 9. IMPLEMENTATION ROADMAP

### Phase 1: Foundation (Months 1-3)
- MoU with Ministry of Health / Blood Transfusion Services
- Pilot with EFSTH as first hospital partner
- Build core: donor registration, blood request posting, SMS alerts
- Recruit first 500 donors via university blood drives
- Launch WhatsApp bot (basic)

### Phase 2: Scale (Months 4-6)
- Expand to Kanifing, Brikama, Bundung Maternal hospitals
- Hospital portal with inventory management
- Gamification system (badges, leaderboard)
- Media campaign with WhatsOnGambia and community radio
- Target: 2,000 donors

### Phase 3: National (Months 7-12)
- All 11 Blood Transfusion centres onboarded
- Admin dashboard for MoH with national analytics
- Scheduled blood drive management
- Partner perks program
- Target: 5,000+ donors
- USSD fallback for feature phones

### Phase 4: Ecosystem (Year 2)
- Integration with hospital management systems
- Predictive analytics: forecast blood demand by season (malaria season = higher demand)
- Cross-border pilot with Senegal
- API for third-party health apps

---

## 10. SUCCESS METRICS

| Metric | Target (6 months) | Target (12 months) |
|--------|-------------------|-------------------|
| Registered donors | 2,000 | 5,000 |
| Active donors (donated in last 12 months) | 500 | 2,000 |
| Avg time to find compatible donor | < 2 hours | < 45 minutes |
| Request fulfillment rate | 60% | 85% |
| Hospitals onboarded | 3 | 11 (all centres) |
| Voluntary donation rate | 30% | 50% (from current 24.1%) |
| Repeat donors (2+ donations) | 20% | 40% |

---

## 11. BUDGET ESTIMATE (Year 1)

| Item | Estimated Cost |
|------|---------------|
| VPS Hosting (annual) | $240 |
| SMS Gateway (10,000 msgs/month) | $1,200 |
| WhatsApp Cloud API | Free (first 1,000 convos/month) |
| Domain + SSL | $30 |
| Development (team volunteer time) | In-kind |
| Marketing (social media, radio) | $500 |
| Blood drive logistics (events) | $1,000 |
| **Total Year 1** | **~$3,000** |

Potential funding: WHO Gambia, Red Cross, Global Blood Fund, MoH budget allocation

---

## 12. TEAM REQUIREMENTS

| Role | Responsibility | Status |
|------|---------------|--------|
| Project Lead | Coordination, stakeholder management | Needed |
| Backend Developer | Laravel API, database, SMS/WhatsApp integration | Needed |
| Frontend Developer | React PWA, hospital portal | Needed |
| UI/UX Designer | User flows, mobile-first design | Needed |
| Health Sector Liaison | MoH relationship, hospital onboarding | Needed |
| Community Manager | Donor recruitment, social media, campaigns | Needed |

---

## 13. NEXT STEPS

1. **Secure domain**: Register `giveblood.gm`
2. **Stakeholder meeting**: Approach MoH Blood Transfusion Services director for partnership
3. **Hospital visit**: Shadow blood request process at EFSTH to map current workflow
4. **Donor survey**: Post on WhatsOnGambia / WA groups to gauge donor willingness and preferences
5. **MVP design**: Wireframes for donor app, hospital portal, SMS flows
6. **Recruit team**: Find developers, designer, and health liaison
7. **Build Phase 1**: Core matching + SMS alerts

---

*Document Version: 1.0*
*Date: April 2026*
*Author: Team GiveBlood*
*Status: Draft - For Review*
