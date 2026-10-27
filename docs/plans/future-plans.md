# future-plans



Future Plans

Future Plans
This document tracks planned features and improvements for the Aerojet Academy platform.
**Last audited:** 2026-09-07

---

## 01 · 01 · 01 · 🎓 1. Academy Class Management Redesign

### Student &amp; Batch Enrollment

**Batch Selection**: Bulk-selection interface to enroll entire batches (Academic Year + Semester cohorts) into a class in one action.

**Roster Management**: Comprehensive student list view within each class with status tracking (Enrolled, Dropped, Completed).

**Auto-Enrollment Logic**: Link classes to specific student qualifications or pathway requirements *(engine exists in `lib/enrollment/engine.ts` — auto-enrolls via `AcademicTerm` → `TermCourseAssignment` mapping)*

### Pathway &amp; Academic Context

**Pathway Constraints**: Restrict class visibility or enrollment based on the student's assigned `StudyPathway` *(done 2026-05-06 — enrollment page filters by license targets via `applicableCategories`)*

**Pre-requisite Validation**: Automatic checking if students meet the course requirements before allowing class assignment *(done 2026-05-06 — `validatePrerequisites()` in `lib/enrollment/validation.ts`, uses `requiresPrerequisite` + `prerequisites[]` on Course)*

### Physical Resource Management

**Classroom Mapping**: Assign classes to specific physical rooms or labs in the academy.

**Capacity Enforcement**: Real-time validation of `maxStudents` against physical room seating capacity.

**Seating Arrangements**: Interactive floor plan / seating chart designer with drag-and-drop student assignment and visual occupancy heatmaps *(done 2026-05-13 — FloorPlanDesigner with CSS grid paint-drag tools, exam + class seating assignment, student-facing seating view)*

### Enhanced Scheduling

**Weekly Schedule UI**: Replace JSON configuration with a visual calendar/grid picker for daily instruction hours.

**Conflict Detection**: Time-based examiner overlap (respects `maxParallelSittings`) and venue overlap detection *(done 2026-05-06)*

**Holiday/Break Exclusion**: Automatically exclude academy holidays from the session count *(done 2026-05-06 — `isHoliday` field on `AdminCalendarEvent`, `lib/calendar/holidays.ts` helper, integrated into exam scheduler)*

---

## 02 · 02 · 02 · 👥 2. Student Peer Visibility

### Classmate Directory

**Class Roster View**: Students assigned to a class can view a directory of classmates with profile photos/avatars and full names *(done 2026-05-06)*

**Sort &amp; Filter**: Sortable by name, with search functionality *(done 2026-05-06)*

**Profile Cards**: Compact card layout with student avatar, name, and study pathway badge *(done 2026-05-06)*

### Year Group / Batch Directory

**Batch-level View**: Toggle between viewing just their class and the full intake batch *(done 2026-05-06)*

**Class Filtering**: Tabs/filters to switch between own class and full batch *(done 2026-05-06)*

**Privacy Controls**: Only enrolled students within the same academic year or intake group can see each other. Enforced at API level via RLS or scoped queries *(done 2026-05-06)*

---

## 03 · 03 · 03 · 📊 3. Advanced Analytics &amp;amp;amp;amp; Reporting

### Predictive Analytics

Revenue forecasting based on historical exam enrollment trends *(done 2026-05-06 — `getRevenueForecast()` in `lib/analytics/forecasting.ts`, linear regression + EMA hybrid with confidence intervals)*

Enrollment pipeline predictions (applicant to student conversion rates) *(done 2026-05-06 — `getEnrollmentPipeline()` in `lib/analytics/forecasting.ts`, monthly conversion rate tracking + prediction)*

### Automated Reporting

Scheduled PDF reports for board members (Revenue, Enrollment, Attendance) *(done 2026-05-06, **hidden** — see Hidden Features section)*

