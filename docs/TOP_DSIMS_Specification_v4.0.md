# Top DSIMS — System Specification v4.0

**Product name:** Top DSIMS (TOP Driving School Information Management System)  
**Document type:** Product & technical requirements specification  
**Status:** Active baseline for implementation  
**Audience:** Product owners, engineers, QA, school operations leadership

---

## 0. Product Vision

Top DSIMS is a modern, professional **Driving School Information Management System** that unifies the full school lifecycle—enrollment, learning, scheduling, fleet, fuel, maintenance, safety, finance, HR, and analytics—into one secure, audit-ready platform.

It is designed for single-yard schools and multi-branch operators who need:

- **Operational control** — every training hour, vehicle kilometer, and fee is traceable.
- **Learner outcomes** — competency-based readiness, not guesswork, before the official exam.
- **Financial clarity** — billed vs collected, installments, refunds, and a clean ledger export.
- **Safety & compliance** — evidence-backed accidents, document expiry locks, and immutable audit trails.
- **Modern delivery** — role-based web portals, offline-capable mobile field apps, public certificate verification, and adapter-based integrations.

### Product surfaces (aligned to this workspace)

| Surface              | Purpose                                                    |
| -------------------- | ---------------------------------------------------------- |
| Admin / staff portal | Management, Registrar, Accountant, Mechanic workspaces     |
| App portal           | Trainee, Trainer, and Guardian experiences                 |
| Public website       | Marketing, admissions entry, certificate verification      |
| Backend API          | NestJS `/api/v1` domain services, auth, jobs, integrations |

### Design principles for a modern IMS

1. **One source of truth** across branches, roles, and devices.
2. **Evidence by default** — photos, GPS, timestamps, and hashes on critical field events.
3. **Rules on the server** — scheduling locks, fuel variance, maintenance overdue, and safety flags cannot be bypassed by a client.
4. **Offline-first field ops** for trainers in low-connectivity yards.
5. **Privacy & least privilege** with MFA for staff and scoped data access.
6. **Composable integrations** — payments, SMS, maps, telematics, and accounting behind adapters.
7. **Measurable outcomes** — KPIs for utilization, collection, pass rate, downtime, and safety.

## 1. Executive Summary

Top DSIMS v4.0 is a complete, end-to-end operating platform for a modern
driving school: one role-based system that runs enrollment, learning,
scheduling, fleet, finance, safety and reporting, with every vehicle and
trainer decision backed by automated rules, evidence capture, and an
immutable audit trail. It elevates classic school operations into a
professional information management system suitable for regulated,
multi-branch, mobile-first delivery.

### 1.1 The problem

A typical driving school runs on paper registers, phone calls and
spreadsheets. This causes five recurring losses:

- Revenue leakage: unpaid balances, undiscounted off-peak slots, and
  no-shows that waste a vehicle and a trainer.

- Fuel and mileage disputes: fuel is requested by estimate, so
  over-requesting and pilferage are hard to prove.

- Unplanned vehicle downtime: missed services lead to breakdowns in
  the middle of a training day.

- Safety blind spots: accidents are remembered, not recorded, so
  repeat-risk trainers are not identified.

- Weak learner outcomes: trainees cannot see their progress and the
  school cannot show who is ready for the official exam.

### 1.2 Core operating rules (retained)

All established core rules stay exactly as specified and are not weakened by this
version:

- Unified RBAC portal with Management, Registrar, Trainer and Trainee
  roles.

- Slot-based dynamic pricing and walk-in registration.

- QR attendance with GPS and timestamp.

- Mandatory post-training odometer upload with photo.

- Fuel entitlement formula: Delta_KM = Current_Odometer −
  Last_Refuel_Odometer; Expected_Liters = Delta_KM / Baseline_kmL.

- Mandatory 6-month (180-day) maintenance cycle with 30/14/3-day
  alerts and automatic Out of Service status.

- Accident reports with photos, automatic GPS pin, severity levels
  1--3, and an automatic safety flag when a trainer's confirmed
  accidents exceed 2.

### 1.3 Modern capabilities delivered in this specification

Building on the retained core rules, Top DSIMS v4.0 delivers a full
professional IMS feature set. The main capabilities are:

- Multi-branch / multi-yard tenancy: shared catalog with
  branch-scoped schedules, fleet, cashiers, and reporting.

- Self-service trainee journey: online package browse, document
  upload, installment tracking, and slot self-booking within policy.

- Real-time operations board: live vehicle status, today's sessions,
  open alerts, and one-click substitutions.

- Digital identity & verification: QR badges, public certificate
  verification page, and document vault with expiry automation.

- Payments and finance: installments, mobile-money and bank gateways,
  invoices, refunds and a financial ledger.

- Competency-based training: a skills checklist and road-test scoring
  so readiness for the official exam is measured, not guessed.

- Fleet intelligence: optional GPS/OBD-II telematics, geofencing,
  driver-behavior scoring, tyre and spare-parts inventory, insurance
  and roadworthiness tracking, and cost-per-km analytics.

- Fair safety governance: fault review before an accident counts
  toward the trainer flag, plus a formal appeal and clearance
  workflow.

- Operational resilience: offline-first mobile app, vehicle
  substitution on breakdown, waitlists, weather cancellations and
  no-show policy.

- Communication and access: SMS, push, email and Telegram
  notifications; Amharic, Afan Oromo and English interfaces; guardian
  view for minors.

- Trust and compliance: verifiable digital certificates, immutable
  audit log, MFA, data-protection controls and backups.

- Management analytics: KPI dashboards, forecasting and scheduled
  report delivery.

### 1.4 Expected outcomes

| Outcome \| Target after 12 months \|

| --- \| --- \|

| Unplanned vehicle downtime \| Reduced by 60% \|

| Fuel cost per training hour \| Reduced by 10--15% \|

| Overdue 6-month services \| 0 \|

| Collected vs. billed fees \| Above 97% \|

| First-attempt exam pass rate \| Increased by 15 percentage points \|

| Registrar time per walk-in enrollment \| Under 5 minutes \|

These targets are planning assumptions to be validated against the
school's own baseline data during Phase 1.

## 2. Product Capabilities and Modern Enhancements

Top DSIMS v4.0 specifies 40+ capabilities across 12 modules, plus
platform-wide modern IMS concerns (multi-branch, self-service, real-time
ops, and digital verification). Features marked Core are required for
go-live; Plus features follow in later phases (see the roadmap).

| \# \| Module \| New feature \| Primary users \| Priority \|

| --- \| --- \| --- \| --- \| --- \|

| 1 \| Enrollment \| Installment plans with automatic due-date reminders
\| Trainee, Registrar \| Core \|

| 2 \| Enrollment \| Mobile-money and bank gateway checkout (Telebirr,
CBE Birr, Chapa or equivalent) \| Trainee, Registrar \| Core \|

| 3 \| Enrollment \| Digital invoices, receipts and refund workflow \|
Registrar, Management \| Core \|

| 4 \| Enrollment \| Waitlist for full slots with auto-offer when a seat
opens \| Trainee \| Plus \|

| 5 \| Enrollment \| Promo codes, referral credit and group discounts \|
Management \| Plus \|

| 6 \| Learning \| Driving skills competency checklist per license class
\| Trainer, Trainee \| Core \|

| 7 \| Learning \| Road-test scoring sheet with examiner comments \|
Trainer, Management \| Core \|

| 8 \| Learning \| Adaptive mock exams that target weak topics \|
Trainee \| Plus \|

| 9 \| Learning \| Verifiable digital certificate with QR validation
page \| Trainee, public \| Core \|

| 10 \| Scheduling \| Smart scheduling engine (trainer, vehicle, yard,
trainee constraints) \| Registrar \| Core \|

| 11 \| Scheduling \| Trainee self-reschedule within policy window \|
Trainee \| Core \|

| 12 \| Scheduling \| No-show and late-cancellation policy with fee
rules \| Management \| Plus \|

| 13 \| Scheduling \| Weather and emergency bulk-cancel with
auto-rebooking \| Management \| Plus \|

| 14 \| Field ops \| Offline-first trainer app with sync on reconnect \|
Trainer \| Core \|

| 15 \| Field ops \| Pre-trip and post-trip vehicle inspection checklist
\| Trainer \| Core \|

| 16 \| Fleet \| Optional GPS/OBD-II telematics integration \|
Management \| Plus \|

| 17 \| Fleet \| Geofenced training zones with exit alerts \| Management
\| Plus \|

| 18 \| Fleet \| Driver-behavior score (harsh braking, speeding, idling)
\| Management, Trainer \| Plus \|

| 19 \| Fleet \| Insurance, registration and roadworthiness expiry
tracker \| Management \| Core \|

| 20 \| Fleet \| Vehicle substitution when a car breaks down
mid-schedule \| Registrar \| Core \|

| 21 \| Fleet \| Cost-per-km and total-cost-of-ownership analytics \|
Management \| Plus \|

| 22 \| Fuel \| Fuel card or voucher reconciliation \| Management \|
Plus \|

| 23 \| Fuel \| Per-vehicle baseline recalibration from actual refuel
history \| System \| Plus \|

| 24 \| Maintenance \| Workshop work orders with parts, labor and
sign-off \| Management, Mechanic \| Core \|

| 25 \| Maintenance \| Spare-parts and tyre inventory with reorder
alerts \| Management \| Plus \|

| 26 \| Maintenance \| Mileage-based service trigger in addition to the
6-month rule \| System \| Core \|

| 27 \| Safety \| Fault review step before an accident counts toward the
flag \| Management \| Core \|

| 28 \| Safety \| Trainer appeal and formal clearance workflow \|
Trainer, Management \| Core \|

| 29 \| Safety \| Refresher-training assignment after a flag \|
Management \| Plus \|

| 30 \| HR \| Trainer payroll and per-session commission \| Management
\| Plus \|

| 31 \| HR \| License and certificate renewal tracker with alerts \|
Management \| Core \|

| 32 \| Communication \| SMS, push, email and Telegram multi-channel
notifications \| All \| Core \|

| 33 \| Communication \| Amharic, Afan Oromo and English interface \|
All \| Core \|

| 34 \| Communication \| Guardian view for trainees under 18 \| Guardian
\| Plus \|

| 35 \| Communication \| Feedback, rating and complaint desk \| Trainee,
Management \| Plus \|

| 36 \| Analytics \| Executive KPI dashboard and forecasting \|
Management \| Core \|

| 37 \| Analytics \| Scheduled report delivery by email \| Management \|
Core \|

