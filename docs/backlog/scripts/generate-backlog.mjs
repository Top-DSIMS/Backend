/**
 * Generates clearer TOP-DS-IMS backlog:
 * Epic → Backend Story + Frontend Story (each layer-specific) → matching task.
 * Stories and tasks use filter labels: `backend` | `frontend`.
 * Run: node docs/backlog/scripts/generate-backlog.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '..');

function labels(...parts) {
  return ['tiver-seed', ...parts.filter(Boolean)];
}

function storyPriority(priority, phase) {
  return priority === 'core' && phase === 'P1'
    ? 'Highest'
    : priority === 'core'
      ? 'High'
      : phase === 'P4'
        ? 'Low'
        : 'Medium';
}

/** Returns 1–2 layer-specific stories (Backend and/or Frontend). */
function story({
  id,
  summary,
  description,
  module,
  phase,
  priority,
  apps = ['admin-dashboard'],
  acceptanceCriteria = [],
  sprint2 = false,
  features = [],
  beSummary,
  beDesc,
  feSummary,
  feDesc,
  frontendOnly = false,
  backendOnly = false,
  includeMobile = false,
}) {
  const extra = [
    ...(sprint2 ? ['sprint-2'] : []),
    ...features.map((f) => `feature-${f}`),
  ];
  const out = [];
  const pri = storyPriority(priority, phase);

  if (!frontendOnly) {
    const beId = `${id}-BE`;
    out.push({
      id: beId,
      issueType: 'Story',
      summary: `[Backend] ${summary}`,
      description: beDesc || description,
      acceptanceCriteria,
      labels: labels(
        'backend',
        'layer-backend',
        `module-${module}`,
        `phase-${phase}`,
        `priority-${priority}`,
        'app-backend',
        ...extra,
      ),
      components: ['Backend'],
      priority: pri,
      sprint2,
      layer: 'backend',
      tasks: [
        {
          id: `${beId}-TASK`,
          issueType: 'Task',
          summary: `[Backend] ${beSummary || 'Implement models, rules, and APIs'}`,
          description: beDesc || description,
          labels: labels(
            'backend',
            'layer-backend',
            `module-${module}`,
            `phase-${phase}`,
            `priority-${priority}`,
            'app-backend',
            ...extra,
          ),
          components: ['Backend'],
          priority:
            priority === 'core' && (phase === 'P1' || phase === 'P2')
              ? 'High'
              : 'Medium',
        },
      ],
    });
  }

  if (!backendOnly) {
    const feApps = includeMobile ? [...new Set([...apps, 'mobile'])] : apps;
    const feId = `${id}-FE`;
    out.push({
      id: feId,
      issueType: 'Story',
      summary: `[Frontend] ${summary}`,
      description: feDesc || description,
      acceptanceCriteria,
      labels: labels(
        'frontend',
        'layer-frontend',
        `module-${module}`,
        `phase-${phase}`,
        `priority-${priority}`,
        ...feApps.map((a) => `app-${a}`),
        ...extra,
      ),
      components: feApps.map((a) => (a === 'mobile' ? 'Mobile' : a)),
      priority: pri,
      sprint2,
      layer: 'frontend',
      tasks: [
        {
          id: `${feId}-TASK`,
          issueType: 'Task',
          summary: `[Frontend] ${feSummary || 'Implement screens and API integration'}`,
          description: feDesc || description,
          labels: labels(
            'frontend',
            'layer-frontend',
            `module-${module}`,
            `phase-${phase}`,
            `priority-${priority}`,
            ...feApps.map((a) => `app-${a}`),
            ...extra,
          ),
          components: feApps.map((a) => (a === 'mobile' ? 'Mobile' : a)),
          priority: priority === 'core' && phase === 'P1' ? 'High' : 'Medium',
        },
      ],
    });
  }

  return out;
}