Email-based report delivery on configurable schedules (weekly/monthly) *(done 2026-05-06, **hidden** — see Hidden Features section)*

### Performance Benchmarking

Year-over-year comparison dashboards *(done 2026-05-06)*

Automatic trend detection with anomaly highlighting *(done 2026-05-06 — `detectTrends()` in `lib/analytics/forecasting.ts`, z-score anomaly detection across revenue/enrollment/pass-rate)*

---

## 04 · 04 · 04 · 🏗️ 4. Structural Improvements (P2 Backlog)

### Code Quality

Break up long functions — `getDashboardData` refactored into helper functions *(done 2026-05-06)*

Break up `UsersTable` (479→230 lines) — extracted `UsersTableRow`, `UsersTableFilters`, shared types *(done 2026-05-06)*

Add `error.tsx` in `(auth)` segment *(done 2026-05-06)*

Add `not-found.tsx` in `(auth)` and `(portal)` segments *(done 2026-05-06)*

Remove dead config — 3 unused font families in `tailwind.config.ts` *(done 2026-05-06)*

### Polish

Centralize hardcoded values — status arrays now in `lib/utils/constants.ts` with Prisma-typed constants *(done 2026-05-06)*

Replace `&amp;amp;lt;img&amp;amp;gt;` with `next/image` — 2 instances in newsroom create page *(done 2026-05-06)*

Rate limiting — `submit-payment-proof` rate-limited to 5/hr per IP *(done 2026-05-06)*

---

## 05 · 05 · 05 · 💰 5. Financial System Enhancements

### Revenue by Programme Type — Year/Month Scoping

- [x] `getRevenueByProgrammeType()` and `getPaymentStatusBreakdown()` now accept `year`/`month` params *(done 2026-05-06)*

### Invoice Generation

Auto-generate PDF invoices for enrollment payments.

Invoice numbering system tied to academic year. *(Invoice model exists in schema — needs generation logic)*

### Payment Gateway Integration

Direct online payment via Stripe/Paystack instead of manual proof uploads. *(Stripe webhook handler exists, checkout flow not built)*

Automatic reconciliation on payment webhook confirmation.

---

## 06 · 06 · 06 · 🔐 6. Security &amp;amp;amp;amp; Compliance

### Audit Trail Enhancements

Immutable audit log CSV export for regulatory compliance *(done 2026-05-06)*

Audit log retention policies and archival *(done 2026-05-06 — configurable via `audit_log_retention_days` setting, `AuditLogArchive` model, archival before deletion in cron)*

### Access Control

Adopt granular permissions (`requirePermission()`) in critical staff endpoints — audit logs, go/no-go, role changes, enrollment approval, payment approval/rejection *(done 2026-05-06)*

Two-factor authentication for staff accounts *(done 2026-05-13 — TOTP-based 2FA via otplib v5, Settings → Security tab, login flow 2FA interception)*

---

---

## 07 · 07 · 07 · ✅ Implemented (completed after last audit)

The following features were planned or implied in earlier versions and are now fully built:

| Feature | Implementation | Date |  |
| PDF certificate generation | `lib/certificates/generator.ts` | 2026-05 |  |
| QR code document verification | `app/(public)/verify/[certificateId]/page.tsx`, `app/api/certificates/verify/[certificateId]/route.ts` | 2026-05 |  |
| SEB (Safe Exam Browser) integration | `lib/exams/useAntiCheat.ts`, BEK rotation cron, student SEB download | 2026-07 |  |
| Internal exam bank &amp; sessions | `lib/exams/`, `app/staff/exams/`, exam question banks, sessions, operations | 2026-06 |  |
| Newsroom (public + staff) | `app/(public)/newsroom/`, `app/staff/newsroom/`, SEO, cover images, author attribution | 2026-05 |  |
| Audit hash chain | Immutable audit log with chaining | 2026-05 |  |
| LLM Council framework | `agents/skills/llm-council/`, multi-persona evaluation system | 2026-07 |  |
## 08 · 08 · 08 · 📄 7. PDF Template System &amp;amp;amp;amp; Document Verification