| 38 \| Security \| Multi-factor authentication and device binding \|
All staff \| Core \|

| 39 \| Security \| Immutable audit log with export \| Management \|
Core \|

| 40 \| Platform \| Automated backups, disaster recovery and
data-retention rules \| IT \| Core \|

| 41 \| Platform \| Multi-branch / multi-yard tenancy with
branch-scoped ops and consolidated owner reporting \| Management \| Core \|

| 42 \| Enrollment \| Self-service online package browse, document
upload and deposit checkout \| Trainee \| Core \|

| 43 \| Operations \| Real-time operations board (sessions, fleet,
alerts, substitutions) \| Management, Registrar \| Core \|

| 44 \| Identity \| Digital trainee QR badge and public certificate
verification website \| Trainee, public \| Core \|

| 45 \| Platform \| OpenAPI-first API, webhook subscriptions and
accounting / SMS / payment adapters \| IT \| Core \|

## 3. Goals, Scope and Stakeholders

Top DSIMS exists to make every training hour, vehicle kilometer, and fee
traceable—and to prove each trainee's readiness with measurable data.
The product target is a **professional driving-school IMS**: fast front
desk, trustworthy fleet and fuel control, fair safety governance, and
clear learner progress for trainees and guardians.

### 3.1 Business goals

- Establish Top DSIMS as the single system of record for the school
  within one quarter of go-live.

- Digitize 100% of enrollment, attendance, fuel, maintenance and
  accident records within one quarter of go-live.

- Eliminate manual fuel estimation by basing every request on verified
  odometer data.

- Guarantee that no vehicle with an overdue service or a Level 2--3
  accident is scheduled.

- Give Management a single live view of finance, fleet, staff and
  learner performance.

- Raise trainee pass rates through measurable, competency-based
  preparation.

- Support multi-branch growth without forking data or processes.

- Deliver a modern digital experience: self-service enrollment,
  mobile field ops, multilingual UX, and verifiable certificates.

### 3.2 In scope

- Admin portal, trainee/trainer/guardian app portal, and public
  website; mobile apps (Android first, iOS second) for field roles.

- All 13 services in the core catalog plus the features listed in
  section 2.

- Integrations: payment gateways, SMS/email/Telegram, mapping and
  reverse-geocoding, optional telematics.

- Reporting, audit, backup and role-based security.

### 3.3 Out of scope (this release)

- Direct integration with the national licensing authority's booking
  system (designed as an adapter; enabled when an API is available).

- Full accounting or ERP replacement; the system exports a ledger to
  the school's accounting package.

- Driving simulators and in-car dash cameras (reserved for a later
  release).

### 3.4 Stakeholders

| Stakeholder \| Interest \| Main touchpoint \|

| --- \| --- \| --- \|

| School owner / Management \| Profit, safety, reputation, compliance \|
Executive dashboard, approvals, reports \|

| Registrar \| Fast enrollment, accurate scheduling, clean documents \|
Front-desk workspace \|

| Trainer \| Clear schedule, simple reporting, fair safety review \|
Mobile app \|

| Trainee \| Fair price, progress visibility, convenient slots \|
Trainee portal and app \|

| Guardian \| Safety and progress of a minor trainee \| Guardian view \|

| Mechanic / workshop \| Clear work orders and service history \|
Work-order screen \|

| Licensing authority \| Compliant records and certificates \|
Certificate verification, exports \|

| Insurer \| Accident evidence and vehicle documents \| Accident and
document exports \|

### 3.5 Assumptions and constraints

- Internet in training yards may be unreliable, so the trainer app
  must work offline.

- Many trainees use low-cost Android phones, so the app must run on 2
  GB RAM devices and low bandwidth.

- Payment and SMS providers are chosen by the school; the system uses
  adapters so providers can be swapped.

- All amounts use a configurable currency (default ETB) and fuel
  prices are entered or imported by Management.

## 4. System Architecture

Top DSIMS is implemented as a modular monolith with clear domain
boundaries, one primary database, and unified web / mobile clients.
This keeps deployment simple for a single school while allowing any
module to be extracted later. The reference stack for this workspace is
NestJS + Fastify + Prisma + Better Auth on the API, React portals for
admin and app users, and a public website for verification and
admissions.

### 4.1 Layered view

| Layer \| Components \| Responsibility \|

| --- \| --- \| --- \|

| Client \| React web portal (PWA); Android app (Flutter or React
Native); iOS app \| Role-aware dashboards, offline cache, camera, GPS
and QR scanning \|

| API gateway \| REST API plus WebSocket channel; rate limiting; JWT
validation \| Single secure entry point for all clients \|

| Application modules \| Identity & RBAC, Enrollment & Billing, LMS &
Exams, Scheduling, Attendance, Fleet, Fuel, Maintenance, Safety,
Assets & HR, Reports, Notifications \| Business rules and workflows \|

| Rules and automation engine \| Scheduled jobs and event handlers \|
6-month countdowns, Out of Service transitions, fuel variance checks,
accident counter, reminders \|

| Data \| PostgreSQL (primary), Redis (cache, queues), object storage
(photos, PDFs, documents) \| Transactional records, sessions, files \|

| Integrations \| Payment adapter, SMS/email/Telegram adapter, maps and
geocoding, telematics adapter, accounting export \| External services
behind swappable adapters \|

| Platform \| Docker containers, reverse proxy, monitoring, centralized
logs, automated backups \| Reliability and operations \|

### 4.2 Key design principles

- One portal, many roles: screens and widgets are rendered from the
  user's permissions, never from separate code bases.

- Rules live on the server: the 6-month lock, the \>2 accident flag
  and fuel variance checks are enforced in the backend so a modified
  app cannot bypass them.

- Event-driven automation: every important change (odometer logged,
  service completed, accident confirmed) publishes an event that
  triggers dependent rules and notifications.

- Offline first for field roles: the trainer app stores actions
  locally with a signed timestamp and syncs when connected; the server
  validates order and detects conflicts.

- Evidence by default: photos, GPS and timestamps are attached to
  odometer, fuel, accident and attendance records and cannot be edited
  after submission.

- Everything auditable: all create, update, approve and delete actions
  write to an append-only audit log.

### 4.3 Core event flows

These events connect the modules and are the backbone of the automation:

| Event \| Raised by \| Handled by \|

| --- \| --- \| --- \|

| session.checked_in \| Attendance \| Fleet (verify vehicle is not Out
of Service), Scheduling \|

| odometer.logged \| Fleet \| Fuel (update distance), Maintenance
(mileage trigger), Analytics \|

| fuel.approved \| Fuel \| Ledger, Fleet (reset last_refuel_odo after
receipt) \|

| service.due_soon \| Maintenance job \| Notifications (30/14/3 days) \|

| service.overdue \| Maintenance job \| Fleet (set OUT_OF_SERVICE),
Scheduling (block and rebook), Notifications \|

| accident.confirmed \| Safety \| Trainer profile (increment count),
Fleet (ground if Level 2--3), Management alert \|

| trainer.flagged \| Safety \| Scheduling (restrict assignments),
Management alert \|

| payment.received \| Billing \| Enrollment (activate), Notifications
(receipt) \|

### 4.4 Deployment topology

- Production: two application containers behind a load balancer, one
  primary database with a streaming replica, Redis, and object
  storage.

- Staging: a single-node copy with anonymized data for acceptance
  testing.

- Environments: development, test, staging, production; infrastructure
  defined as code.

- Hosting: cloud or on-premises server; the system must also run on a
  single well-specified school server for low-connectivity sites.

## 5. Roles and Permissions (Expanded RBAC)

Four primary roles remain. Top DSIMS keeps them and adds three supporting roles
so that finance, workshop and guardian access do not require giving out
Management rights.

### 5.1 Role catalog

| Role \| Type \| Purpose \|

| --- \| --- \| --- \|

| MANAGEMENT \| Core \| Full oversight, approvals, reports,
safety review \|

| REGISTRAR \| Core \| Enrollment, payments at the counter,
scheduling, documents \|

| TRAINER \| Core \| Field sessions, odometer, fuel requests,
accident reports \|

| TRAINEE \| Core \| Learning, exams, bookings, payments,
attendance \|

| ACCOUNTANT \| New \| Invoices, refunds, ledger, fuel expense
reconciliation \|

| MECHANIC \| New \| Work orders, service logs, parts usage, vehicle
clearance \|

| GUARDIAN \| New \| Read-only progress and schedule view for a minor
trainee \|

A user may hold more than one role (for example, a Registrar who is also
an Accountant). Permissions are the union of all assigned roles, except
that approval of one's own request is always blocked.

### 5.2 Permission matrix

Legend: F full, C create/submit, R read, A approve, O own records only,
-- none.

| Capability \| Mgmt \| Registrar \| Trainer \| Trainee \| Accountant \|
Mechanic \| Guardian \|

| --- \| --- \| --- \| --- \| --- \| --- \| --- \| --- \|

| Walk-in registration \| F \| F \| -- \| -- \| R \| -- \| -- \|

| Self registration \| -- \| -- \| -- \| C \| -- \| -- \| -- \|

| Pricing and slot rules \| F \| R \| -- \| R \| R \| -- \| -- \|

| Payments and invoices \| F \| C \| -- \| O \| F \| -- \| R \|

| Refund approval \| A \| C \| -- \| -- \| A \| -- \| -- \|

| LMS and Resource Center \| F \| R \| R \| O \| -- \| -- \| R \|

| Exam Center \| F \| F \| R \| O \| -- \| -- \| R \|

| Training schedule \| F \| F \| O \| O \| -- \| -- \| R \|

| QR attendance \| R \| R \| C \| C \| -- \| -- \| R \|

| Odometer and vehicle status \| A \| R \| C \| -- \| -- \| R \| -- \|

| Fuel request \| A \| R \| C \| -- \| R \| -- \| -- \|

| Fuel expense ledger \| R \| -- \| -- \| -- \| F \| -- \| -- \|

| Maintenance and work orders \| F \| R \| R \| -- \| R \| C \| -- \|

| Accident report \| A \| R \| C \| -- \| -- \| R \| -- \|

| Trainer flag review \| F \| -- \| O \| -- \| -- \| -- \| -- \|

| Asset-to-driver assignment \| F \| C \| R \| -- \| -- \| -- \| -- \|

| Employee management \| F \| R \| O \| -- \| R \| O \| -- \|

| Reports and exports \| F \| C \| -- \| -- \| C \| -- \| -- \|

| Announcements \| F \| C \| R \| R \| -- \| -- \| R \|

