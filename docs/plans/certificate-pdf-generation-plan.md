# certificate-pdf-generation-plan



Certificate Template &amp;amp; PDF Generation Plan

Certificate Template &amp; PDF Generation Plan

## 01 · 01 · 01 · Objective

Add a certificate generation system for completed internal exams and short courses, with an admin toggle to enable/disable the feature.

## 02 · 02 · 02 · Current State

`InternalExamSession` has `isPublished`, `score`, `percentage`, `passed` fields

No certificate model or generation logic exists

No PDF generation library installed

## 03 · 03 · 03 · Requirements

**Admin toggle** — SystemSetting `certificates_enabled` (default: `false` for internal exams)

**Template system** — HTML template with variables: `{{studentName}}`, `{{courseName}}`, `{{moduleCode}}`, `{{score}}`, `{{percentage}}`, `{{date}}`, `{{certificateId}}`

**PDF generation** — Use `@react-pdf/renderer` or `puppeteer` for PDF output

**Storage** — Store generated PDFs in Supabase storage (`aerojet-documents` bucket, `certificates/` folder)

**Download** — Student can download from exam results page; staff can download from session detail

**Verification** — Unique certificate ID with QR code for external verification

## 04 · 04 · 04 · Implementation Steps

### Step 1: Install dependencies

```bash
bun add @react-pdf/renderer  # or puppeteer

```

### Step 2: Database schema

```prisma
model Certificate {
  id            String    @id @default(cuid())
  certificateId String    @unique  // e.g. &amp;amp;quot;CERT-2026-0001&amp;amp;quot;
  sessionId     String?
  studentId     String
  courseId      String?
  moduleCode    String?
  template      String    @default(&amp;amp;quot;internal_exam&amp;amp;quot;)
  score         Float?
  percentage    Float?
  issuedAt      DateTime  @default(now())
  issuedBy      String?
  pdfUrl        String?
  verified      Boolean   @default(false)
}

```

### Step 3: Certificate service

`lib/certificates/generator.ts` — template rendering + PDF generation

`lib/certificates/templates/` — HTML/React PDF templates

`app/api/certificates/[id]/route.ts` — serve PDF

`app/api/certificates/verify/[certificateId]/route.ts` — public verification

### Step 4: Admin settings

Add `certificates_enabled` to SystemSetting

Add certificate template editor to staff settings

### Step 5: Student/staff UI

&quot;Download Certificate&quot; button on exam results

Certificate verification page at `/verify/[certificateId]`

## 05 · 05 · 05 · Files to Create/Modify

`prisma/schema.prisma` (add `Certificate` model)

`lib/certificates/generator.ts` (new)

`lib/certificates/templates/internal-exam.tsx` (new)

`app/api/certificates/[id]/route.ts` (new)

`app/api/certificates/verify/[certificateId]/route.ts` (new)

`app/student/exams/internal/[sessionId]/page.tsx`

`app/staff/exams/internal/sessions/[id]/page.tsx`

`app/staff/settings/page.tsx`

## 06 · 06 · 06 · Acceptance Criteria

Admin can enable/disable certificate generation

PDF certificates are generated with correct data

Certificates are stored and downloadable

Verification page shows certificate details

Feature is disabled by default for internal exams

On this page
[Objective](#objective)
[Current State](#current-state)
[Requirements](#requirements)
[Implementation Steps](#implementation-steps)
[Step 1: Install dependencies](#step-1-install-dependencies)
[Step 2: Database schema](#step-2-database-schema)
[Step 3: Certificate service](#step-3-certificate-service)
[Step 4: Admin settings](#step-4-admin-settings)
[Step 5: Student/staff UI](#step-5-studentstaff-ui)
[Files to Create/Modify](#files-to-createmodify)
[Acceptance Criteria](#acceptance-criteria)
On this page
[01 · Objective](#01-objective)
[02 · Current State](#02-current-state)
[03 · Requirements](#03-requirements)
[04 · Implementation Steps](#04-implementation-steps)
[Step 1: Install dependencies](#step-1-install-dependencies)
[Step 2: Database schema](#step-2-database-schema)
[Step 3: Certificate service](#step-3-certificate-service)
[Step 4: Admin settings](#step-4-admin-settings)
[Step 5: Student/staff UI](#step-5-studentstaff-ui)
[05 · Files to Create/Modify](#05-files-to-createmodify)
[06 · Acceptance Criteria](#06-acceptance-criteria)

  On this page
  [01 · 01 · Objective](#01-01-objective)
    [02 · 02 · Current State](#02-02-current-state)
    [03 · 03 · Requirements](#03-03-requirements)
    [04 · 04 · Implementation Steps](#04-04-implementation-steps)
    [Step 1: Install dependencies](#step-1-install-dependencies)
    [Step 2: Database schema](#step-2-database-schema)
    [Step 3: Certificate service](#step-3-certificate-service)
    [Step 4: Admin settings](#step-4-admin-settings)
    [Step 5: Student/staff UI](#step-5-studentstaff-ui)
    [05 · 05 · Files to Create/Modify](#05-05-files-to-createmodify)
    [06 · 06 · Acceptance Criteria](#06-06-acceptance-criteria)