**Detailed plan:** [`docs/plans/pdf-template-system.md`](./pdf-template-system.md)

**Status:** Decisions resolved (2026-09-07) — awaiting implementation. Access control: ADMIN/SUPER_ADMIN only. No signature approval workflow required.

### Template Configuration

Data-driven PDF templates — ADMIN/SUPER_ADMIN can edit all text content, labels, and descriptions via UI

Template lifecycle management (Draft → Active → Archived) with cloning

Per-template branding overrides (logo, watermark, footer)

Configurable certificate numbering format (`CERT-{YYYY}-{SEQ:4}`)

### Signature Management

Upload and manage digital signature images (PNG/JPG, Supabase Storage)

Assign signatures to template positions (left/right slots) — different templates can have different signers

Signature expiry tracking for role changes

Signer name and role label management

Audit log entries for signature uploads

### Document Verification (QR Codes)

Unique verification code per generated document *(done 2026-05 — certificateId-based verification)*

QR code embedded in PDF footer/accreditation area *(done 2026-05 — QR rendered in certificate PDF)*

Public `/verify/[code]` page — no auth required, shows document authenticity *(done 2026-05 — `app/(public)/verify/[certificateId]/page.tsx`)*

Verification record with recipient, document type, issue date, certificate number *(done 2026-05 — `CertificateVerification` model + API route)*

### Enhanced Preview

Real student data picker in Live PDF Viewer

Template selector dropdown in preview

Live signature rendering in preview

---

## 09 · 09 · 09 · 📋 Priority Implementation Queue

All remaining items ordered from **quickest/easiest** to **longest/hardest**.
Use this queue to pick the next item to implement.
### Tier 1 — Quick Wins (under 1 hour each)

| # | Item | Est. | Section | Status |  |
| 1 | Add `error.tsx` in `(auth)` segment | ~10 min | 4 | **Done** |  |
| 2 | Add `not-found.tsx` in `(auth)` and `(portal)` segments | ~10 min | 4 | **Done** |  |
| 3 | Remove 3 unused font families from `tailwind.config.ts` | ~5 min | 4 | **Done** |  |
| 4 | Replace 2 `&amp;amp;lt;img&amp;amp;gt;` with `next/image` in newsroom create page | ~10 min | 4 | **Done** |  |
| 5 | Add `year`/`month` params to `getRevenueByProgrammeType()` and `getPaymentStatusBreakdown()` | ~30 min | 5 | **Done** |  |
| 6 | Add audit log CSV export endpoint | ~30 min | 6 | **Done** |  |
### Tier 2 — Medium Tasks (1-4 hours each)

| # | Item | Est. | Section | Status |  |
| 7 | Rate limiting on `submit-payment-proof` and public routes | ~1-2 hr | 4 | **Done** |  |
| 8 | Break up `getDashboardData` (183 lines) into helper functions | ~1-2 hr | 4 | **Done** |  |
| 9 | Centralize hardcoded status arrays with Prisma-typed constants | ~2-3 hr | 4 | **Done** |  |
| 10 | Adopt granular permissions in critical staff endpoints | ~2-3 hr | 6 | **Done** |  |
| 11 | Scheduling conflict detection (examiner + venue time overlap) | ~2-3 hr | 1 | **Done** |  |
### Tier 3 — Medium-Large Features (4-8 hours each)

| # | Item | Est. | Section | Status |  |
| 12 | Student classmate/batch directory with RLS scoping | ~4-5 hr | 2 | **Done** |  |
| 13 | Scheduled PDF reports via email (cron + Resend) | ~4-5 hr | 3 | **Done** (hidden) |  |
| 14 | Invoice PDF generation with auto-numbering | ~4-5 hr | 5 | **Done** (hidden) |  |
| 15 | Year-over-year comparison dashboard | ~4-5 hr | 3 | **Done** |  |
### Tier 4 — Large Features (1-3 days each)