| Audit log \| R \| -- \| -- \| -- \| -- \| -- \| -- \|

| System settings and roles \| F \| -- \| -- \| -- \| -- \| -- \| -- \|

### 5.3 Access rules

- Least privilege: new users receive no permissions beyond their
  role's default template.

- Separation of duties: the person who requests fuel, a refund or an
  accident correction can never approve it.

- Data scoping: a Trainer sees only trainees and vehicles in their own
  schedule; a Trainee sees only their own data; a Guardian sees only
  the linked minor.

- Time-boxed elevation: Management can grant temporary extra
  permissions that expire automatically and are logged.

- Session security: staff roles require multi-factor authentication;
  sessions expire after 30 minutes idle on the web and 14 days on a
  bound mobile device.

- Flag-based restrictions: a trainer with the Safety Flag keeps login
  access but cannot be assigned new sessions until cleared.

## 6. Enrollment, Pricing and Payments

Enrollment is the revenue entry point. Top DSIMS keeps online and walk-in
registration and adds a full payment lifecycle so the school can see
what was billed, paid, discounted and refunded for every trainee.

### 6.1 Registration flow

- Identity capture: full name, date of birth, national ID or passport,
  phone, email, address, photo. Applicants under 18 must add a
  guardian with phone and consent.

- Eligibility documents: eye test or medical certificate, prior
  license (if upgrading), and ID copy; the Registrar verifies each and
  marks it Approved or Rejected with a reason.

- Package selection: license category (for example A, B, C, D, E),
  package (theory only, practical only, full course), and lesson
  count.

- Slot selection: the trainee picks recurring or one-off slots; the
  system shows live price and seat availability.

- Payment: full payment or an installment plan; a receipt with QR
  badge is issued instantly.

- Activation: the account moves from Pending to Active once the
  minimum deposit is received and documents are approved.

### 6.2 Slot-based dynamic pricing

The final slot price is computed from a transparent formula that
Management can configure without code:

Price = BaseRate(category) × TimeFactor(slot) × DayFactor(day) ×
DemandFactor(fill) × (1 − Discount)

| Factor \| Example values \| Notes \|

| --- \| --- \| --- \|

| TimeFactor \| Peak morning/evening 1.20; Midday 0.90; Early 1.00 \|
Defined per time band \|

| DayFactor \| Weekday 1.00; Weekend 1.15; Public holiday 1.25 \|
Calendar-driven \|

| DemandFactor \| Fill below 40% = 0.95; 40--80% = 1.00; above 80% =
1.10 \| Based on seats booked vs. capacity \|

| Discount \| Promo, referral, group, loyalty \| Capped by a
Management-set maximum \|

Rules: the price shown at booking is locked for that booking; later rule
changes do not alter it. All pricing changes are versioned and take
effect from a chosen date.

### 6.3 Payments

- Channels: cash at the counter, mobile money, card or bank transfer
  through a gateway adapter.

- Installment plans: Management defines templates (for example 40%
  deposit, then 30% and 30% at set dates). The system schedules
  reminders three days before and on each due date.

- Overdue handling: when an installment is overdue by a configurable
  grace period, new practical bookings pause until payment is made;
  theory access is unaffected unless Management decides otherwise.

- Receipts and invoices: sequential, tamper-evident numbers; PDF
  generated and sent by email or SMS link.

- Refunds: requested by the Registrar, approved by Management or
  Accountant, refunded to the original channel; partial refunds follow
  a configurable refund schedule by training progress.

- Reconciliation: gateway callbacks are matched to invoices
  automatically; unmatched payments land in a review queue.

- Ledger: every charge, payment, discount and refund creates a
  double-entry style ledger line for export to accounting software.

### 6.4 Waitlist, promo codes and referrals

- Waitlist: if a slot is full, the trainee can join a waitlist; when a
  seat opens, the next person is offered it for a configurable time
  (default 2 hours) before it passes on.

- Promo codes: percentage or fixed value, validity window, usage
  limit, eligible categories.

- Referral credit: an existing trainee earns credit when a referred
  friend pays the deposit; credit is applied as a discount, never paid
  out as cash.

### 6.5 Walk-in counter workflow

The Registrar's counter screen is optimized for speed: scan or type the
ID, capture a webcam photo, upload documents with the phone or scanner,
choose package and slots, take payment, print the receipt and QR badge.
Target time is under 5 minutes per applicant. Duplicate detection (same
ID or phone) warns before a second profile is created.

### 6.6 Acceptance criteria

- A locked price never changes after booking, even if pricing rules
  are updated.

- A payment callback received twice creates only one ledger entry.

- A trainee with an overdue installment cannot book a new practical
  slot but can still open theory modules.

- A refund cannot be approved by the user who requested it.

## 7. Learning, Exams and Competency Tracking

The LMS covers theory learning and mock exams. Top DSIMS adds the practical
side: every driving skill is scored, so a trainee's readiness for the
official test is measured on both theory and practice.

### 7.1 Card-based LMS (enhanced)

- Course structure: license class → course → module → lesson cards.
  Each card is a flashcard, short video, diagram, or a one-question
  check.

- Progress: progress rings per module, mastery checkpoints, and a
  streak counter to encourage daily study.

- Offline lessons: trainees can download a module for use without
  data.

- Languages: every lesson can exist in Amharic, Afan Oromo and
  English; missing translations fall back to English and are listed
  for the content team.

- Content workflow: authors draft, a reviewer approves, then the
  lesson is published; each version is kept.

- Gamification (Plus): badges for milestones, weekly leaderboards that
  can be switched off per trainee for privacy.

### 7.2 Resource Center (enhanced)

The library is indexed by license class, topic and language, with
full-text search. Trainees can bookmark items, and Management can see
which documents are opened most. Documents have an effective date so
superseded regulation PDFs are archived rather than deleted.

### 7.3 Exam Center (enhanced)

| Capability \| Specification \|

| --- \| --- \|

| Question bank \| Tagged by topic, difficulty, license class and
language; each question has an explanation and optional image \|

| Mock exams \| Randomized per attempt, timed, with instant score and
per-topic breakdown \|

| Adaptive mode (Plus) \| Next questions favor the trainee's weakest
topics \|

| Official exam eligibility \| Rules combine theory score threshold,
minimum attendance, minimum practical hours, competency checklist
complete and fees cleared \|

| Integrity \| Question and answer order shuffled; one active attempt
per account; focus-loss events logged; optional invigilated mode at
the school lab \|

| Analytics \| Item difficulty, discrimination and weak-topic heat map
for Management \|

### 7.4 Driving skills competency checklist

Each license class has a checklist of skills. A trainer scores each
skill after a session on a four-level scale: 1 Not yet, 2 Needs
coaching, 3 Competent, 4 Independent. A skill counts as complete after
two consecutive scores of 3 or higher on different days.

| Skill group \| Example skills \|

| --- \| --- \|

| Vehicle control \| Seat and mirror setup, clutch control, smooth gear
changes, steering control \|

| Maneuvers \| Hill start, parallel parking, reverse parking,
three-point turn, reversing in a straight line \|

| Road behavior \| Lane discipline, junctions and roundabouts,
overtaking, speed and following distance \|

| Hazard awareness \| Mirror checks, blind spots, pedestrian and cyclist
awareness, emergency braking \|

| Conditions \| Night driving, wet roads, busy traffic, highway driving
\|

The trainee sees a skills map with completed, in-progress and untouched
items. Management sees completion rates by trainer and by cohort.

### 7.5 Road-test scoring sheet

Before the official test, a mock road test is run and scored on a
standard sheet. Each item is Pass, Minor fault or Serious fault with a
note and optional photo. Automatic result rules:

- Any serious fault in a critical item (for example, failing to give
  way, dangerous maneuver) = Fail.

- More than a configurable number of minor faults (default 10) = Fail.

- Pass recommends the trainee for official exam booking.

### 7.6 Digital certificates

On course completion the system issues a certificate with a unique
number and QR code. Anyone can scan the code or enter the number on a
public verification page that shows only the holder's name, course and
issue date. Certificates can be revoked with a recorded reason.

### 7.7 Trainer and course feedback

After every fifth session and at course end, trainees can rate the
trainer and the course (1--5) and leave a comment. Ratings are visible
to Management only, are averaged over at least five responses before
being shown, and feed the trainer KPI score.

## 8. Scheduling, Attendance and Field Operations

### 8.1 Smart scheduling engine

A session is valid only if all of its resources are free and eligible at
the same time. The engine checks these constraints before saving:

| Constraint \| Rule \|

| --- \| --- \|

| Trainer \| Available in shift, not on leave, not Safety Flagged,
license and instructor permit valid \|

| Vehicle \| Status is ACTIVE; not in workshop; insurance and
roadworthiness valid; matches the license class \|

| Trainee \| Account active, fees not overdue, prerequisite theory
complete for the practical stage \|

| Yard or route \| Capacity not exceeded; geofence defined \|

| Time \| No overlap for any of the above; minimum rest of 15 minutes
between sessions per trainer \|

| Daily limits \| Trainer maximum practical hours per day (default 8);
trainee maximum 2 sessions per day \|

The Registrar can accept the engine's suggested slot or choose manually;
a manual override that breaks a rule requires a Management reason and is
logged.

### 8.2 Rescheduling, cancellation and no-shows

- Trainee self-reschedule: allowed up to a configurable cut-off
  (default 12 hours before start) at no charge.

- Late cancellation or no-show: the session is consumed or charged
  according to the policy Management selects; the first no-show per
  course can be waived automatically.

- Trainer absence: the system proposes a substitute trainer with the
  same license class, or moves trainees to the next available slot and
  notifies them.

- Weather or emergency bulk-cancel: Management cancels a time window;
  all affected sessions are rebooked automatically with no fee and
  every party is notified.

### 8.3 QR-code attendance (retained and hardened)

The core attendance flow is unchanged: the trainer opens a session, the app shows a
dynamic QR code, the trainee scans it, and the server stores timestamp,
GPS coordinates and device ID. v4.0 adds:

- Rotating token: the QR payload changes every 30 seconds and is
  signed, so screenshots cannot be reused.

- Geofence check: the scan is accepted only within a configurable
  radius (default 150 m) of the scheduled yard or pickup point;
  outside it is flagged for review.

- Mock-location detection: apps that report a mocked GPS location are
  flagged.

- Check-out: a second scan or trainer tap closes the session; duration
  is calculated automatically.

- Offline mode: if either phone is offline, a locally signed record is
  stored and synced later; the server accepts it only if the signature
  and clock drift are valid.