const EPICS = [
  {
    id: 'EPIC-01',
    summary: 'Platform and roles',
    description:
      'Set up TOP-DS-IMS roles, permissions, and the three portals so each user only sees what they need.',
    module: 'platform',
    phase: 'P1',
    priority: 'core',
    components: ['Backend', 'admin-dashboard', 'app-dashboard', 'top-website'],
    stories: [
      story({
        id: 'STORY-01-01',
        summary: 'Staff and trainees get the right system roles',
        description:
          'Create Management, Registrar, Trainer, Trainee, Accountant, Mechanic, and Guardian roles with the correct permissions.',
        module: 'platform',
        phase: 'P1',
        priority: 'core',
        apps: ['admin-dashboard'],
        acceptanceCriteria: [
          'All seven DS roles exist and can be assigned',
          'Permission checks match the role matrix',
        ],
        beSummary: 'Role seeds, permission resources, and assignment APIs',
        feSummary: 'Admin UI to view and assign DS roles',
      }),
      story({
        id: 'STORY-01-02',
        summary: 'Each portal shows the right experience for its users',
        description:
          'admin-dashboard for staff, app-dashboard for trainee/trainer/guardian, top-website for public pages.',
        module: 'platform',
        phase: 'P1',
        priority: 'core',
        apps: ['admin-dashboard', 'app-dashboard', 'top-website'],
        acceptanceCriteria: [
          'Unauthenticated users cannot open staff screens',
          'Each role lands on a sensible home page',
        ],
        beSummary: 'Session payload includes DS roles for portal routing',
        feSummary: 'Split layouts, nav, and role gates across the three apps',
      }),
      story({
        id: 'STORY-01-03',
        summary: 'Frontends talk to the Backend API consistently',
        description: 'Align all apps to /api/v1 and shared auth cookies.',
        module: 'platform',
        phase: 'P1',
        priority: 'core',
        apps: ['admin-dashboard', 'app-dashboard', 'top-website'],
        beSummary: 'CORS, cookie, and auth base URL for portals',
        feSummary: 'Shared API client and auth client pointing at /api/v1',
      }),
    ],
  },
  {
    id: 'EPIC-02',
    summary: 'Enrollment and registration',
    description:
      'Walk-in and online trainee registration with documents and enrollment status.',
    module: 'enrollment',
    phase: 'P1',
    priority: 'core',
    components: ['Backend', 'admin-dashboard', 'app-dashboard'],
    stories: [
      story({
        id: 'STORY-02-01',
        summary: 'Registrar can enroll a walk-in trainee with documents',
        description:
          'Front-desk flow to create an enrollment, capture identity docs, and activate the trainee quickly.',
        module: 'enrollment',
        phase: 'P1',
        priority: 'core',
        sprint2: true,
        apps: ['admin-dashboard'],
        acceptanceCriteria: [
          'Walk-in enrollment completes in under 5 minutes',
          'Document status is tracked on the enrollment',
        ],
        beSummary: 'Enrollment models, status flow, and walk-in APIs',
        feSummary: 'Walk-in enrollment wizard in admin-dashboard',
      }),
      story({
        id: 'STORY-02-02',
        summary: 'Trainee can register online',
        description:
          'Self-service registration with required documents and pending review status.',
        module: 'enrollment',
        phase: 'P1',
        priority: 'core',
        sprint2: true,
        apps: ['app-dashboard', 'top-website'],
        acceptanceCriteria: [
          'Trainee can submit registration online',
          'Registrar can review and activate the enrollment',
        ],
        beSummary: 'Self-registration APIs and document upload',
        feSummary: 'Online registration forms for trainee portal / public site',
      }),
      story({
        id: 'STORY-02-03',
        summary: 'School can manage waitlists when slots are full',
        description:
          'Trainees join a waitlist and get an offer when a seat opens.',
        module: 'enrollment',
        phase: 'P3',
        priority: 'plus',
        features: ['F04'],
        apps: ['admin-dashboard', 'app-dashboard'],
        beSummary: 'Waitlist models, auto-offer job, and APIs',
        feSummary: 'Waitlist join and offer screens',
      }),
      story({
        id: 'STORY-02-04',
        summary: 'Management can run promo codes and group discounts',
        description: 'Promo codes, referral credit, and group pricing rules.',
        module: 'enrollment',
        phase: 'P3',
        priority: 'plus',
        features: ['F05'],
        apps: ['admin-dashboard', 'app-dashboard'],
        beSummary: 'Promo/referral/discount rules and APIs',
        feSummary: 'Promo admin UI and checkout apply-code UI',
      }),
    ],
  },
  {
    id: 'EPIC-03',
    summary: 'Pricing, slots, and payments',
    description:
      'Slot capacity, dynamic pricing, invoices, payments, installments, and refunds.',
    module: 'enrollment',
    phase: 'P1',
    priority: 'core',
    components: ['Backend', 'admin-dashboard', 'app-dashboard'],
    stories: [
      story({
        id: 'STORY-03-01',
        summary: 'School can define slots with dynamic prices',
        description:
          'Time bands with capacity and price factors so bookings lock a fair price at reservation time.',
        module: 'enrollment',
        phase: 'P1',
        priority: 'core',
        sprint2: true,
        apps: ['admin-dashboard', 'app-dashboard'],
        acceptanceCriteria: [
          'Management configures slot capacity and price factors',
          'Booking locks the price shown at reservation',
        ],
        beSummary: 'Slots, pricing rules, price calculator, and booking APIs',
        feSummary: 'Pricing admin and trainee slot picker with live price',
      }),
      story({
        id: 'STORY-03-02',
        summary: 'Trainee or registrar can pay and get an invoice or receipt',
        description:
          'Checkout via mobile money/bank/cash with invoices and receipts.',
        module: 'enrollment',
        phase: 'P1',
        priority: 'core',
        features: ['F02', 'F03'],
        apps: ['admin-dashboard', 'app-dashboard'],
        beSummary:
          'Enrollment invoices, payments, receipts (extend financial module)',
        feSummary: 'Checkout and receipt screens for staff and trainee',
      }),
      story({
        id: 'STORY-03-03',
        summary: 'Trainee can pay in installments with reminders',
        description:
          'Installment plans with due dates and automatic reminders.',
        module: 'enrollment',
        phase: 'P2',
        priority: 'core',
        features: ['F01'],
        apps: ['admin-dashboard', 'app-dashboard'],
        beSummary: 'Installment plans and reminder jobs',
        feSummary: 'Installment schedule views for registrar and trainee',
      }),
      story({
        id: 'STORY-03-04',
        summary: 'Accountant can process refunds with approval',
        description: 'Refund requests that another user must approve.',
        module: 'enrollment',
        phase: 'P2',
        priority: 'core',
        features: ['F03'],
        apps: ['admin-dashboard'],
        beSummary: 'Refund workflow with separation of duties',
        feSummary: 'Refund request and approval queue',
      }),
    ],
  },
  {
    id: 'EPIC-04',
    summary: 'Learning (LMS)',
    description: 'Theory content, exams, skills, road tests, and certificates.',
    module: 'learning',
    phase: 'P3',
    priority: 'core',
    components: ['Backend', 'admin-dashboard', 'app-dashboard', 'top-website'],
    stories: [
      story({
        id: 'STORY-04-01',
        summary: 'Trainee can study courses and track progress',
        description:
          'Thin LMS for Sprint 2: courses, modules, lessons, and progress tracking.',
        module: 'learning',
        phase: 'P1',
        priority: 'core',
        sprint2: true,
        apps: ['admin-dashboard', 'app-dashboard'],
        acceptanceCriteria: [
          'Staff can publish basic course content',
          'Trainee progress is saved and visible',
        ],
        beSummary: 'Course/module/lesson models and progress APIs',
        feSummary: 'Content admin and trainee learning player',
      }),
      story({
        id: 'STORY-04-02',
        summary: 'Trainee can take mock exams',
        description:
          'Question bank and scored exam attempts; adaptive mode later.',
        module: 'learning',
        phase: 'P3',
        priority: 'core',
        features: ['F08'],
        apps: ['admin-dashboard', 'app-dashboard'],
        beSummary: 'Question bank and exam attempt APIs',
        feSummary: 'Exam taking and results screens',
      }),
      story({
        id: 'STORY-04-03',
        summary: 'Trainer can score practical driving skills',
        description: 'Competency checklist per license class during sessions.',
        module: 'learning',
        phase: 'P3',
        priority: 'core',
        features: ['F06'],
        apps: ['admin-dashboard', 'app-dashboard'],
        includeMobile: true,
        beSummary: 'Skills catalog and skill score APIs',
        feSummary: 'Skill scoring UI for trainer (web/mobile)',
      }),
      story({
        id: 'STORY-04-04',
        summary: 'Examiner can record a road-test result',
        description: 'Road-test sheet with faults and pass/fail.',
        module: 'learning',
        phase: 'P3',
        priority: 'core',
        features: ['F07'],
        apps: ['admin-dashboard'],
        beSummary: 'Road-test models and APIs',
        feSummary: 'Road-test scoring form for examiners',
      }),
      story({
        id: 'STORY-04-05',
        summary: 'School can issue a verifiable digital certificate',
        description: 'Certificate with QR that the public can verify.',
        module: 'learning',
        phase: 'P3',
        priority: 'core',
        features: ['F09'],
        apps: ['admin-dashboard', 'app-dashboard', 'top-website'],
        beSummary: 'Certificate issue/revoke and public verify API',
        feSummary: 'Certificate view and public verify page',
      }),
    ],
  },
  {
    id: 'EPIC-05',
    summary: 'Scheduling and attendance',
    description: 'Training sessions, rescheduling policies, and QR attendance.',
    module: 'scheduling',
    phase: 'P1',
    priority: 'core',
    components: ['Backend', 'admin-dashboard', 'app-dashboard'],
    stories: [
      story({
        id: 'STORY-05-01',
        summary: 'Registrar can schedule training sessions without conflicts',
        description:
          'Assign trainer, trainee, vehicle, and yard while blocking unavailable vehicles and double-booking.',
        module: 'scheduling',
        phase: 'P1',
        priority: 'core',
        features: ['F10'],
        apps: ['admin-dashboard'],
        beSummary: 'Session model, conflict checks, and schedule APIs',
        feSummary: 'Registrar scheduling calendar',
      }),
      story({
        id: 'STORY-05-02',
        summary: 'Trainer and trainee can record session attendance',
        description:
          'QR attendance with GPS and timestamp; offline sync supported later via field-ops.',
        module: 'scheduling',
        phase: 'P1',
        priority: 'core',
        sprint2: true,
        apps: ['app-dashboard'],
        includeMobile: true,
        acceptanceCriteria: [
          'Attendance stores GPS, time, and session link',
          'Invalid or expired QR is rejected',
        ],
        beSummary: 'QR tokens and attendance log APIs',
        feSummary: 'Trainer QR display and trainee scan screens',
      }),
      story({
        id: 'STORY-05-03',
        summary: 'Trainee can reschedule within school policy',
        description: 'Self-reschedule inside the allowed window.',
        module: 'scheduling',
        phase: 'P3',
        priority: 'core',
        features: ['F11'],
        apps: ['app-dashboard'],
        beSummary: 'Reschedule rules and APIs',
        feSummary: 'Trainee reschedule UI',
      }),
      story({
        id: 'STORY-05-04',
        summary: 'Management can apply no-show and bulk cancel policies',
        description:
          'No-show fees and weather/emergency bulk cancel with rebooking.',
        module: 'scheduling',
        phase: 'P3',
        priority: 'plus',
        features: ['F12', 'F13'],
        apps: ['admin-dashboard'],
        beSummary: 'No-show and bulk-cancel policy engines',
        feSummary: 'Policy settings and bulk-cancel tools',
      }),
    ],
  },
  {
    id: 'EPIC-06',
    summary: 'Field operations',
    description: 'Offline trainer workflow and vehicle inspection checklists.',
    module: 'field-ops',
    phase: 'P1',
    priority: 'core',
    components: ['Backend', 'app-dashboard', 'Mobile'],
    stories: [
      story({
        id: 'STORY-06-01',
        summary: 'Trainer can work offline and sync later',
        description:
          'Offline-first capture of field actions with conflict-safe sync.',
        module: 'field-ops',
        phase: 'P1',
        priority: 'core',
        features: ['F14'],
        apps: ['app-dashboard'],
        includeMobile: true,
        beSummary: 'Sync intake APIs with idempotency and conflict checks',
        feSummary: 'Offline queue and sync UI for trainer app',
      }),
      story({
        id: 'STORY-06-02',
        summary: 'Trainer can complete pre-trip and post-trip inspections',
        description: 'Vehicle checklist before and after training.',
        module: 'field-ops',
        phase: 'P1',
        priority: 'core',
        features: ['F15'],
        apps: ['app-dashboard'],
        includeMobile: true,
        beSummary: 'Inspection checklist models and APIs',
        feSummary: 'Inspection checklist screens for trainers',
      }),
    ],
  },
  {
    id: 'EPIC-07',
    summary: 'Fleet and vehicles',
    description:
      'Vehicle registry, odometer evidence, document expiry, and substitution.',
    module: 'fleet',
    phase: 'P1',
    priority: 'core',
    components: ['Backend', 'admin-dashboard'],
    stories: [
      story({
        id: 'STORY-07-01',
        summary: 'Management can manage the vehicle fleet and status',
        description:
          'Vehicle master data and ACTIVE / OUT_OF_SERVICE status rules.',
        module: 'fleet',
        phase: 'P1',
        priority: 'core',
        apps: ['admin-dashboard'],
        beSummary: 'Vehicle models, status history, and fleet APIs',
        feSummary: 'Fleet registry and health board',
      }),
      story({
        id: 'STORY-07-02',
        summary: 'Trainer must upload odometer with a photo after training',
        description:
          'Mandatory odometer capture that feeds fuel and maintenance.',
        module: 'fleet',
        phase: 'P1',
        priority: 'core',
        apps: ['admin-dashboard', 'app-dashboard'],
        includeMobile: true,
        beSummary: 'Odometer logs, photo storage, and event hooks',
        feSummary: 'Odometer capture and review screens',
      }),
      story({
        id: 'STORY-07-03',
        summary:
          'School tracks vehicle document expiry and can substitute cars',
        description:
          'Insurance/registration/roadworthiness tracker and mid-schedule substitution.',
        module: 'fleet',
        phase: 'P2',
        priority: 'core',
        features: ['F19', 'F20'],
        apps: ['admin-dashboard'],
        beSummary: 'Vehicle documents and substitution APIs',
        feSummary: 'Expiry alerts and substitution UI',
      }),
      story({
        id: 'STORY-07-04',
        summary: 'Management can use telematics and cost-per-km insights',
        description:
          'Optional GPS/OBD, geofencing, behavior score, and TCO analytics.',
        module: 'fleet',
        phase: 'P4',
        priority: 'plus',
        features: ['F16', 'F17', 'F18', 'F21'],
        apps: ['admin-dashboard'],
        beSummary: 'Telematics adapters and analytics APIs',
        feSummary: 'Telematics and cost dashboards',
      }),
    ],
  },
  {
    id: 'EPIC-08',
    summary: 'Fuel management',
    description:
      'Fuel entitlement formula, approvals, variance, and reconciliation.',
    module: 'fuel',
    phase: 'P1',
    priority: 'core',
    components: ['Backend', 'admin-dashboard', 'app-dashboard'],
    stories: [
      story({
        id: 'STORY-08-01',
        summary: 'Trainer can request fuel based on calculated entitlement',
        description:
          'Expected liters from odometer delta and vehicle baseline; approval by another user.',
        module: 'fuel',
        phase: 'P1',
        priority: 'core',
        apps: ['admin-dashboard', 'app-dashboard'],
        includeMobile: true,
        beSummary: 'Fuel calculator, request workflow, and receipt APIs',
        feSummary: 'Fuel request and approval screens',
      }),
      story({
        id: 'STORY-08-02',
        summary: 'Management can set fuel prices and review fuel reports',
        description: 'Unit price management and spend/variance reporting.',
        module: 'fuel',
        phase: 'P1',
        priority: 'core',
        apps: ['admin-dashboard'],
        beSummary: 'Fuel price settings and report APIs',
        feSummary: 'Fuel price admin and report views',
      }),
      story({
        id: 'STORY-08-03',
        summary: 'School can reconcile fuel cards and recalibrate baselines',
        description:
          'Plus features for card reconciliation and baseline learning.',
        module: 'fuel',
        phase: 'P4',
        priority: 'plus',
        features: ['F22', 'F23'],
        apps: ['admin-dashboard'],
        beSummary: 'Reconciliation and baseline recalibration jobs',
        feSummary: 'Reconciliation and baseline tools',
      }),
    ],
  },
  {
    id: 'EPIC-09',
    summary: 'Maintenance and workshop',
    description:
      '6-month lock, mileage triggers, work orders, and parts inventory.',
    module: 'maintenance',
    phase: 'P1',
    priority: 'core',
    components: ['Backend', 'admin-dashboard'],
    stories: [
      story({
        id: 'STORY-09-01',
        summary: 'System locks vehicles overdue for the 6-month service',
        description:
          'Alerts at 30/14/3 days and automatic OUT_OF_SERVICE when overdue.',
        module: 'maintenance',
        phase: 'P1',
        priority: 'core',
        apps: ['admin-dashboard'],
        beSummary: 'Maintenance cycle jobs, alerts, and lock rules',
        feSummary: 'Service due calendar and alerts',
      }),
      story({
        id: 'STORY-09-02',
        summary:
          'Workshop can run work orders with mileage-based service triggers',
        description:
          'Work orders plus service due by odometer as well as calendar.',
        module: 'maintenance',
        phase: 'P2',
        priority: 'core',
        features: ['F24', 'F26'],
        apps: ['admin-dashboard'],
        beSummary: 'Work order lifecycle and mileage trigger',
        feSummary: 'Mechanic work-order screens',
      }),
      story({
        id: 'STORY-09-03',
        summary: 'Management can track spare parts and tyres',
        description: 'Inventory with reorder alerts.',
        module: 'maintenance',
        phase: 'P4',
        priority: 'plus',
        features: ['F25'],
        apps: ['admin-dashboard'],
        beSummary: 'Parts/tyre inventory APIs',
        feSummary: 'Inventory and reorder screens',
      }),
    ],
  },
  {
    id: 'EPIC-10',
    summary: 'Safety and accidents',
    description:
      'Accident reporting, fault review, trainer flags, and appeals.',
    module: 'safety',
    phase: 'P1',
    priority: 'core',
    components: ['Backend', 'admin-dashboard', 'app-dashboard'],
    stories: [
      story({
        id: 'STORY-10-01',
        summary: 'Trainer can report an accident with photos and GPS',
        description: 'Evidence-first accident report with severity levels.',
        module: 'safety',
        phase: 'P1',
        priority: 'core',
        apps: ['admin-dashboard', 'app-dashboard'],
        includeMobile: true,
        beSummary: 'Accident report models and APIs',
        feSummary: 'Accident capture and inbox screens',
      }),
      story({
        id: 'STORY-10-02',
        summary: 'Management reviews fault before a trainer flag counts',
        description:
          'Confirm fault, count toward flag only after review, support appeal/clearance.',
        module: 'safety',
        phase: 'P2',
        priority: 'core',
        features: ['F27', 'F28'],
        apps: ['admin-dashboard', 'app-dashboard'],
        beSummary: 'Fault review, flag counter, appeal/clearance APIs',
        feSummary: 'Review, appeal, and clearance workflows',
      }),
      story({
        id: 'STORY-10-03',
        summary: 'Flagged trainers can be assigned refresher training',
        description: 'Plus workflow after a safety flag.',
        module: 'safety',
        phase: 'P3',
        priority: 'plus',
        features: ['F29'],
        apps: ['admin-dashboard'],
        beSummary: 'Refresher assignment rules and APIs',
        feSummary: 'Refresher assignment UI',
      }),
    ],
  },
  {
    id: 'EPIC-11',
    summary: 'HR and assets',
    description:
      'Vehicle custody, employee documents, payroll, and trainer KPIs.',
    module: 'hr',
    phase: 'P2',
    priority: 'core',
    components: ['Backend', 'admin-dashboard'],
    stories: [
      story({
        id: 'STORY-11-01',
        summary:
          'Management can assign vehicles to trainers with handover proof',
        description: 'Asset-to-driver assignment with odometer and photos.',
        module: 'hr',
        phase: 'P2',
        priority: 'core',
        apps: ['admin-dashboard'],
        beSummary: 'Assignment models and APIs',
        feSummary: 'Assignment and handover screens',
      }),
      story({
        id: 'STORY-11-02',
        summary: 'School tracks staff license and certificate renewals',
        description: 'Employee document vault with expiry alerts.',
        module: 'hr',
        phase: 'P2',
        priority: 'core',
        features: ['F31'],
        apps: ['admin-dashboard'],
        beSummary: 'Employee document tracking APIs',
        feSummary: 'Staff document and renewal UI',
      }),
      story({
        id: 'STORY-11-03',
        summary: 'Management can run trainer payroll and see performance KPIs',
        description: 'Commission/payroll plus trainer performance metrics.',
        module: 'hr',
        phase: 'P3',
        priority: 'plus',
        features: ['F30'],
        apps: ['admin-dashboard'],
        beSummary: 'Payroll runs and KPI aggregation APIs',
        feSummary: 'Payroll and trainer KPI dashboards',
      }),
    ],
  },
  {
    id: 'EPIC-12',
    summary: 'Communications and languages',
    description:
      'Announcements, multi-channel notifications, i18n, guardian view, feedback.',
    module: 'communication',
    phase: 'P1',
    priority: 'core',
    components: ['Backend', 'admin-dashboard', 'app-dashboard'],
    stories: [
      story({
        id: 'STORY-12-01',
        summary:
          'Users receive important updates by SMS, push, email, or Telegram',
        description:
          'Notification catalog for enrollment, schedule, payments, and alerts.',
        module: 'communication',
        phase: 'P1',
        priority: 'core',
        features: ['F32'],
        apps: ['admin-dashboard', 'app-dashboard'],
        beSummary: 'Multi-channel notification dispatch and preferences',
        feSummary: 'Notification center and preference screens',
      }),
      story({
        id: 'STORY-12-02',
        summary: 'Product works in English, Amharic, and Afan Oromo',
        description:
          'UI languages plus Ethiopian calendar display where needed.',
        module: 'communication',
        phase: 'P2',
        priority: 'core',
        features: ['F33'],
        apps: ['admin-dashboard', 'app-dashboard', 'top-website'],
        beSummary: 'User language preference APIs',
        feSummary: 'Add om locale and calendar display across apps',
      }),
      story({
        id: 'STORY-12-03',
        summary: 'Guardians can view a minor trainee’s progress',
        description: 'Read-only guardian access for trainees under 18.',
        module: 'communication',
        phase: 'P3',
        priority: 'plus',
        features: ['F34'],
        apps: ['app-dashboard'],
        beSummary: 'Guardian linkage and scoped read APIs',
        feSummary: 'Guardian read-only portal views',
      }),
      story({
        id: 'STORY-12-04',
        summary: 'Trainees can send feedback and complaints',
        description: 'Ratings and ticket desk for management.',
        module: 'communication',
        phase: 'P3',
        priority: 'plus',
        features: ['F35'],
        apps: ['admin-dashboard', 'app-dashboard'],
        beSummary: 'Feedback and ticket APIs',
        feSummary: 'Feedback form and complaint desk UI',
      }),
    ],
  },
  {
    id: 'EPIC-13',
    summary: 'Analytics and reports',
    description:
      'Operational reports, executive KPIs, scheduled email, forecasting.',
    module: 'analytics',
    phase: 'P1',
    priority: 'core',
    components: ['Backend', 'admin-dashboard'],
    stories: [
      story({
        id: 'STORY-13-01',
        summary: 'Management can run and export operational reports',
        description: 'Core report catalog with filters and export.',
        module: 'analytics',
        phase: 'P1',
        priority: 'core',
        apps: ['admin-dashboard'],
        beSummary: 'Report run/export APIs',
        feSummary: 'Report catalog and export UI',
      }),
      story({
        id: 'STORY-13-02',
        summary: 'Management sees a live executive KPI dashboard',
        description: 'Today, money, fleet, safety, and learning tiles.',
        module: 'analytics',
        phase: 'P1',
        priority: 'core',
        features: ['F36'],
        apps: ['admin-dashboard'],
        beSummary: 'KPI aggregation APIs',
        feSummary: 'Executive dashboard screens',
      }),
      story({
        id: 'STORY-13-03',
        summary: 'Reports can be emailed on a schedule',
        description: 'Scheduled report delivery to allowed recipients.',
        module: 'analytics',
        phase: 'P2',
        priority: 'core',
        features: ['F37'],
        apps: ['admin-dashboard'],
        beSummary: 'Report schedule jobs and email delivery',
        feSummary: 'Schedule configuration UI',
      }),
      story({
        id: 'STORY-13-04',
        summary: 'Management can view simple demand and cost forecasts',
        description: 'Advisory forecasts for planning.',
        module: 'analytics',
        phase: 'P4',
        priority: 'plus',
        apps: ['admin-dashboard'],
        beSummary: 'Forecast calculation APIs',
        feSummary: 'Forecast views with assumptions',
      }),
    ],
  },
  {
    id: 'EPIC-14',
    summary: 'Security and compliance',
    description:
      'MFA, device binding, audit export, backups, and privacy controls.',
    module: 'security',
    phase: 'P2',
    priority: 'core',
    components: ['Backend', 'admin-dashboard'],
    stories: [
      story({
        id: 'STORY-14-01',
        summary: 'Staff must use MFA and trainers bind trusted devices',
        description: 'Stronger login for staff; device approval for trainers.',
        module: 'security',
        phase: 'P2',
        priority: 'core',
        features: ['F38'],
        apps: ['admin-dashboard', 'app-dashboard'],
        includeMobile: true,
        beSummary: 'MFA and device-binding APIs',
        feSummary: 'MFA setup and device approval screens',
      }),
      story({
        id: 'STORY-14-02',
        summary: 'Management can export an immutable audit trail',
        description:
          'Who did what, when, with before/after on sensitive changes.',
        module: 'security',
        phase: 'P2',
        priority: 'core',
        features: ['F39'],
        apps: ['admin-dashboard'],
        beSummary: 'Extend audit coverage and export APIs',
        feSummary: 'Audit log search and export UI',
      }),
      story({
        id: 'STORY-14-03',
        summary: 'IT can run backups, retention, and privacy controls',
        description: 'Backups/DR defaults plus masking and retention rules.',
        module: 'security',
        phase: 'P2',
        priority: 'core',
        features: ['F40'],
        apps: ['admin-dashboard'],
        beSummary: 'Backup/retention jobs and privacy controls',
        feSummary: 'IT settings for retention and privacy',
      }),
    ],
  },
  {
    id: 'EPIC-15',
    summary: 'Integrations and go-live readiness',
    description:
      'Payment/SMS adapters, migration tools, automation jobs, and pilot exit.',
    module: 'integrations',
    phase: 'P1',
    priority: 'core',
    components: ['Backend', 'admin-dashboard', 'Infra'],
    stories: [
      story({
        id: 'STORY-15-01',
        summary: 'School can connect payment and messaging providers',
        description: 'Adapters for Chapa/Telebirr/CBE, SMS, Telegram, push.',
        module: 'integrations',
        phase: 'P1',
        priority: 'core',
        apps: ['admin-dashboard'],
        beSummary: 'Provider adapters and webhook handlers',
        feSummary: 'Integration settings screens',
      }),
      story({
        id: 'STORY-15-02',
        summary:
          'Team can import paper records and run automated rules reliably',
        description: 'CSV migration templates plus monitored rule-engine jobs.',
        module: 'integrations',
        phase: 'P1',
        priority: 'core',
        apps: ['admin-dashboard'],
        beSummary: 'Import validation and rules automation jobs',
        feSummary: 'Import wizard and job health views',
      }),
      story({
        id: 'STORY-15-03',
        summary: 'Pilot school can run daily operations without paper',
        description:
          'Exit gate: attendance + odometer + calculator fuel for pilot fleet.',
        module: 'platform',
        phase: 'P1',
        priority: 'core',
        apps: ['admin-dashboard', 'app-dashboard'],
        beSummary: 'Pilot seed data, contract tests, and readiness checks',
        feSummary: 'Pilot checklist and smoke flows in portals',
      }),
    ],
  },
];