| # | Item | Est. | Section | Status |  |
| 16 | Revenue forecasting / predictive analytics | ~1-2 days | 3 | **Done** |  |
| 17 | Batch enrollment interface (bulk class assignment) | ~1-2 days | 1 | **Done** |  |
| 18 | Visual weekly schedule UI (calendar-based class scheduling) | ~1-2 days | 1 | **Done** |  |
| 19 | Classroom/room mapping + capacity enforcement | ~1 day | 1 | **Done** |  |
| 20 | Stripe/Paystack checkout flow for students | ~2-3 days | 5 | **Deferred** |  |
| 25 | PDF Template System (Schema + Backend + UI + Integration) | ~3-4 days | 7 |  |  |
### Tier 5 — Major Projects (3+ days each)

| # | Item | Est. | Section | Status |  |
| 21 | Two-factor authentication for staff | ~3-4 days | 6 | **Done** |  |
| 22 | Seating arrangements (interactive floor plan designer) | ~5+ days | 1 | **Done** |  |
| 23 | Pre-requisite validation + auto-enrollment logic | ~3-4 days | 1 | **Done** |  |
| 24 | Audit log retention policies and archival | ~1-2 days | 6 | **Done** |  |
## 10 · 10 · 10 · 🔒 Hidden Features (To Unhide Later)

The following features are fully implemented but temporarily hidden. To re-enable, follow the steps below.

### 1. Scheduled PDF Reports (Item 13)

**File**: `app/api/cron/scheduled-reports/route.ts`

**How**: Remove lines 13-14 (`return NextResponse.json({ success: true, message: 'Feature disabled' })`). The rest of the handler is live code below.

### 2. Student Invoices &amp; PDF Generation (Item 14)

Three files to touch:

**Sidebar** — `app/student/_components/StudentSidebar.tsx`

- Uncomment line 54 (`{ label: 'My Invoices', ... }`)

**Invoices page** — `app/student/invoices/page.tsx`

Delete the active `StudentInvoicesPage` function (the one-liner with `redirect`).

Uncomment the `/* ... */` block containing `StudentInvoicesPageFull` and rename it to `StudentInvoicesPage`.

Uncomment the imports at the top of the file.

**PDF download API** — `app/api/student/invoices/[id]/download/route.ts`

Delete the active `GET()` function (the one-liner returning 403).

Uncomment the `/* ... */` block containing the full `GET` handler.

Uncomment the imports at the top of the file.