- Fallback: if the trainee has no phone, the trainer can confirm
  attendance with the trainee's PIN; this is marked as manual and
  reported.

### 8.4 Pre-trip and post-trip inspection

Before starting, the trainer completes a 10-item checklist: tyres,
lights, brakes, dual-control pedals, mirrors, seat belts, fluids, horn,
wipers and dashboard warnings. A failed safety-critical item (brakes,
dual controls, tyres) blocks the session and creates a Needs Inspection
status on the vehicle. After the session the trainer repeats a shorter
check together with the mandatory odometer upload described in section 9.

### 8.5 Vehicle substitution on breakdown

If a vehicle is marked Needs Inspection or Out of Service during the
day, the system lists upcoming sessions for that vehicle, suggests free
vehicles of the same class, and lets the Registrar swap them in one
step. Trainees and trainers are notified automatically, and the original
vehicle's sessions are released from the schedule.

### 8.6 Trainer daily workflow (mobile)

- Open today's schedule and see trainees, times, locations and
  assigned vehicle.

- Complete the pre-trip checklist.

- Start the session and display the rotating QR code.

- Score the practical skills during or after the lesson.

- Close the session and upload the odometer photo and vehicle status.

- If fuel is needed, submit a fuel request from the calculated
  suggestion.

- Report any fault or accident immediately from the same screen.

## 9. Vehicle and Fleet Management

The fleet module is the operational control center. It receives trainer
inputs, applies automated rules, and decides whether each vehicle can be
scheduled. All core fleet behavior is kept; Top DSIMS adds a richer status model,
document tracking, optional telematics and cost analytics.

### 9.1 Vehicle master record

Each vehicle holds identity (plate, VIN, make, model, year, color,
license class served, transmission, dual-control fitted), configuration
(baseline km/L, tank capacity, fuel type, service interval in days and
km), live counters (current odometer, last refuel odometer, last service
date and odometer), and linked documents (registration, insurance,
roadworthiness certificate, purchase invoice, photos).

### 9.2 Vehicle status model

The fleet model defines ACTIVE and OUT_OF_SERVICE. Top DSIMS keeps those two as the
scheduling-relevant states and adds sub-states so Management knows why a
vehicle is unavailable.

| Status \| Schedulable \| Entered when \| Leaves when \|

| --- \| --- \| --- \| --- \|

| ACTIVE / AVAILABLE \| Yes \| Service signed off and all documents
valid \| A rule below fires \|

| ACTIVE / NEEDS_INSPECTION \| Only after clearance \| Trainer reports a
safety-critical fault \| Mechanic clears it \|

| OUT_OF_SERVICE / SERVICE_OVERDUE \| No \| 6-month date or service
mileage reached with no completed service \| Service report signed off
\|

| OUT_OF_SERVICE / IN_WORKSHOP \| No \| Management opens a work order \|
Work order closed and cleared \|

| OUT_OF_SERVICE / ACCIDENT_HOLD \| No \| Level 2 or 3 accident
confirmed \| Repair and inspection recorded \|

| OUT_OF_SERVICE / DOCS_EXPIRED \| No \| Insurance, registration or
roadworthiness expired \| New document uploaded and approved \|

| RETIRED \| No \| Management retires the vehicle \| Permanent \|

Every transition records who or what caused it, the time, and a reason;
transitions caused by rules are marked as System.

### 9.3 Post-training odometer capture (retained and extended)

- The trainer must upload the ending odometer reading with a dashboard
  photo and GPS check-out after every physical session.

- Validation: the new value must be greater than or equal to the
  previous verified value, and the difference must be consistent with
  the GPS distance of the session within a configurable tolerance
  (default 20%).

- Suspicious entries (decrease, very large jump, photo unreadable,
  difference far from GPS) are held as Pending Review and are not used
  for fuel calculation until Management approves them.

- Optional OCR reads the digits from the photo and compares them with
  the typed value to reduce typing mistakes.

- Records cannot be edited after submission; corrections are new
  records that reference the original.

### 9.4 Trainer vehicle status log

Alongside the odometer, the trainer records the vehicle condition
(Operational, Minor wear, Warning light active, Needs inspection) and
notes on brakes, dual-control pedals, clutch, tyres, lights and fluids.
Any Needs inspection choice immediately changes the vehicle status and
notifies Management and the Mechanic.

### 9.5 Management fleet health board

Live board with one card per vehicle:

- Status badge, plate, model and assigned trainer.

- Current odometer, days to next service, kilometers to next service.

- Document expiry indicators (green, amber, red).

- Fuel efficiency trend against baseline.

- Accident count and open work orders.

- One-click actions: ground vehicle, reassign driver, open work order,
  view history.

### 9.6 Documents and expiry tracker

Insurance, vehicle registration and roadworthiness certificate each have
an expiry date. Alerts are sent at 60, 30, 14 and 3 days. At expiry the
vehicle becomes OUT_OF_SERVICE / DOCS_EXPIRED automatically, using the
same blocking mechanism as the 6-month rule.

### 9.7 Real-time location and geofencing

- Baseline (core): location from QR check-ins, session GPS, and
  accident pins.

- Telematics option (Plus): a GPS tracker or OBD-II dongle reports
  position every 10--30 seconds during sessions and hourly when
  parked.

- Geofences: training zones and the school yard; an alert fires if a
  vehicle leaves its zone during a session or moves outside working
  hours.

- Trip log: each session produces a route trace, distance, duration
  and idle time that can be compared with the trainer's odometer
  entry.

- Privacy: location data is kept for 12 months by default, visible to
  Management only, and trainees are informed in the terms they accept
  at registration.

### 9.8 Driver-behavior score (Plus)

With telematics, each session receives a score from harsh braking, harsh
acceleration, speeding, sharp cornering and long idling. Scores help
coaching and reduce fuel use; they do not by themselves trigger the
safety flag, which is reserved for confirmed accidents.

### 9.9 Cost per kilometer and total cost of ownership (Plus)

CostPerKm = (Fuel + Maintenance + Tyres + Insurance + Depreciation) /
Distance

The dashboard compares vehicles on cost per km, cost per training hour
and downtime days, and highlights vehicles whose cost per km is more
than 25% above the fleet median as candidates for replacement.

### 9.10 Vehicle lifecycle

Acquisition → registration and documents → baseline set → active service
→ periodic maintenance → (accident events) → retirement or sale.
Retirement archives all history and prevents the plate from being
scheduled again.

## 10. Fuel Management

Fuel entitlement is calculated from verified odometer data, not from the
trainer's estimate. The core fuel formula is unchanged.

### 10.1 Calculation

Delta_KM = Current_Odometer - Last_Refuel_Odometer Expected_Liters =
Delta_KM / Vehicle_Baseline_kmL Estimated_Cost = Expected_Liters ×
Current_Fuel_Price_Per_Liter

Worked example: current odometer 45,320 km, last refuel 45,000 km, so
Delta_KM is 320 km. At a baseline of 12.5 km/L the expected fuel is 25.6
L. At a fuel price of 100 ETB per liter (illustrative), the estimated
cost is 2,560 ETB.

### 10.2 Request workflow

- Trainer opens Fuel Request; the system pre-fills start odometer, end
  odometer, distance, calculated liters and estimated cost.

- Trainer may request more than the calculated amount only by entering
  a reason (for example, long trip, heavy traffic, idling at a test
  center).

- The system computes variance and checks rules (10.3).

- Normal requests go to Management for one-click approval; flagged
  requests show the reason and evidence.

- After approval the trainer fuels, then uploads the station receipt
  and a fuel gauge photo.

- The system reconciles receipt liters and amount against the approved
  quantity, resets the last refuel odometer, and writes the expense to
  the ledger.

### 10.3 Anomaly and variance rules

| Rule \| Condition \| Action \|

| --- \| --- \| --- \|

| Over-request \| Requested liters exceed calculated liters by more than
15% beyond the allowed tank reserve \| Flag for Management review
(core rule) \|

| Receipt mismatch \| Receipt liters differ from approved by more than
5% \| Hold closure; Accountant review \|

| Capacity breach \| Requested or receipt liters exceed tank capacity
minus fuel already in the tank \| Reject or flag \|

| Too frequent \| Two requests within a configurable minimum distance
(default 50 km) \| Flag \|

| Efficiency drift \| Actual km/L over the last 5 refuels is more than
15% worse than baseline \| Alert Management and suggest inspection \|

| Price outlier \| Receipt price per liter differs from the current
tariff by more than 10% \| Flag \|

| Missing evidence \| No receipt or gauge photo within 24 hours of
approval \| Reminder, then block the next request \|

### 10.4 Baseline recalibration (Plus)

Each vehicle's baseline km/L can be recalculated from its actual refuel
history (a rolling average of the last 10 verified refuels). Management
reviews the suggested new value; it is never changed automatically,
because a falling baseline can also be a sign of a mechanical problem.

### 10.5 Fuel cards and vouchers (Plus)

Where the school uses station fuel cards or vouchers, each card is
linked to a vehicle. Transactions imported from the provider are matched
to approved requests, and unmatched transactions are reported as
exceptions.

### 10.6 Fuel price management

Management or the Accountant records the current price per liter by fuel
type with an effective date. Requests use the price valid at approval
time; historical prices are kept for reports.

### 10.7 Fuel reports

- Fuel cost per vehicle, trainer, trainee hour and month.

- Actual vs. expected consumption with variance percentage.

- Anomaly count and resolution status.

- Trainer ranking by fuel efficiency and request accuracy.

## 11. Maintenance and Workshop

Training vehicles suffer heavy clutch, brake and tyre wear, so
preventive maintenance is mandatory and enforced by automated locks.

### 11.1 The 6-month rule (retained)

- Next Mandatory Service Date = last completed service sign-off + 6
  months (180 days).

- Alerts to Management, the Mechanic and the assigned trainer at 30,
  14 and 3 days before the due date.

- On the due date with no completed service, the vehicle automatically
  becomes OUT_OF_SERVICE / SERVICE_OVERDUE, Management, Registrar and
  assigned trainers are notified, and the vehicle disappears from the
  schedule.

- Completion of a signed-off service restores ACTIVE status and starts
  the next 180-day timer.

### 11.2 Mileage trigger (enhanced)

In addition to time, each vehicle has a service interval in kilometers
(default 5,000 km, set per vehicle). Whichever limit is reached first,
days or kilometers, triggers the same alerts and the same automatic
lock. Alerts for the mileage limit are sent at 90%, 95% and 100% of the
interval.

### 11.3 Maintenance types