// story() returns arrays — flatten once
for (const epic of EPICS) {
  epic.stories = epic.stories.flat();
}

const TRACE_FEATURES = [
  ['F01', 'STORY-03-03', 'P2'],
  ['F02', 'STORY-03-02', 'P1'],
  ['F03', 'STORY-03-02,STORY-03-04', 'P1-P2'],
  ['F04', 'STORY-02-03', 'P3'],
  ['F05', 'STORY-02-04', 'P3'],
  ['F06', 'STORY-04-03', 'P3'],
  ['F07', 'STORY-04-04', 'P3'],
  ['F08', 'STORY-04-02', 'P3'],
  ['F09', 'STORY-04-05', 'P3'],
  ['F10', 'STORY-05-01', 'P1'],
  ['F11', 'STORY-05-03', 'P3'],
  ['F12', 'STORY-05-04', 'P3'],
  ['F13', 'STORY-05-04', 'P3'],
  ['F14', 'STORY-06-01', 'P1'],
  ['F15', 'STORY-06-02', 'P1'],
  ['F16-F18,F21', 'STORY-07-04', 'P4'],
  ['F19,F20', 'STORY-07-03', 'P2'],
  ['F22,F23', 'STORY-08-03', 'P4'],
  ['F24,F26', 'STORY-09-02', 'P2'],
  ['F25', 'STORY-09-03', 'P4'],
  ['F27,F28', 'STORY-10-02', 'P2'],
  ['F29', 'STORY-10-03', 'P3'],
  ['F30', 'STORY-11-03', 'P3'],
  ['F31', 'STORY-11-02', 'P2'],
  ['F32', 'STORY-12-01', 'P1'],
  ['F33', 'STORY-12-02', 'P2'],
  ['F34', 'STORY-12-03', 'P3'],
  ['F35', 'STORY-12-04', 'P3'],
  ['F36', 'STORY-13-02', 'P1'],
  ['F37', 'STORY-13-03', 'P2'],
  ['F38', 'STORY-14-01', 'P2'],
  ['F39', 'STORY-14-02', 'P2'],
  ['F40', 'STORY-14-03', 'P2'],
];