On this page
[🎓 1. Academy Class Management Redesign](#1-academy-class-management-redesign)
[Student &amp; Batch Enrollment](#student-batch-enrollment)
[Pathway &amp; Academic Context](#pathway-academic-context)
[Physical Resource Management](#physical-resource-management)
[Enhanced Scheduling](#enhanced-scheduling)
[👥 2. Student Peer Visibility](#2-student-peer-visibility)
[Classmate Directory](#classmate-directory)
[Year Group / Batch Directory](#year-group-batch-directory)
[📊 3. Advanced Analytics &amp; Reporting](#3-advanced-analytics-reporting)
[Predictive Analytics](#predictive-analytics)
[Automated Reporting](#automated-reporting)
[Performance Benchmarking](#performance-benchmarking)
[🏗️ 4. Structural Improvements (P2 Backlog)](#4-structural-improvements-p2-backlog)
[Code Quality](#code-quality)
[Polish](#polish)
[💰 5. Financial System Enhancements](#5-financial-system-enhancements)
[Revenue by Programme Type — Year/Month Scoping](#revenue-by-programme-type-yearmonth-scoping)
[Invoice Generation](#invoice-generation)
[Payment Gateway Integration](#payment-gateway-integration)
[🔐 6. Security &amp; Compliance](#6-security-compliance)
[Audit Trail Enhancements](#audit-trail-enhancements)
[Access Control](#access-control)
[✅ Implemented (completed after last audit)](#implemented-completed-after-last-audit)
[📄 7. PDF Template System &amp; Document Verification](#7-pdf-template-system-document-verification)
[Template Configuration](#template-configuration)
[Signature Management](#signature-management)
[Document Verification (QR Codes)](#document-verification-qr-codes)
[Enhanced Preview](#enhanced-preview)
[📋 Priority Implementation Queue](#priority-implementation-queue)
[Tier 1 — Quick Wins (under 1 hour each)](#tier-1-quick-wins-under-1-hour-each)
[Tier 2 — Medium Tasks (1-4 hours each)](#tier-2-medium-tasks-1-4-hours-each)
[Tier 3 — Medium-Large Features (4-8 hours each)](#tier-3-medium-large-features-4-8-hours-each)
[Tier 4 — Large Features (1-3 days each)](#tier-4-large-features-1-3-days-each)
[Tier 5 — Major Projects (3+ days each)](#tier-5-major-projects-3-days-each)
[🔒 Hidden Features (To Unhide Later)](#hidden-features-to-unhide-later)
[1. Scheduled PDF Reports (Item 13)](#1-scheduled-pdf-reports-item-13)
[2. Student Invoices &amp; PDF Generation (Item 14)](#2-student-invoices-pdf-generation-item-14)
On this page
[01 · 🎓 1. Academy Class Management Redesign](#01-1-academy-class-management-redesign)
[Student &amp;amp; Batch Enrollment](#student-amp-batch-enrollment)
[Pathway &amp;amp; Academic Context](#pathway-amp-academic-context)
[Physical Resource Management](#physical-resource-management)
[Enhanced Scheduling](#enhanced-scheduling)
[02 · 👥 2. Student Peer Visibility](#02-2-student-peer-visibility)
[Classmate Directory](#classmate-directory)
[Year Group / Batch Directory](#year-group-batch-directory)
[03 · 📊 3. Advanced Analytics &amp;amp;amp; Reporting](#03-3-advanced-analytics-ampamp-reporting)
[Predictive Analytics](#predictive-analytics)
[Automated Reporting](#automated-reporting)
[Performance Benchmarking](#performance-benchmarking)
[04 · 🏗️ 4. Structural Improvements (P2 Backlog)](#04-4-structural-improvements-p2-backlog)
[Code Quality](#code-quality)
[Polish](#polish)
[05 · 💰 5. Financial System Enhancements](#05-5-financial-system-enhancements)
[Revenue by Programme Type — Year/Month Scoping](#revenue-by-programme-type-yearmonth-scoping)
[Invoice Generation](#invoice-generation)
[Payment Gateway Integration](#payment-gateway-integration)
[06 · 🔐 6. Security &amp;amp;amp; Compliance](#06-6-security-ampamp-compliance)
[Audit Trail Enhancements](#audit-trail-enhancements)
[Access Control](#access-control)
[07 · ✅ Implemented (completed after last audit)](#07-implemented-completed-after-last-audit)
[08 · 📄 7. PDF Template System &amp;amp;amp; Document Verification](#08-7-pdf-template-system-ampamp-document-verification)
[Template Configuration](#template-configuration)
[Signature Management](#signature-management)
[Document Verification (QR Codes)](#document-verification-qr-codes)
[Enhanced Preview](#enhanced-preview)
[09 · 📋 Priority Implementation Queue](#09-priority-implementation-queue)
[Tier 1 — Quick Wins (under 1 hour each)](#tier-1-quick-wins-under-1-hour-each)
[Tier 2 — Medium Tasks (1-4 hours each)](#tier-2-medium-tasks-1-4-hours-each)
[Tier 3 — Medium-Large Features (4-8 hours each)](#tier-3-medium-large-features-4-8-hours-each)
[Tier 4 — Large Features (1-3 days each)](#tier-4-large-features-1-3-days-each)
[Tier 5 — Major Projects (3+ days each)](#tier-5-major-projects-3-days-each)
[10 · 🔒 Hidden Features (To Unhide Later)](#10-hidden-features-to-unhide-later)
[1. Scheduled PDF Reports (Item 13)](#1-scheduled-pdf-reports-item-13)
[2. Student Invoices &amp;amp; PDF Generation (Item 14)](#2-student-invoices-amp-pdf-generation-item-14)

  On this page
  [01 · 01 · 🎓 1. Academy Class Management Redesign](#01-01-1-academy-class-management-redesign)
    [Student &amp;amp; Batch Enrollment](#student-amp-batch-enrollment)
    [Pathway &amp;amp; Academic Context](#pathway-amp-academic-context)
    [Physical Resource Management](#physical-resource-management)
    [Enhanced Scheduling](#enhanced-scheduling)
    [02 · 02 · 👥 2. Student Peer Visibility](#02-02-2-student-peer-visibility)
    [Classmate Directory](#classmate-directory)
    [Year Group / Batch Directory](#year-group-batch-directory)
    [03 · 03 · 📊 3. Advanced Analytics &amp;amp;amp;amp; Reporting](#03-03-3-advanced-analytics-ampampamp-reporting)
    [Predictive Analytics](#predictive-analytics)
    [Automated Reporting](#automated-reporting)
    [Performance Benchmarking](#performance-benchmarking)
    [04 · 04 · 🏗️ 4. Structural Improvements (P2 Backlog)](#04-04-4-structural-improvements-p2-backlog)
    [Code Quality](#code-quality)
    [Polish](#polish)
    [05 · 05 · 💰 5. Financial System Enhancements](#05-05-5-financial-system-enhancements)
    [Revenue by Programme Type — Year/Month Scoping](#revenue-by-programme-type-yearmonth-scoping)
    [Invoice Generation](#invoice-generation)
    [Payment Gateway Integration](#payment-gateway-integration)
    [06 · 06 · 🔐 6. Security &amp;amp;amp;amp; Compliance](#06-06-6-security-ampampamp-compliance)
    [Audit Trail Enhancements](#audit-trail-enhancements)
    [Access Control](#access-control)
    [07 · 07 · ✅ Implemented (completed after last audit)](#07-07-implemented-completed-after-last-audit)
    [08 · 08 · 📄 7. PDF Template System &amp;amp;amp;amp; Document Verification](#08-08-7-pdf-template-system-ampampamp-document-verification)
    [Template Configuration](#template-configuration)
    [Signature Management](#signature-management)
    [Document Verification (QR Codes)](#document-verification-qr-codes)
    [Enhanced Preview](#enhanced-preview)
    [09 · 09 · 📋 Priority Implementation Queue](#09-09-priority-implementation-queue)
    [Tier 1 — Quick Wins (under 1 hour each)](#tier-1-quick-wins-under-1-hour-each)
    [Tier 2 — Medium Tasks (1-4 hours each)](#tier-2-medium-tasks-1-4-hours-each)
    [Tier 3 — Medium-Large Features (4-8 hours each)](#tier-3-medium-large-features-4-8-hours-each)
    [Tier 4 — Large Features (1-3 days each)](#tier-4-large-features-1-3-days-each)
    [Tier 5 — Major Projects (3+ days each)](#tier-5-major-projects-3-days-each)
    [10 · 10 · 🔒 Hidden Features (To Unhide Later)](#10-10-hidden-features-to-unhide-later)
    [1. Scheduled PDF Reports (Item 13)](#1-scheduled-pdf-reports-item-13)
    [2. Student Invoices &amp;amp; PDF Generation (Item 14)](#2-student-invoices-amp-pdf-generation-item-14)