| Type \| Trigger \| Typical items \|

| --- \| --- \| --- \|

| Scheduled service \| 6 months or mileage limit \| Oil and filters,
brake check, clutch check, fluids, tyres, lights \|

| Corrective repair \| Fault report or inspection failure \| Parts
replacement, bodywork \|

| Accident repair \| Level 2--3 accident \| Structural and body repair,
safety re-inspection \|

| Statutory inspection \| Annual or as required by law \| Roadworthiness
test \|

| Tyre rotation or replacement \| Tread depth or mileage \| Four-wheel
check, balancing \|

### 11.4 Work order lifecycle

- Opened: by Management, the system (rule), or the Mechanic from a
  trainer report; vehicle moves to IN_WORKSHOP if it is a repair.

- Diagnosed: mechanic records findings, estimated cost and time.

- Approved: Management approves cost above a configurable threshold.

- In progress: parts and labor logged against the order, with photos.

- Completed: service report with replaced parts, labor hours, total
  cost and mechanic sign-off.

- Cleared: Management confirms; vehicle returns to ACTIVE and the
  180-day timer restarts for scheduled services.

A vehicle cannot return to service while any work order linked to it is
open.

### 11.5 Parts and tyre inventory (Plus)

Stock items (oil, filters, pads, clutch kits, tyres, batteries, bulbs)
have quantity, reorder level, supplier and unit cost. Using a part on a
work order reduces stock automatically; falling below the reorder level
creates a purchase suggestion. Tyres are tracked individually by serial
number, fitted position and mileage.

### 11.6 Warranty and supplier tracking

Parts and repairs can carry a warranty period. If a covered part fails
inside its warranty, the work order shows a warranty banner so that the
cost can be claimed from the supplier.

### 11.7 Maintenance analytics

- Maintenance cost per vehicle and per km.

- Mean time between failures and downtime days per vehicle.

- Compliance: percentage of services completed before the due date
  (target 100%).

- Forecast calendar: services due in the next 90 days, so workshop
  capacity can be planned.

## 12. Accidents, Safety and Trainer Risk

This module records evidence at the scene, grades severity, protects the
fleet, and holds trainers accountable fairly.

### 12.1 Accident report (retained)

The trainer submits the report from the mobile app immediately after an
incident. Required content: multi-angle damage photos, description,
trainee involved, third-party details, police report number if any, and
injury status. The system captures GPS coordinates, reverse-geocoded
address, and timestamp automatically, and the location cannot be edited.
Photos are stored with hashes so later tampering can be detected.

### 12.2 Emergency actions

If injury is reported, the app shows a one-tap emergency screen: call
emergency services, call the school's duty manager, and share live
location. Management receives an instant priority alert for any accident
that includes injury.

### 12.3 Severity classification (retained)

| Level \| Description \| Automatic effect \|

| --- \| --- \| --- \|

| 1 \| Minor cosmetic damage (scratch, small dent), no injury \| Vehicle
stays ACTIVE; recorded for review \|

| 2 \| Moderate body or component damage \| Vehicle becomes
OUT_OF_SERVICE / ACCIDENT_HOLD pending inspection and repair \|

| 3 \| Major collision, vehicle immobilized, safety-critical damage or
injury \| Same as Level 2, plus priority alert and mandatory
Management review within 24 hours \|

Management can raise or lower the trainer's initial severity after
review; the change is logged with a reason.

### 12.4 Review and confirmation workflow (enhanced)

- Submitted: trainer files the report; the vehicle and counters are
  updated according to the severity rules at once.

- Under review: Management examines photos, GPS, trainee and trainer
  statements, and the vehicle's session and telematics data.

- Confirmed: Management confirms the accident and records fault:
  Trainer at fault, Shared, Third party at fault, or Unavoidable or
  mechanical.

- Closed: repair, insurance claim and corrective actions are recorded.

An accident is counted toward the trainer's total only after it is
Confirmed. Management must confirm or dismiss each report within a
configurable period (default 7 days); reports that stay unreviewed are
escalated daily.

### 12.5 Trainer flagging rule (retained, with safeguards)

The core safety rule stands: when a trainer's confirmed accident count exceeds
2 (the third confirmed accident), the profile is automatically flagged
FLAGGED --- SAFETY REVIEW REQUIRED.

- What counts: by default every confirmed accident counts. Management
  may configure the policy so that Third party at fault and
  Unavoidable or mechanical accidents are excluded; any exclusion
  needs a written reason and supporting evidence and is visible in the
  audit log. The default configuration is the core safety behavior.

- Automatic actions: High-Risk Safety Flag set; priority alert to
  Management; Registrar and the scheduling engine blocked from
  assigning new physical sessions; existing future sessions are listed
  for reassignment.

- Access: the trainer keeps login, can see the schedule history and
  their own accident record, and can still do non-driving duties such
  as theory teaching if Management allows.

- Rolling window (option): Management may choose to count accidents
  over a rolling period (for example, 24 months) instead of lifetime.
  Default is lifetime to match the core rules.

### 12.6 Safety review and clearance

The flag is lifted only by Management after a formal review: accident
evidence reviewed, trainer interview recorded, outcome selected
(Cleared, Cleared with conditions, Refresher training required,
Suspended), and any required refresher course assigned with a due date.
The decision, reviewer and date are stored permanently. The trainer may
submit a written appeal that is reviewed by a second Management user.

### 12.7 Hotspots and prevention

- Map of accident locations by severity, time and trainer, to identify
  dangerous routes or yards.

- Monthly safety report: accidents per 10,000 km, severity mix,
  near-misses.

- Near-miss reporting: trainers can log a no-damage incident; it never
  counts toward the flag but feeds the hotspot map.

- Trainee-involved accidents are recorded on the trainee's file and
  may pause practical sessions until a debrief.

### 12.8 Acceptance criteria

- Confirming the third accident sets the flag within one minute and
  blocks new assignments.

- A Level 2 report grounds the vehicle immediately, before Management
  review.

- A dismissed report does not change the accident count.

- GPS location and photos of a submitted report cannot be edited.

## 13. Assets, HR and Payroll

### 13.1 Asset-to-driver assignment (retained and extended)

Management assigns a primary driver (trainer) and optional shift drivers
to each vehicle. The assignment record holds the custody handover form,
the driver's license, instructor permit, national ID or passport,
medical certificate and the signed assignment agreement. Enhanced in Top DSIMS:

- Eligibility check: a vehicle cannot be assigned to a driver whose
  license class does not match, whose license or permit is expired, or
  who carries an active Safety Flag.

- Handover checklist: condition photos and odometer at handover and
  return, signed digitally by both parties.

- Shared vehicles: a shift calendar shows which driver holds custody
  at any time, so responsibility for damage or fuel is never unclear.

- Other assets: the same mechanism tracks tablets, first-aid kits,
  fire extinguishers, L-plates, and training yard equipment, each with
  an expiry or inspection date where relevant.

### 13.2 Document vault

All driver and vehicle documents live in one encrypted vault with
version history. Each document has a type, number, issue date, expiry
date and verification status. Alerts at 60, 30, 14 and 3 days; at expiry
the person or vehicle becomes ineligible for scheduling until a new
document is approved.

### 13.3 Employee management

| Area \| Specification \|

| --- \| --- \|

| Directory \| Instructors, registrars, mechanics, accountants, admin
staff with contact, role, employment type and photo \|

| Contracts \| Start and end dates, salary or rate, probation, renewal
reminders \|

| Shifts and availability \| Weekly shift templates, leave requests with
approval, public holidays \|

| Attendance \| Clock-in via app with GPS for field staff; late and
absence reports \|

| Licenses and certificates \| Instructor permit, driving license,
first-aid, refresher courses, with expiry alerts \|

| Performance KPIs \| See 13.5 \|

| Discipline and training \| Warnings, commendations, training records,
linked to safety reviews where relevant \|

### 13.4 Payroll and commission (Plus)

- Pay components: base salary, per-session commission, overtime,
  allowances, deductions and advances.

- Session-based earnings: completed sessions verified by QR attendance
  feed the commission automatically, so trainers are paid only for
  sessions that took place.

- Fuel and damage deductions: only after Management approval and with
  a documented reason.

- Output: monthly payroll sheet for approval and export to the
  school's payroll or accounting system. Payslips are viewable by each
  employee.

### 13.5 Trainer performance KPIs

| KPI \| Definition \| Target \|

| --- \| --- \| --- \|

| Session completion rate \| Completed sessions ÷ scheduled sessions \|
Above 95% \|

| Punctuality \| Sessions started within 5 minutes of schedule \| Above
95% \|

| Trainee pass rate \| First-attempt official exam passes ÷ attempts \|
Above 80% \|

| Trainee rating \| Average of trainee feedback, 1--5 \| 4.2 or higher
\|

| Fuel accuracy \| Share of fuel requests within 10% of calculation \|
Above 90% \|

| Safety \| Confirmed accidents per 10,000 km \| Below fleet median \|

| Reporting discipline \| Odometer and status uploaded on time \| 100%
\|

A composite score may be used for review meetings, but is never used to
trigger the safety flag, which follows only the rules in section 12.

## 14. Communication, Notifications and Support

### 14.1 Announcement service (enhanced)

Management and the Registrar publish announcements to chosen audiences:
all trainees, a license class, a cohort, a trainer group or all staff.
Channels are in-app banner, push, SMS, email and Telegram. Each
announcement has a start and end time, an urgency level, language
versions, and read receipts so Management can see who has not opened an
important notice.

### 14.2 Notification catalog

| Event \| Recipients \| Channels \| Timing \|

| --- \| --- \| --- \| --- \|

| Session booked or changed \| Trainee, trainer, guardian \| Push, SMS
\| Immediately \|

| Session reminder \| Trainee, trainer \| Push, SMS \| 24 hours and 2
hours before \|

| Installment due \| Trainee, guardian \| SMS, email \| 3 days before,
on due date, 2 days after \|

| Payment received \| Trainee \| SMS, email \| Immediately \|

| Service due soon \| Management, Mechanic, assigned trainer \| Push,
email \| 30, 14 and 3 days before \|

| Vehicle Out of Service \| Management, Registrar, assigned trainers \|
Push, SMS \| Immediately \|

| Document expiring \| Owner, Management \| Email, push \| 60, 30, 14, 3
days \|

| Fuel request submitted or flagged \| Management \| Push \| Immediately
\|

| Accident reported \| Management \| Push, SMS \| Immediately; priority
for Level 3 or injury \|

| Trainer flagged \| Management \| Push, email \| Immediately \|