const SPRINT2 = [
  'STORY-02-01-BE',
  'STORY-02-01-FE',
  'STORY-02-02-BE',
  'STORY-02-02-FE',
  'STORY-03-01-BE',
  'STORY-03-01-FE',
  'STORY-04-01-BE',
  'STORY-04-01-FE',
  'STORY-05-02-BE',
  'STORY-05-02-FE',
];

function flattenIssues() {
  const issues = [];
  for (const epic of EPICS) {
    issues.push({
      externalId: epic.id,
      issueType: 'Epic',
      summary: epic.summary,
      description: epic.description,
      parentExternalId: null,
      labels: labels(
        `module-${epic.module}`,
        `phase-${epic.phase}`,
        `priority-${epic.priority}`,
      ),
      components: epic.components,
      priority: epic.phase === 'P1' ? 'Highest' : 'High',
      acceptanceCriteria: [],
    });
    for (const s of epic.stories) {
      issues.push({
        externalId: s.id,
        issueType: 'Story',
        summary: s.summary,
        description: s.description,
        parentExternalId: epic.id,
        labels: s.labels,
        components: s.components,
        priority: s.priority,
        acceptanceCriteria: s.acceptanceCriteria,
      });
      for (const t of s.tasks) {
        issues.push({
          externalId: t.id,
          issueType: 'Task',
          summary: t.summary,
          description: t.description,
          parentExternalId: s.id,
          labels: t.labels,
          components: t.components,
          priority: t.priority,
          acceptanceCriteria: [],
        });
      }
    }
  }
  return issues;
}