| Exam eligible or scheduled \| Trainee \| Push, SMS, email \| On change
\|

| Certificate issued \| Trainee \| Email \| Immediately \|

Users can choose channels for non-critical events; safety and payment
events cannot be fully switched off. Quiet hours apply to non-urgent
notifications. Failed SMS or push messages retry through the next
channel.

### 14.3 Languages and accessibility

- Interface and notifications in Amharic, Afan Oromo and English,
  chosen per user.

- Large text mode, high-contrast theme and screen-reader labels.

- Plain-language error messages and icons to support low-literacy
  users.

### 14.4 Guardian view (Plus)

For trainees under 18, a linked guardian receives read-only access to
the schedule, attendance, progress and payment status, plus alerts for
cancellations and accidents involving the trainee. The guardian cannot
change bookings or see unrelated data.

### 14.5 Feedback, complaints and help desk (Plus)

- Trainees and staff can submit a ticket with category, description
  and attachment.

- Tickets get a reference number, an owner and a response target
  (default 2 working days).

- Management sees open, overdue and resolved counts and top complaint
  categories.

- An in-app FAQ and an optional chatbot answer common questions about
  prices, schedules and documents, and hand over to a person when
  needed.

### 14.6 Notification engine design

Templates are stored per language with placeholders. Messages are
queued, sent through provider adapters, logged with delivery status, and
de-duplicated so the same event does not notify a person twice. Sending
is rate-limited, and the school can set a monthly SMS budget with an
alert at 80%.

## 15. Reporting, Analytics and KPIs

### 15.1 Report catalog

| Area \| Reports \| Formats \|

| --- \| --- \| --- \|

| Trainee \| Progress, attendance, exam scores, skills completion,
certificate list, eligibility list \| PDF, Excel, CSV \|

| Finance \| Daily cash, billed vs. collected, installments overdue,
refunds, discounts, revenue by slot and category \| PDF, Excel, CSV \|

| Fleet \| Fleet health, odometer history, utilization, downtime, cost
per km, document expiry \| PDF, Excel \|

| Fuel \| Requests, approvals, variance, anomalies, efficiency by
vehicle and trainer \| PDF, Excel \|

| Maintenance \| Service compliance, work orders, parts used, upcoming
services \| PDF, Excel \|

| Safety \| Accident register, severity mix, hotspots, flagged trainers,
review outcomes \| PDF, Excel \|

| Staff \| Attendance, leave, license renewals, KPI scorecards, payroll
\| PDF, Excel \|

| System \| Audit log, login history, notification delivery \| CSV \|

Every report supports date range, filters, grouping and saved views.

### 15.2 Email integration (retained and extended)

- Send now: any report or trainee record can be emailed directly from
  the screen to a chosen recipient, with the file attached or as a
  secure link that expires.

- Scheduled delivery: daily, weekly or monthly reports sent
  automatically to a stakeholder list (for example, a weekly fleet
  summary to the owner every Monday at 07:00).

- Trainee documents: certificates, receipts and progress summaries can
  be sent to the trainee or guardian.

- Controls: recipients are logged; confidential reports require the
  sender's permission and can be limited to registered domains.

### 15.3 Executive dashboard

The Management home screen shows live tiles with drill-down:

- Today: sessions scheduled, completed, no-shows, vehicles active
  vs. out of service.

- Money: collected today and this month, overdue balances, fuel spend
  vs. budget.

- Fleet: vehicles due for service in 30 days, expiring documents, open
  work orders.

- Safety: accidents this month, flagged trainers, open reviews.

- Learning: active trainees, average theory score, exam pass rate,
  trainees ready for official exam.

- Alerts: one prioritized list of everything that needs a decision.

### 15.4 Core KPI definitions

| KPI \| Formula \| Why it matters \|

| --- \| --- \| --- \|

| Vehicle utilization \| Hours in training ÷ available hours \| Shows
idle assets and demand \|

| Fleet availability \| Active vehicles ÷ total vehicles \| Tracks
downtime \|

| Fuel per training hour \| Liters ÷ session hours \| Detects waste \|

| Cost per training hour \| (Fuel + maintenance + trainer + overhead) ÷
hours \| Pricing foundation \|

| Collection rate \| Collected ÷ billed \| Cash health \|

| No-show rate \| No-shows ÷ booked sessions \| Waste and policy tuning
\|

| Pass rate \| First-attempt passes ÷ attempts \| Quality of teaching \|

| Time to license \| Days from enrollment to certificate \| Trainee
experience \|

| Service compliance \| Services on time ÷ services due \| Preventive
maintenance health \|

| Accident rate \| Confirmed accidents per 10,000 km \| Safety trend \|

### 15.5 Forecasting (Plus)

Simple trend-based forecasts for demand by slot (to adjust pricing and
staffing), expected fuel spend for the next month, and upcoming
maintenance workload. Forecasts are shown with their assumptions and are
advisory only.

### 15.6 Data export and integrity

All exports include the generation time, filters used and the generating
user. Financial exports are locked after month-end close; later
corrections appear as adjustments rather than edits.

## 16. Security, Privacy and Compliance

The system stores identity documents, payment data, medical certificates
and location traces, so security is a design requirement, not an add-on.

### 16.1 Authentication and access

- Password policy with minimum length, breach-list check and lockout
  after repeated failures.

- Multi-factor authentication (authenticator app or SMS code)
  mandatory for Management, Registrar, Accountant and Mechanic;
  optional for trainers and trainees.

- Device binding for the trainer app; a new device needs approval.

- Single sign-out and remote session revocation by Management.

- Role checks are made on the server for every request, never only in
  the user interface.

### 16.2 Data protection

| Control \| Specification \|

| --- \| --- \|

| In transit \| TLS 1.2 or higher everywhere; certificate pinning in
mobile apps \|

| At rest \| Database and object storage encrypted; extra field-level
encryption for ID numbers and medical data \|

| Files \| Uploaded photos and documents scanned for malware,
size-limited, stored with hashes \|

| Secrets \| Held in a secrets manager, never in code; rotated on
schedule \|

| Backups \| Daily full plus hourly incremental, encrypted, kept 35
days, restore tested quarterly \|

| Masking \| Staff see only the personal data their role needs; partial
masking of ID and phone numbers in lists \|

### 16.3 Audit log

An append-only log records who did what, when, from which device and IP,
with before and after values for sensitive fields (price rules, odometer
corrections, fuel approvals, accident confirmations, flag changes, role
changes). Logs are protected against edits, retained for at least 5
years, and exportable for authorities or insurers.

### 16.4 Anti-fraud controls

- Signed, rotating QR tokens, geofence checks and mock-location
  detection for attendance.

- Odometer photo, GPS distance and OCR cross-checks.

- Separation of duties on fuel, refunds and accident corrections.

- Duplicate detection for registrations, payments and receipts.

- Alerts for unusual patterns, such as many manual overrides by one
  user or repeated fuel requests just above the threshold.

### 16.5 Privacy and data retention

- Consent captured at registration for data processing and location
  tracking, with a plain-language privacy notice in all supported
  languages.

- Trainee rights: view, correct and request deletion of personal data,
  subject to legal retention duties.

- Default retention: financial records 7 years, accident and safety
  records 7 years, location traces 12 months, theory attempt details 3
  years, inactive trainee profiles anonymized after 5 years.

- Compliance should be checked against the data-protection law and
  driving-school regulations that apply where the school operates;
  retention values above are defaults to be confirmed with legal
  advice.

### 16.6 Application security practice

Input validation, parameterized queries, output encoding, dependency
scanning, rate limiting, secure headers and regular penetration testing
before each major release. Security issues are tracked with defined
severity and fix times.

## 17. Data Model

Core domain tables are kept with stable field names. Top DSIMS extends some of them and adds supporting tables. Types are indicative (PostgreSQL);
all tables carry created_at, updated_at and created_by.

### 17.1 Extended core tables

| Table \| Existing core fields \| New / enhanced fields \|

| --- \| --- \| --- \|

| users_rbac \| user_id, full_name, role, is_safety_flagged,
accident_count \| email, phone, language, mfa_enabled, status,
guardian_of_user_id, safety_flag_reason, flagged_at \|

| vehicles \| vehicle_id, plate_no, model, baseline_kml,
current_odometer, last_refuel_odo, last_service_date,
next_service_due_date, status \| vin, license_class, tank_capacity_l,
fuel_type, service_interval_km, last_service_odo,
next_service_due_odo, status_substate, insurance_expiry,
registration_expiry, roadworthy_expiry, retired_at \|

| asset_driver_assignments \| assignment_id, vehicle_id, trainer_id,
assigned_date, driver_documents_json, custody_status \| shift_pattern,
handover_odo, handover_photos_json, returned_at, signed_by_trainer,
signed_by_manager \|

| qr_attendance_logs \| attendance_id, schedule_id, trainee_id,
trainer_id, qr_token, gps_lat, gps_lng, scanned_at \| device_id,
gps_accuracy_m, within_geofence, is_manual, checkout_at, checkout_lat,
checkout_lng \|

| odometer_status_logs \| log_id, vehicle_id, trainer_id, schedule_id,
odometer_value, photo_url, vehicle_health_notes, logged_at \|
ocr_value, gps_distance_km, review_status, reviewed_by,
supersedes_log_id \|

| fuel_requests \| request_id, vehicle_id, trainer_id, start_odo,
end_odo, distance_km, calculated_liters, requested_liters,
fuel_unit_price, total_cost, status \| variance_pct, flag_reasons,
justification, approved_by, receipt_url, gauge_photo_url,
receipt_liters, receipt_amount \|

| maintenance_records \| maint_id, vehicle_id, service_date,
next_due_date, service_notes, cost, cleared_by \| work_order_id, type,
odometer_at_service, next_due_odo, parts_json, labor_hours,
warranty_until \|

| accident_reports \| accident_id, vehicle_id, trainer_id, trainee_id,
gps_lat, gps_lng, severity_rate, photos_json, description, occurred_at
\| status, fault_party, injury, police_ref, confirmed_by,
confirmed_at, counts_toward_flag, photo_hashes, insurance_claim_ref \|

### 17.2 New tables

| Table \| Purpose \| Key fields \|

| --- \| --- \| --- \|

| enrollments \| Links a trainee to a package and status \|
enrollment_id, trainee_id, license_class, package_id, status,
documents_status \|

| slots \| Capacity and price rules per time band \| slot_id, start,
end, capacity, base_rate, time_factor, day_factor \|

| pricing_rules \| Versioned pricing configuration \| rule_id, version,
effective_from, formula_json \|

| bookings \| A trainee's reserved slot \| booking_id, enrollment_id,
slot_id, locked_price, status \|

| waitlist_entries \| Queue for full slots \| entry_id, slot_id,
trainee_id, offered_at, expires_at \|

| invoices \| Billing documents \| invoice_id, enrollment_id, number,
amount, status, due_date \|

| payments \| Money received \| payment_id, invoice_id, channel,
gateway_ref, amount, received_at \|

| installment_plans \| Scheduled partial payments \| plan_id,
enrollment_id, schedule_json, status \|

| refunds \| Refund requests and decisions \| refund_id, payment_id,
amount, requested_by, approved_by, reason \|

| ledger_entries \| Financial journal \| entry_id, account, debit,
credit, ref_type, ref_id, posted_at \|

| training_sessions \| Scheduled practical sessions \| schedule_id,
trainer_id, trainee_id, vehicle_id, yard_id, start, end, status \|

| skills \| Competency catalog \| skill_id, license_class, group, name
\|

| skill_scores \| Per-session skill scoring \| score_id, schedule_id,
trainee_id, skill_id, level, comment \|

| road_tests \| Mock road-test sheets \| test_id, trainee_id,
examiner_id, result, minor_faults, serious_faults \|

| courses, modules, lessons \| LMS content \| ids, language, version,
status \|

| question_bank, exam_attempts \| Exam Center \| question_id, topic,
difficulty; attempt_id, score, started_at \|

| certificates \| Issued credentials \| cert_id, number, trainee_id,
issued_at, revoked_at \|

| work_orders \| Workshop jobs \| work_order_id, vehicle_id, type,
status, estimate, actual_cost, mechanic_id \|

| parts_inventory, tyre_registry \| Stock and tyre tracking \| part_id,
qty, reorder_level; tyre_serial, position, km \|

| vehicle_documents \| Insurance, registration, roadworthiness \|
doc_id, vehicle_id, type, number, expiry, file_url \|

| vehicle_status_history \| Every status transition \| vehicle_id,
from_status, to_status, reason, actor, at \|

| trip_logs, geofences \| Telematics and zones \| trip_id, route,
distance; geofence_id, polygon \|

| safety_reviews \| Flag review and clearance \| review_id, trainer_id,
outcome, conditions, reviewer_id, decided_at \|

| employees, contracts, leave_requests \| HR \| employee_id, role,
salary; leave dates and status \|

| payroll_runs, payslips \| Payroll \| run_id, month, status;
payslip_id, gross, net \|

| announcements, notifications \| Communication \| id, audience,
channel, status, sent_at \|

| tickets, feedback \| Support and ratings \| ticket_id, category,
status; rating, comment \|

| audit_log \| Immutable activity record \| log_id, actor, action,
entity, before, after, at \|

### 17.3 Key relationships

- A vehicle has many odometer logs, fuel requests, maintenance
  records, work orders, documents and accident reports.

- A trainer is assigned to vehicles through asset_driver_assignments
  and to trainees through training_sessions.

- A training session links one trainer, one trainee, one vehicle, one
  yard, and produces attendance, odometer, skill-score and optional
  accident records.

- A trainee has enrollments, bookings, invoices, exam attempts, skill
  scores and certificates.

### 17.4 Integrity rules

- Odometer and fuel evidence rows are insert-only; corrections
  reference the original.

- accident_count is derived from confirmed accident_reports with
  counts_toward_flag = true and is recalculated by a trigger, never
  typed manually.

- A vehicle with status = OUT_OF_SERVICE cannot be referenced by a new
  training_session (database constraint plus application check).

- Ledger entries balance (sum of debits equals sum of credits per
  posting).

## 18. APIs and Integrations

### 18.1 API conventions

REST over HTTPS with JSON, versioned under /api/v1, JWT access tokens
with short expiry plus refresh tokens, pagination, filtering and
idempotency keys for payment and submission endpoints. A WebSocket
channel pushes live updates (vehicle status, alerts, schedule changes).
An OpenAPI specification is generated and published for developers.

### 18.2 Main endpoint groups

| Group \| Example endpoints \|

| --- \| --- \|

| Auth \| POST /auth/login, POST /auth/mfa/verify, POST /auth/refresh \|

| Enrollment \| POST /enrollments, GET /enrollments/{id}, POST
/enrollments/{id}/documents \|

| Pricing and booking \| GET /slots?date=&class=, POST /bookings, POST
/waitlist \|

| Payments \| POST /invoices, POST /payments, POST /payments/callback,
POST /refunds \|

| Schedule \| GET /sessions, POST /sessions, PATCH
/sessions/{id}/reschedule \|

| Attendance \| POST /sessions/{id}/qr, POST /attendance/scan, POST
/attendance/sync \|

| Fleet \| GET /vehicles, GET /vehicles/{id}/health, PATCH
/vehicles/{id}/status \|

| Odometer \| POST /vehicles/{id}/odometer \|

| Fuel \| GET /fuel/calc?vehicle=, POST /fuel/requests, POST
/fuel/requests/{id}/approve, POST /fuel/requests/{id}/receipt \|

| Maintenance \| GET /maintenance/due, POST /work-orders, POST
/work-orders/{id}/complete \|

| Accidents \| POST /accidents, POST /accidents/{id}/confirm, POST
/trainers/{id}/safety-review \|

| Assets and HR \| POST /assignments, GET /employees, POST
/leave-requests \|

| Learning \| GET /courses, POST /exams/{id}/attempts, GET /skills/map
\|

| Reports \| POST /reports/run, POST /reports/{id}/email, POST
/reports/schedules \|

| Notifications \| GET /notifications, PUT /notification-preferences \|

| Public \| GET /verify/certificate/{number} \|

### 18.3 Integration adapters

| Integration \| Purpose \| Notes \|

| --- \| --- \| --- \|

| Payment gateways \| Mobile money, cards, bank \| Webhook with
signature check; idempotent; one adapter per provider \|

| SMS provider \| Reminders and alerts \| Delivery receipts stored;
fallback provider optional \|

| Email (SMTP/API) \| Reports, receipts, certificates \| SPF, DKIM and
DMARC configured \|

| Telegram bot \| Notifications and simple queries \| Opt-in per user \|

| Push (FCM/APNs) \| Mobile notifications \| Device tokens managed per
user \|

| Maps and geocoding \| Reverse geocoding of accident and session points
\| Cache results to limit cost \|

| Telematics \| GPS and OBD-II data \| Optional; normalized to a common
trip format \|

| OCR \| Odometer and receipt digits \| Result is a suggestion; the
person confirms \|

| Accounting export \| Ledger and payroll files \| CSV and Excel
templates \|

| Licensing authority \| Exam booking and results \| Adapter reserved;
enabled when an official API exists \|

### 18.4 Webhooks and events

Third-party systems can subscribe to events such as payment.received,
vehicle.status_changed, accident.confirmed, certificate.issued.
Deliveries are signed, retried with backoff, and visible in a delivery
log.

## 19. Non-Functional Requirements

Top DSIMS must feel modern in daily use: fast on low bandwidth, reliable
offline for trainers, accessible, multilingual, and observable in
production. The values below are starting targets, to be confirmed with
load testing against the school's real size.

| Category \| Requirement \| Target \|

| --- \| --- \| --- \|

| Performance \| Page load on 3G for main screens \| Under 3 seconds \|

| Performance \| API response, 95th percentile \| Under 500 ms \|

| Performance \| Fuel calculation and approval screen \| Under 1 second
\|

| Scalability \| Concurrent users supported \| 500 (growth path to
5,000) \|

| Scalability \| Data volume \| 50,000 trainees, 200 vehicles, 5 years
of history \|

| Availability \| Uptime during 06:00--22:00 \| 99.5% monthly \|

| Recovery \| Recovery point objective (RPO) \| 1 hour \|

| Recovery \| Recovery time objective (RTO) \| 4 hours \|

| Offline \| Trainer app works without data for \| 12 hours, with later
sync \|

| Mobile \| Minimum devices \| Android 8+ and 2 GB RAM; iOS 14+ \|

| Mobile \| App size and data use \| Under 40 MB install; photos
compressed before upload \|

| Usability \| New registrar trained to work independently \| Under 2
hours \|

| Accessibility \| Standard \| WCAG 2.1 AA for web \|

| Localization \| Languages, dates and calendars \| Amharic, Afan Oromo,
English; Gregorian and Ethiopian calendar display \|

| Maintainability \| Test coverage of business rules \| At least 85% \|

| Observability \| Logs, metrics and alerts \| Central logging; alerts
on errors, queue delays and failed jobs \|

| Time accuracy \| Server and device clock drift tolerated for
attendance \| 2 minutes, with server time as the source \|

| Data integrity \| Rule engine job reliability \| Daily jobs are
retried and monitored; a missed run raises an alert \|

### 19.1 Reliability of automated rules

The 6-month lock, accident counter and fuel checks must not depend on a
single scheduled job. Each rule runs on events and as a nightly safety
sweep, so a vehicle whose due date passes is locked even if an earlier
event was missed. Every automatic transition is idempotent and written
to the vehicle status history.

## 20. Testing, Deployment and Operations

### 20.1 Test strategy

| Level \| Scope \| Examples \|

| --- \| --- \| --- \|

| Unit \| Rules and calculations \| Fuel formula, price formula, 180-day
date, accident counter \|

| Integration \| Module-to-module events \| odometer.logged updates fuel
distance; service.overdue blocks the schedule \|

| API \| Contract and permissions \| Each role can call only what the
permission matrix allows \|

| End-to-end \| Full user journeys \| Walk-in registration to first
session to fuel request \|

| Offline and sync \| Mobile conflicts \| Two offline scans of one QR,
clock drift, duplicate uploads \|

| Security \| Vulnerabilities \| Role bypass, injection, file upload
abuse, token theft \|

| Performance \| Load and stress \| 500 users, bulk notifications,
report generation \|

| Usability \| Real users \| Registrar, trainer and trainee sessions at
the school \|

### 20.2 Critical test cases for fleet rules

- Odometer lower than the previous value is rejected into review and
  does not feed fuel calculation.

- With last refuel at 45,000 km, current 45,320 km and 12.5 km/L, the
  calculated fuel is 25.6 L.

- A request 20% above the calculated fuel is flagged; a request 10%
  above is not.

- A vehicle whose last service was 180 days ago becomes OUT_OF_SERVICE
  at the due date and disappears from scheduling.