function renderMd(issues) {
  const lines = [];
  lines.push('# TOP-DS-IMS — Clearer Jira Backlog');
  lines.push('');
  lines.push('Shape: **Epic → Backend Story | Frontend Story → task**');
  lines.push(
    'Project: **KAN** | Filter labels: `backend` / `frontend` | Sprint: `sprint-2`',
  );
  lines.push('');
  lines.push('## Conventions');
  lines.push('');
  lines.push(
    '- Each story is **either** Backend **or** Frontend (never both).',
  );
  lines.push('- Stories and tasks use filter labels `backend` or `frontend`.');
  lines.push('- Summaries start with `[Backend]` or `[Frontend]`.');
  lines.push('- Sprint 2 stories also have label `sprint-2`.');
  lines.push('');
  lines.push('## Sprint 2 stories');
  lines.push('');
  for (const id of SPRINT2) lines.push(`- ${id}`);
  lines.push('');
  lines.push('## Epics, Stories, Tasks');
  lines.push('');

  for (const epic of EPICS) {
    lines.push(`### ${epic.id}: ${epic.summary}`);
    lines.push('');
    lines.push(epic.description);
    lines.push('');
    for (const s of epic.stories) {
      const layer =
        s.layer || (s.labels.includes('backend') ? 'backend' : 'frontend');
      const sprintTag = s.sprint2 ? ' `sprint-2`' : '';
      lines.push(`#### ${s.id}: ${s.summary} \`${layer}\`${sprintTag}`);
      lines.push('');
      lines.push(s.description);
      if (s.acceptanceCriteria?.length) {
        lines.push('');
        lines.push('Acceptance criteria:');
        for (const ac of s.acceptanceCriteria) lines.push(`- ${ac}`);
      }
      lines.push('');
      lines.push('| Task | Layer |');
      lines.push('| --- | --- |');
      for (const t of s.tasks) {
        const tLayer = t.labels.includes('backend') ? 'backend' : 'frontend';
        lines.push(`| ${t.id}: ${t.summary} | ${tLayer} |`);
      }
      lines.push('');
    }
  }

  lines.push('## Feature traceability');
  lines.push('');
  lines.push('| Feature | Story | Phase |');
  lines.push('| --- | --- | --- |');
  for (const [f, st, ph] of TRACE_FEATURES) {
    lines.push(`| ${f} | ${st} | ${ph} |`);
  }
  lines.push('');
  lines.push(`_Generated issues: ${issues.length}._`);
  lines.push('');
  return lines.join('\n');
}

const issues = flattenIssues();
fs.writeFileSync(
  path.join(OUT_DIR, 'jira-seed.json'),
  JSON.stringify(issues, null, 2),
  'utf8',
);
fs.writeFileSync(
  path.join(OUT_DIR, 'TIVER_DS_IMS_Jira_Backlog.md'),
  renderMd(issues),
  'utf8',
);

const byType = issues.reduce((a, i) => {
  a[i.issueType] = (a[i.issueType] || 0) + 1;
  return a;
}, {});
const sprintStories = issues.filter(
  (i) => i.issueType === 'Story' && (i.labels || []).includes('sprint-2'),
).length;
console.log(
  'Wrote',
  issues.length,
  'issues',
  byType,
  'sprint-2 stories:',
  sprintStories,
);