- Alerts are sent at exactly 30, 14 and 3 days before the due date,
  once each.

- Completing a service restores ACTIVE and sets the next due date 180
  days later.

- Confirming a trainer's third accident sets the flag and blocks new
  assignments; the second does not.

- A Level 2 accident grounds the vehicle immediately.

- A vehicle with expired insurance cannot be scheduled.

- Two users approving the same fuel request at once produce one
  approval.

### 20.3 Release and environment management

- Continuous integration runs tests and security scans on every
  change.

- Releases go to staging first, then to production in the early
  morning on a weekday, with a rollback plan.

- Database migrations are reversible and tested on a copy of
  production data.

- Mobile apps use staged rollout and a minimum-version check that can
  force an update when a critical fix is needed.

### 20.4 Operations and support

- Monitoring dashboards and on-call contact for the first 3 months
  after go-live.

- Severity levels with response targets: critical (system down) 1
  hour, high 4 hours, normal 2 working days.

- Monthly review of audit anomalies, failed jobs and notification
  delivery.

- Quarterly disaster-recovery drill and backup restore test.

### 20.5 Training and change management

Role-based training: a half-day for Registrars and Accountants, a
half-day for Trainers (mobile app, odometer and fuel, accident
reporting), a one-hour guide for Management dashboards, and an in-app
tour for trainees. Quick reference cards are placed at the front desk
and in each training vehicle. A 4-week parallel run with the old paper
process is recommended before switching off paper.

## 21. Roadmap and Phases

Delivery is split into four phases so the school gets a working core
early and adds advanced features once the data is flowing. Durations
assume a team of about 6--8 people (2 backend, 2 front-end/mobile, 1 QA,
1 designer, 1 analyst or PM) and are planning estimates.

| Phase \| Duration \| Goal \| Main deliverables \| Exit gate \|

| --- \| --- \| --- \| --- \| --- \|

| 1. Foundation \| 10 weeks \| Run the school's daily operations \| RBAC
portal, registration and walk-in, pricing, payments and receipts,
scheduling, QR attendance, vehicle master, odometer upload, fuel
calculation and approval, 6-month maintenance lock, accident reporting
with GPS and the \>2 rule, announcements, basic reports \| Pilot with
1 registrar, 3 trainers and 3 vehicles runs 4 weeks without paper \|

| 2. Control and Compliance \| 8 weeks \| Close the loops and secure the
data \| Installments and refunds, document vault and expiry tracker,
work orders, mileage trigger, fault review and appeal workflow, MFA,
audit log, email report scheduling, Amharic and Afan Oromo \| All
rules in test cases 20.2 pass; security test with no critical findings
\|

| 3. Learning and Growth \| 8 weeks \| Improve outcomes and experience
\| Competency checklist, road-test sheet, adaptive exams, certificates
with QR verification, waitlist, self-reschedule, no-show policy,
feedback, guardian view, payroll and commission \| Pass-rate and
utilization baselines measured \|

| 4. Intelligence \| 8 weeks \| Optimize cost and safety \| Telematics
and geofencing, driver-behavior scoring, cost per km, fuel baseline
recalibration, parts inventory, forecasting, chatbot,
licensing-authority adapter if available \| Management uses forecasts
in monthly planning \|

### 21.1 Priority guidance

If time or budget is limited, do not trim these: the odometer-to-fuel
calculation, the 6-month Out of Service lock, document expiry blocking,
the accident evidence capture and \>2 flag, the audit log, and the
offline trainer app. They are the features that protect money, vehicles
and people.

### 21.2 Success measures per phase

- Phase 1: 100% of sessions have attendance and odometer records; fuel
  requests use the calculator.

- Phase 2: zero overdue services; all staff documents tracked; every
  accident reviewed within 7 days.

- Phase 3: first-attempt pass rate improves; no-show rate falls;
  collection rate above 97%.

- Phase 4: cost per km reported for every vehicle; fuel cost per
  training hour falls by at least 10%.

## 22. Risks and Mitigations

| \# \| Risk \| Likelihood \| Impact \| Mitigation \|

| --- \| --- \| --- \| --- \| --- \|

| 1 \| Trainers resist daily odometer and fuel reporting \| High \| High
\| Under 60-second flow, training, link reporting to commission and
fuel approval, Management follow-up on late uploads \|

| 2 \| Poor connectivity at yards breaks QR and uploads \| High \| High
\| Offline-first app, signed local records, automatic sync, manual PIN
fallback \|

| 3 \| Odometer or GPS data entered falsely \| Medium \| High \| Photo
evidence, OCR, GPS distance cross-check, pending-review queue, audit
log \|

| 4 \| The \>2 accident rule felt as unfair \| Medium \| High \| Fault
review before counting, evidence, appeal and second reviewer,
configurable policy documented in HR rules \|

| 5 \| Automatic lock disrupts the schedule on a busy day \| Medium \|
Medium \| 30/14/3-day alerts, forecast calendar, easy vehicle
substitution, spare vehicle policy \|

| 6 \| Payment gateway outage or mismatch \| Medium \| Medium \| Cash
and manual channel kept, reconciliation queue, idempotent callbacks \|

| 7 \| Personal data breach \| Low \| Very high \| Encryption, MFA,
least privilege, masking, audit, penetration tests, incident response
plan \|

| 8 \| Scope growth delays go-live \| High \| Medium \| Phase gates,
priority guidance in 21.1, change control board \|

| 9 \| Data quality at migration from paper \| High \| Medium \|
Template import with validation, cleaning period, parallel run \|

| 10 \| Fuel baselines set wrongly at start \| Medium \| Medium \|
Measure each vehicle over the first 5 refuels before enforcing
variance flags; recalibration tool \|

| 11 \| Staff turnover leaves no one who knows the system \| Medium \|
Medium \| Documentation, recorded training, at least two trained
administrators \|

| 12 \| Legal or regulatory changes (licensing, data protection) \|
Medium \| Medium \| Configurable rules, review each year,
adapter-based integrations \|

| 13 \| SMS and gateway costs exceed budget \| Medium \| Low \| Channel
preferences, push first, monthly SMS budget alerts \|

| 14 \| Device loss or theft of a trainer phone \| Medium \| Medium \|
Device binding, remote sign-out, no sensitive data stored unencrypted
\|

### 22.1 Open decisions for the school

- Whether accidents with Third party at fault or Unavoidable cause are
  excluded from the \>2 count (default: all confirmed accidents count,
  as in the core rules).

- Whether the count is lifetime or over a rolling window.

- Preferred payment gateways, SMS provider and hosting (cloud
  vs. on-premises).

- Whether telematics hardware will be installed on all vehicles or
  only a pilot group.

- Cancellation and no-show fee policy.

- Official retention periods required by local law.

## 23. Glossary and Appendices

### 23.1 Glossary

| Term \| Meaning \|

| --- \| --- \|

| RBAC \| Role-Based Access Control: permissions follow the user's role
\|

| Odometer delta \| Distance driven between two verified odometer
readings \|

| Baseline km/L \| The expected fuel efficiency set for a vehicle \|

| Out of Service \| Vehicle status that blocks scheduling until cleared
\|

| Safety Flag \| High-risk marker placed on a trainer after more than 2
confirmed accidents \|

| Confirmed accident \| An accident report that Management has reviewed
and accepted as valid \|

| Geofence \| A virtual boundary on a map used to check location \|

| Telematics \| GPS and vehicle data sent from a device in the car \|

| OBD-II \| Standard car diagnostic port used by telematics dongles \|

| Work order \| A recorded repair or service job with parts, labor and
sign-off \|

| Competency checklist \| List of driving skills scored by the trainer
\|

| Idempotent \| Safe to repeat: running it twice has the same result as
once \|

| RPO / RTO \| Maximum data loss / maximum downtime accepted after a
failure \|

| KPI \| Key performance indicator \|

| PWA \| Progressive Web App: a web app that can install and work
offline \|

### 23.2 Appendix A: Vehicle rules summary

| Rule \| Condition \| System action \|

| --- \| --- \| --- \|

| Odometer upload \| Session ends \| Required with photo; validate;
update counters \|

| Fuel entitlement \| Fuel request \| Delta_KM, Expected_Liters, cost;
flag over 15% variance \|

| Service alerts \| 30, 14, 3 days before due \| Notify Management,
Mechanic, trainer \|

| Service lock \| Due date reached, no service record \| OUT_OF_SERVICE;
notify; block from schedule \|

| Mileage lock \| Service interval km reached \| Same as service lock \|

| Document lock \| Insurance, registration or roadworthiness expired \|
OUT_OF_SERVICE / DOCS_EXPIRED \|

| Accident Level 2 or 3 \| Report submitted \| OUT_OF_SERVICE /
ACCIDENT_HOLD \|

| Trainer flag \| Confirmed accidents exceed 2 \| Flag, alert, block new
assignments \|

### 23.3 Appendix B: Sample trainee journey

- A trainee registers at the front desk; the Registrar verifies
  documents and takes a deposit; the account activates.

- The trainee studies LMS cards and passes mock exams; the skills map
  shows theory prerequisites met.

- The system books practical sessions in off-peak slots at a lower
  price.

- On session day the trainee scans the trainer's rotating QR code; GPS
  and time are stored.

- The trainer scores skills and uploads the odometer; later requests
  fuel based on the calculation.

- After the required hours and a passed mock road test, the system
  marks the trainee eligible for the official exam.

- After the official exam, the certificate is issued with a QR code
  the trainee can share for verification.

### 23.4 Appendix C: Sample trainer fuel-request example

| Step \| Value \|

| --- \| --- \|

| Last refuel odometer \| 45,000 km \|

| Verified post-training odometer \| 45,320 km \|

| Delta_KM \| 320 km \|

| Baseline \| 12.5 km/L \|

| Expected_Liters \| 25.6 L \|

| Trainer requests \| 26 L (1.6% above, accepted) \|

| If trainer requested 32 L \| 25% above, flagged for Management review
\|

### 23.5 Appendix D: Document history

| Version | Date | Change |

| --- | --- | --- |

| Core baseline | November 2026 | Unified role-based architecture; fleet, fuel, maintenance and accident deep dive |

| Expanded draft | 13 November 2026 | Payments, competency tracking, fleet intelligence, fair safety governance, security, data model, APIs, roadmap, risks |

| v4.0 | 30 November 2026 | Rebranded to **Top DSIMS**; elevated to a modern professional driving-school IMS: multi-branch, self-service enrollment, real-time ops board, digital verification, workspace-aligned product surfaces, and strengthened goals / NFRs |
