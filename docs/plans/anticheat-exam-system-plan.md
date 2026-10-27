# anticheat-exam-system-plan



Anti-Cheat Examination System — Architecture &amp;amp; Implementation Plan

Anti-Cheat Examination System — Architecture &amp; Implementation Plan
---…
## 01 · 01 · 01 · Goal

Build a secure online examination system for EASA Part-147 / Part-66 aviation training (aligned with Suntech Aviation-style workflows) that enforces exam integrity via browser-level lockdown, server-authoritative timing, randomized question delivery, access-code gating, pre-exam student detail capture, and automated certificate generation — all deployable as an intranet or public SaaS module inside the existing Aerojet Academy Next.js application.

---

## 02 · 02 · 02 · 1. Regulatory &amp;amp;amp;amp; Threat Landscape (Why This Exists)

### 1.1 Regulatory Drivers

- **EASA ED Decision 2023/019/R** mandates new training methods and teaching technologies for Part-147 MTOs, with explicit attention to examination integrity.

**NPA 2023-10** (EASA) targets fraud reduction in Part-147 examinations, requiring:

Controlled examination environments under full organisational control.

Secure storage and randomised delivery of examination material.

Automated grading with immediate result availability.

**H.C.A.A. (March 2025)** now requires:

Computerised electronic examination (no paper).

Random question generation per candidate.

Automated grading with immediate score availability.

**FAA Part-147** (14 CFR §147.23) requires testing integrity procedures, test security, and cheating-handling workflows.

**EASA SIB 2014-32** documented the HATA fraud case — certificates of recognition were fraudulently obtained and used to release aircraft without requisite knowledge.

### 1.2 Threat Model (from research)

| Threat | Severity | Mitigation in This Design |  |
| Pre-exam question leakage (memorisation / sharing) | Critical | Tight scheduling windows, randomised question banks, unique papers per candidate |  |
| Tab-switch / search-engine lookup | High | Browser fullscreen lock, tab-switch detection, auto-submit on threshold |  |
| Second device (phone under desk) | High | Webcam proctoring (AI + human review), suspicious-gaze detection |  |
| Screen recording / screenshot | High | Clipboard block, PrintScreen block, right-click block, SEB-style lockdown |  |
| Remote desktop / VM-based cheating | High | VM detection (RDTSC timing, thermal zone, SCSI ID), process blacklist kill |  |
| Proxy candidate (someone else sits the exam) | High | Access-code login + identity verification + optional webcam face match |  |
| Browser DevTools / inspect element | Medium | DevTools detection, keyboard shortcut block, SEB enforcement |  |
| Copy-paste of questions to AI tools | Medium | Copy-paste block, honeypot fields, invisible watermarking |  |
| Post-exam answer sharing | Medium | Option shuffle + question shuffle, large question bank (&gt;5x required questions) |  |
| Timer manipulation (client-side clock change) | Medium | Server-authoritative timer via WebSocket/SSE, not client clock |  |
| Session hijacking / credential reuse | Medium | Single-device login, JWT with exam-session binding, IP/device fingerprint |  |
## 03 · 03 · 03 · 2. System Architecture

### 2.1 High-Level Layered Architecture

┌─────────────────────────────────────────────────────────────┐
│                     Presentation Layer                       │
│  Next.js 16 App Router (existing Aerojet codebase)          │
│  - Exam portal pages (staff/instructor/student roles)        │
│  - Secure exam delivery client (React + Tailwind)            │
│  - Webcam + fullscreen + anti-cheat client SDK               │
├─────────────────────────────────────────────────────────────┤
│                     Delivery Gate                            │
│  - Access-code validation (one-time use, time-bound)         │
│  - Pre-exam student detail form                              │
│  - Exam session creation (server-side state machine)         │
│  - Question randomisation (server-side, never client)        │
├─────────────────────────────────────────────────────────────┤
│                     Integrity Layer                          │
│  - Fullscreen enforcement + tab-switch detection             │
│  - Clipboard / print-screen / DevTools block                 │
│  - Webcam snapshot/video capture (server-side storage)       │
│  - VM / process blacklist detection (client + server)        │
│  - Keystroke dynamics + mouse pattern analysis               │
│  - Violation event stream → audit log                        │
├─────────────────────────────────────────────────────────────┤
│                     Proctoring Gate                           │
│  - AI flagging pipeline (gaze, multi-face, off-screen)       │
│  - Human reviewer queue (flagged moments)                    │
│  - Real-time proctor dashboard (staff/instructor view)       │
├─────────────────────────────────────────────────────────────┤
│                     Scoring Gate                              │
│  - Server-side blind grading (correct answers never to client)│
│  - Auto-grade MCQs; route essays to instructor rubric        │
│  - Immediate result calculation + pass/fail logic            │
├─────────────────────────────────────────────────────────────┤
│                     Credential Gate                           │
│  - Certificate of Recognition (CoR) generation               │
│  - PDF with EASA-formatted fields (module, date, score)      │
│  - Digital signature / hash chain for tamper evidence        │
├─────────────────────────────────────────────────────────────┤
│                     Integrity Spine                           │
│  - Append-only audit log (cryptographic hash chain)          │
│  - Every event: login, fullscreen, violation, submit, grade  │
│  - Retention: 7–10 years per aviation regulation             │
├─────────────────────────────────────────────────────────────┤
│                     Data Layer                                │
│  - PostgreSQL (existing Neon via Prisma dual-client)         │
│  - Supabase Storage (exam recordings, snapshots)             │
│  - Question bank (versioned, approval workflow)              │
│  - Exam session, attempt, violation, certificate tables      │
└─────────────────────────────────────────────────────────────┘
### 2.2 Data Flow (Happy Path)

**Administrator** creates an exam session: selects module(s), sets time window, generates access codes, assigns candidates.

**Student** opens exam portal → enters access code → pre-exam detail form captures: full name, email, licence category, module(s), examination date, photo ID.

System validates access code (one-time, time-windowed, candidate-bound) → creates `ExamAttempt` record.

**Delivery Gate** serves first question block. Server has already randomised question order and shuffled options. Correct answers are stored server-side only.

Client enters **forced fullscreen**. Anti-cheat SDK activates: tab-switch listener, clipboard block, keyboard shortcut block, webcam capture every 15s.

Student answers. Each answer auto-saves to server (save-as-you-go). Timer runs server-side via SSE push.

On submit (manual or auto-submit after N violations / timer expiry):

Client sends answer set.

**Scoring Gate** grades server-side via `SECURITY DEFINER` function.

Result stored, audit log updated.

If pass: **Credential Gate** generates signed Certificate of Recognition PDF (EASA Part-66 compliant fields).

All events appended to **Integrity Spine** audit log with hash chain.

---

## 04 · 04 · 04 · 3. Module Breakdown

### 3.1 Exam Configuration (Admin / Instructor)

**Exam Builder**: author MCQs (and essay) with module/subsection taxonomy matching EASA Part-66 Appendix I.

**Question Bank**: versioned, approval workflow, minimum 5x required questions per exam for high randomisation.

**Exam Session**: schedule window, duration, access-code list, candidate allowlist, VM detection toggle, SEB requirement toggle, violation threshold (default: 3 strikes → auto-submit).

**Access Code Management**: 32-char codes (excludes 0/O/1/I), one-time use, expiry, candidate-binding.

### 3.2 Pre-Exam Student Detail Form

Fields required for EASA Certificate of Recognition:

Full legal name (as per passport / national ID)

Date of birth

Nationality / country of residence

Email address

Phone number

EASA licence category applied for (B1.1, B1.2, B2, etc.)

Module(s) to be examined (M1–M17, type modules)

Examination date (auto-filled from session schedule)

Examination location (Part-147 approved centre)

Candidate photo (uploaded via UploadThing → Supabase Storage)

ID document number &amp; type (passport / national ID)

Declaration of truthfulness (electronic signature / checkbox)

Consent to proctoring (webcam, behavioural logging) — GDPR-compliant plain-language consent

Form validation: Zod schema server-side + client-side. Submission creates `ExamRegistration` record linked to `ExamAttempt`.

### 3.3 Exam Delivery Client (React)

- **Fullscreen Gate**: `requestFullscreen()` on mount; `fullscreenchange` listener logs exits; overlay blocks UI when not fullscreen.

**Anti-Cheat SDK** (client-side, `lib/exam/proctoring.ts`):

`visibilitychange` → tab-switch counter

`keydown` → block Ctrl+C, Ctrl+V, Ctrl+P, PrintScreen, F12, Alt+Tab, Cmd+Tab

`paste` / `copy` / `cut` → clipboard block

`contextmenu` → right-click block

`beforeunload` → warn on accidental close

`devtools` detection → flag (periodic `debugger` timing trick + `window.outerWidth` check)

`BroadcastChannel` → multi-tab prevention

Clipboard scrubber (periodic `navigator.clipboard.readText()` if permission granted)

**Question Renderer**: one question per page or scroll; per-page timer persisted in `sessionStorage` (24h cookie).

**Answer Persistence**: auto-save to server every 2s or on selection change.

**Webcam Capture**: `getUserMedia` → capture still every 15s → upload to Supabase Storage. Camera-off detection after 30s gap.

**SEB Integration**: optional `.seb` config download; server verifies `X-SafeExamBrowser-RequestHash` against Browser Exam Key.

### 3.4 Server-Authoritative Timer

Timer started on `ExamAttempt` creation, stored in DB.

SSE endpoint pushes remaining time every 1s.

Client cannot extend timer; if client disconnects, server auto-submits at deadline.

Warning toast at 60s remaining.

### 3.5 Auto-Submit on Key Press (MCQ Mode)

- User requirement: &quot;hitting any key on the keyboard auto submits the session.&quot;

Implementation:

In exam mode, a hidden `&amp;amp;lt;input&amp;amp;gt;` is always focused.

`keydown` listener on document: if exam config `strictMode: true`, any key press (excluding navigation keys if configured) triggers `handleSubmit()`.

Debounce 100ms to prevent double-submit from key-hold.

Violation logged: `violationType: 'KEY_PRESS_SUBMIT'`.

Client shows confirmation toast: &quot;Key press detected. Exam auto-submitted.&quot;

### 3.6 Server-Side Blind Grading

- Correct answers stored in `answer_keys` table (RLS: admin-only read).

Grading executed in PostgreSQL `SECURITY DEFINER` function:

```sql
CREATE OR REPLACE FUNCTION submit_attempt(p_attempt_id UUID)
RETURNS TABLE(score INT, passed BOOLEAN) AS $$
BEGIN
  -- validate attempt ownership, compute score, update attempt, log audit
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

```

MCQ: 1 point per correct answer; pass mark per EASA (typically 72%–75% per module).

Essay: routed to instructor rubric grading UI.

### 3.7 Certificate of Recognition (CoR) Generation

- PDF generated via `pdf-lib` or `react-pdf` on server.

Fields:

Candidate name, licence category, module(s)

Examination date &amp; location

Score &amp; pass/fail status

Part-147 MTO name, approval number (e.g., SI.147.005)

Unique certificate ID (hash of attempt + timestamp)

Digital signature placeholder (future: PKI)

Stored in Supabase Storage; download link in student portal.

Hash of PDF appended to audit log.

### 3.8 Audit &amp; Compliance Spine

`audit_logs` table: `id, actor_id, target_id, action, description, changes JSONB, ip_address, user_agent, created_at`.

Cryptographic hash chain: each entry stores `previous_hash`; `SELECT ... ORDER BY created_at` allows integrity verification.

Immutable: no UPDATE/DELETE allowed; only INSERT.

EASA-required retention: 7 years minimum.

---

## 05 · 05 · 05 · 4. Integration with Existing Aerojet Academy

### 4.1 Routes (Next.js App Router)

app/
(staff)/
exams/
page.tsx                    # Admin dashboard: exam list, create button
create/
page.tsx                  # Exam builder
[id]/
page.tsx                  # Exam config / candidate management
candidates/
page.tsx                # Candidate list, access-code generation
(student)/
exams/
page.tsx                    # Available exams list
[code]/
page.tsx                  # Access-code entry + pre-exam form
attempt/
[id]/
page.tsx                # Secure exam delivery
submit/
page.tsx              # Result + certificate download
api/
exams/
route.ts                    # CRUD for exam sessions
[id]/access-codes/
route.ts                  # Generate / validate access codes
[id]/attempts/
route.ts                  # Create attempt, submit, grade
exams/proctoring/
events/
route.ts                  # Receive client-side violation events
webcam/
route.ts                  # Upload webcam snapshots
exams/certificate/
[attemptId]/
route.ts                  # Generate and return signed PDF
exams/audit/
route.ts                    # Query audit log for exam session
### 4.2 Database Schema (Prisma)

```prisma
model Exam {
  id            String    @id @default(cuid())
  title         String
  moduleCode    String    // e.g. &amp;amp;quot;M1&amp;amp;quot;, &amp;amp;quot;M7&amp;amp;quot;
  licenceCategory String  // e.g. &amp;amp;quot;B1.1&amp;amp;quot;, &amp;amp;quot;B2&amp;amp;quot;
  durationMinutes Int
  passMark      Int       // percentage, e.g. 72
  config        Json      // fullscreen, sebRequired, violationThreshold, etc.
  status        String    // draft | active | archived
  createdById   String
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  questions     ExamQuestion[]
  sessions      ExamSession[]
}

model ExamSession {
  id              String    @id @default(cuid())
  examId          String
  exam            Exam      @relation(fields: [examId], references: [id])
  startTime       DateTime
  endTime         DateTime
  location        String?   // Part-147 approved centre
  accessCodes     ExamAccessCode[]
  registrations   ExamRegistration[]
  attempts        ExamAttempt[]
  createdAt       DateTime  @default(now())
}

model ExamAccessCode {
  id          String    @id @default(cuid())
  sessionId   String
  session     ExamSession @relation(fields: [sessionId], references: [id])
  code        String    @unique
  candidateId String?   // bound to specific candidate
  used        Boolean   @default(false)
  usedAt      DateTime?
  expiresAt   DateTime
  createdAt   DateTime  @default(now())
}

model ExamRegistration {
  id              String    @id @default(cuid())
  sessionId       String
  session         ExamSession @relation(fields: [sessionId], references: [id])
  userId          String
  fullName        String
  email           String
  dob             DateTime?
  nationality     String?
  licenceCategory String
  moduleCode      String
  examDate        DateTime
  examLocation    String
  idDocumentType  String?
  idDocumentNumber String?
  photoUrl        String?
  consentGiven    Boolean   @default(false)
  signatureData   String?   // base64 of drawn signature or checkbox IP
  submittedAt     DateTime  @default(now())
  attempt         ExamAttempt?
}

model ExamAttempt {
  id              String    @id @default(cuid())
  registrationId  String    @unique
  registration    ExamRegistration @relation(fields: [registrationId], references: [id])
  examId          String
  exam            Exam      @relation(fields: [examId], references: [id])
  startedAt       DateTime  @default(now())
  submittedAt     DateTime?
  score           Int?
  passed          Boolean?
  autoSubmitted   Boolean   @default(false)
  violationCount  Int       @default(0)
  certificateUrl  String?
  answers         ExamAnswer[]
  violations      ExamViolation[]
}

model ExamAnswer {
  id            String   @id @default(cuid())
  attemptId     String
  attempt       ExamAttempt @relation(fields: [attemptId], references: [id])
  questionId    String
  selectedOption String?  // MCQ: &amp;amp;quot;A&amp;amp;quot; | &amp;amp;quot;B&amp;amp;quot; | &amp;amp;quot;C&amp;amp;quot; | &amp;amp;quot;D&amp;amp;quot;
  textAnswer    String?  // Essay
  isCorrect     Boolean?  // populated at grading time
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  @@unique([attemptId, questionId])
}

model ExamViolation {
  id          String   @id @default(cuid())
  attemptId   String
  attempt     ExamAttempt @relation(fields: [attemptId], references: [id])
  type        String   // FULLSCREEN_EXIT | TAB_SWITCH | KEY_PRESS_SUBMIT | CLIPBOARD | DEVTOOLS | VM_DETECTED | CAMERA_OFF
  severity    String   // warning | critical
  detail      String?
  timestamp   DateTime @default(now())
}

model ExamQuestion {
  id            String   @id @default(cuid())
  examId        String
  exam          Exam     @relation(fields: [examId], references: [id])
  questionText  String
  questionType  String   // mcq | essay | msq
  options       Json?    // [&amp;amp;quot;A) ...&amp;amp;quot;, &amp;amp;quot;B) ...&amp;amp;quot;, ...]
  correctAnswer String   // never sent to client
  explanation   String?
  moduleSubsection String?
  knowledgeLevel Int?    // 1 | 2 | 3 per EASA
  sortOrder     Int?
  createdAt     DateTime @default(now())
}

```

### 4.3 Reuse of Existing Aerojet Infrastructure

**Prisma dual-client**: use `prismaUnfiltered` in exam admin routes; RLS client for student self-service.

**UploadThing**: candidate photo upload in pre-exam form.

**Supabase Storage**: webcam snapshots, certificate PDFs.

**Email (Resend)**: send access codes, result notifications, certificate download links.

**Auth helpers**: `requireStaff`, `requireInstructor`, `requireStudent` from `lib/auth/helpers.ts`.

**Audit logger**: extend `lib/audit/logger.ts` with `ExamAction` enum.

**Cached queries**: cache active exams, upcoming sessions.

**Loading skeletons**: `TableSkeleton`, `DashboardSkeleton` for exam lists.

---

## 06 · 06 · 06 · 5. Security Controls by Layer (Defense in Depth)

### 5.1 Client-Side Controls

| Control | Implementation | Bypass Risk |  |
| Fullscreen lock | Fullscreen API + `fullscreenchange` listener + overlay | Medium (user can Esc out; overlay warns) |  |
| Tab-switch detection | `visibilitychange` + `blur` events | Low (cannot spoof from within browser) |  |
| Clipboard block | `copy`/`cut`/`paste` event `preventDefault()` | Medium (clipboard API, DevTools) |  |
| DevTools detection | `debugger` timing + `window.outerWidth - innerWidth` | Low-Medium |  |
| PrintScreen block | `keydown` on PrintScreen key | Low (OS-level screenshots bypass) |  |
| Keyboard shortcut block | `keydown` for Ctrl+C/V/P, Alt+Tab, F12 | Medium (accessibility tools) |  |
| Multi-tab prevention | `BroadcastChannel` + `localStorage` heartbeat | Low |  |
| Webcam capture | `getUserMedia` → snapshot every 15s | Medium (user can cover camera) |  |
| SEB enforcement | `.seb` config + `X-SafeExamBrowser-RequestHash` | Low (requires SEB install) |  |
### 5.2 Server-Side Controls

| Control | Implementation | Bypass Risk |  |
| Server-authoritative timer | SSE push + DB `submittedAt` vs `startedAt` diff | Very Low |  |
| Blind grading | `SECURITY DEFINER` function; correct answers never to client | Very Low |  |
| Access-code validation | One-time use, time-windowed, candidate-bound in DB | Very Low |  |
| Single-device login | `deviceFingerprint` stored on attempt creation | Low |  |
| VM detection (server-side) | Client sends `navigator.hardwareConcurrency`, `WebGL` renderer, `screen` dimensions; anomaly scoring | Medium |  |
| Audit log hash chain | Append-only with `previous_hash` | Very Low |  |
| RLS on exam data | Prisma RLS for student self-service; `prismaUnfiltered` for admin | Very Low |  |
### 5.3 Physical / Process Controls

Exam sessions scheduled in tight windows (e.g., 2 hours) to limit question-sharing.

Proctor / invigilator required for on-site sessions (physical separation per 147.A.100(b)2).

Post-exam statistical analysis: identical wrong-answer patterns, completion-time outliers, IP clustering.

---

## 07 · 07 · 07 · 6. UI/UX Flow

### 6.1 Student Journey

**Landing**: `/exams` → list of available exam sessions.

**Access Code Entry**: `/exams/[code]` → validate code → redirect to pre-exam form.

**Pre-Exam Form**: capture personal details, photo, consent. One-time per session.

**Exam Gate**: dark overlay listing active controls. &quot;Enter Fullscreen to Begin.&quot;

**Exam Interface**: question by question, timer at top, webcam thumbnail (bottom-right), violation counter (bottom-left). Navigation panel on right.

**Auto-Submit**: on threshold breach → red overlay → exam locked → redirect to results.

**Results**: score, pass/fail, violation summary, certificate download (if passed).

### 6.2 Admin / Instructor Journey

**Dashboard**: `/staff/exams` → active sessions, pass rates, flagged attempts.

**Exam Builder**: wizard for module selection, question import (bulk CSV), randomised paper config.

**Candidate Management**: generate access codes, bulk upload candidate list, seat assignment.

**Proctor Review**: flagged moments (webcam snapshots + timeline), accept/dismiss workflow.

**Certificate Management**: view issued CoRs, reprint, verify authenticity (hash lookup).

---

## 08 · 08 · 08 · 7. Technology Choices &amp;amp;amp;amp; Rationale

| Component | Choice | Rationale |  |
| Framework | Next.js 16 (existing) | Zero new infra; SSR for SEO; API routes for backend logic |  |
| Database | PostgreSQL (Neon) + Prisma | Existing dual-client pattern; RLS; `SECURITY DEFINER` functions |  |
| Storage | Supabase Storage | Existing; webcam snapshots, certificates |  |
| Auth | NextAuth.js (existing) | JWT sessions; role guards already wired |  |
| Client State | Zustand | Lightweight; already used in mock-test reference |  |
| PDF Generation | `pdf-lib` (server) | No client-side deps; signed PDFs |  |
| Anti-Cheat SDK | Custom (`lib/exam/proctoring.ts`) | Full control; SEB-compatible headers; no vendor lock-in |  |
| Proctoring AI | Future: TensorFlow.js (client-side) or server-side worker pool | BlockProctor / VigilantEx reference architecture |  |
| WebSocket / SSE | Native `EventSource` | Low overhead; server-authoritative timer |  |
| Audit Log | Custom table + hash chain | No third-party dependency; EASA retention compliant |  |
## 09 · 09 · 09 · 8. Implementation Phases

### Phase 1: Core Exam Delivery (Weeks 1–4)

Database schema migration (Exam, ExamSession, ExamQuestion, ExamAttempt, ExamAnswer, ExamViolation, ExamAccessCode, ExamRegistration).

Admin exam builder (CRUD exams, import questions, configure sessions).

Access-code generation and validation API.

Pre-exam student detail form with UploadThing photo capture.

Secure exam delivery client: fullscreen, question renderer, answer auto-save.

Server-authoritative timer + auto-submit on expiry.

### Phase 2: Anti-Cheat &amp; Integrity (Weeks 5–8)

Anti-Cheat SDK: tab-switch, clipboard, DevTools, PrintScreen, keyboard block.

Violation event logging API + audit log integration.

Auto-submit on configurable threshold (default 3 strikes).

Webcam snapshot capture every 15s → Supabase Storage.

VM / process blacklist detection (client-side heuristics).

Proctor dashboard: live violation feed, snapshot gallery per attempt.

### Phase 3: Grading &amp; Certificates (Weeks 9–12)

Server-side blind grading (`SECURITY DEFINER` function).

Essay question routing to instructor rubric UI.

Certificate of Recognition PDF generation.

Email delivery of certificate + result notification.

Post-exam analytics: identical-answer detection, time-outlier analysis.

### Phase 4: Hardening &amp; Compliance (Weeks 13–16)

SEB integration (`.seb` config download + BEK verification).

AI proctoring pipeline (optional add-on): gaze detection, multi-face detection.

Hash-chain audit log integrity verifier.

GDPR consent flows + data-retention sweeps.

EASA compliance report generation (session logs, question bank audit trail).

Load testing (500 concurrent candidates).

---

## 10 · 10 · 10 · 9. Risks &amp;amp;amp;amp; Mitigations

| Risk | Likelihood | Impact | Mitigation |  |
| Client-side anti-cheat bypassed via VM | Medium | High | Server-side VM heuristics; optional SEB; proctor review |  |
| Webcam bypass (cover lens) | Medium | Medium | Camera-off detection → warning → auto-submit after 30s |  |
| Timer manipulation | Low | High | Server-authoritative timer; SSE push; no client clock dependency |  |
| Question bank leakage | Medium | Critical | Tight scheduling windows; large bank (&gt;5x); versioned questions; approval workflow |  |
| Access-code sharing | Low | Medium | One-time use + candidate binding + IP fingerprint |  |
| Certificate forgery | Low | Critical | Cryptographic hash chain; unique CoR ID; verification API |  |
| GDPR / privacy complaint | Medium | High | Explicit consent at form; minimal data retention; right-to-erasure workflow for non-aviation data |  |
| Browser compatibility (Fullscreen API) | Low | Low | Graceful fallback: exam blocked until fullscreen entered; mobile detection → redirect |  |
## 11 · 11 · 11 · 10. Verification &amp;amp;amp;amp; Testing Plan

### 10.1 Unit Tests

Access-code validation logic (one-time, expiry, candidate binding).

Grading function (MCQ + essay).

Certificate PDF generation field mapping.

Hash-chain audit log append + verify.

Violation threshold logic (auto-submit at N strikes).

### 10.2 Integration Tests

Full exam flow: create session → generate codes → student registers → attempt → submit → grade → certificate.

Simultaneous attempts with randomised questions (no two candidates see identical paper).

Server timer auto-submit when client disconnects.

SEB header verification (valid vs invalid BEK).

### 10.3 Security Tests

Attempt to bypass fullscreen (Esc, F11, DevTools) → violation logged.

Attempt to copy-paste question text → blocked + logged.

Attempt to open DevTools → detected + flagged.

Attempt to submit with manipulated answer payload → server-side validation rejects.

Attempt to reuse access code → rejected.

Attempt to take exam from two tabs → BroadcastChannel detection blocks second.

### 10.4 EASA Compliance Validation

Question bank metadata: module, subsection, knowledge level (1/2/3), reference page.

Exam session log: candidate list, invigilator name, start/end times, location.

Certificate fields: Part-147 approval number, module, date, score.

Audit trail: 7-year retention plan documented.

---

## 12 · 12 · 12 · 11. Open Questions &amp;amp;amp;amp; Out-of-Scope Items

### In Scope (this plan)

MCQ + essay exam delivery.

Anti-cheat: fullscreen, tab-switch, clipboard, keyboard block, webcam snapshots.

Access-code gating + pre-exam student form.

Server-authoritative timer + auto-submit.

Certificate of Recognition generation.

Audit log with hash chain.

Integration into existing Aerojet Academy Next.js app.

### Out of Scope (future phases)

Live AI proctoring with gaze tracking (requires GPU workers, third-party ML pipeline).

Biometric continuous authentication (face recognition) — requires consent infrastructure + model hosting.

Blockchain-based credential verification (BlockProctor-style) — deferred to Phase 4+.

Mobile exam delivery — desktop-only by design per aviation regulation.

Multi-tenancy / white-label for external MTOs — single-tenant initially.

### Open Questions for User

**Strict key-press auto-submit**: Is the requirement &quot;any key press anywhere&quot; or &quot;any key press outside of answer options&quot;? (Current plan: any key press triggers submit — need confirmation.)

**Webcam requirement**: Is webcam capture mandatory for all exams, or only high-stakes modules?

**Certificate format**: Do you need a specific EASA template, or is a generic signed PDF sufficient?

**SEB deployment**: Will candidates install SEB themselves, or will the school provide managed laptops?

---

## 13 · 13 · 13 · 12. References

EasyEvaluate Architecture Guide (2026)

Safe Exam Browser Documentation

EASA ED Decision 2023/019/R (Part-66/147 review)

EASA NPA 2023-10 (fraud prevention)

EASA SIB 2014-32 (HATA fraud case)

UK CAA Electronic Examination Systems (CAAi / Aspeq)

QBgenerator Part-66 exam management system

360 Aviation Life — secure online exams in aviation

ResearchGate: ProctorSense, VigilantEx, BlockProctor, ExamShield-AI

GitHub: take-a-test, mock-test-fullSecurity, ExamSentinel

Forasoft — Proctoring &amp; Assessment Reference Design (2026)

On this page
[Goal](#goal)
[1. Regulatory &amp; Threat Landscape (Why This Exists)](#1-regulatory-threat-landscape-why-this-exists)
[1.1 Regulatory Drivers](#11-regulatory-drivers)
[1.2 Threat Model (from research)](#12-threat-model-from-research)
[2. System Architecture](#2-system-architecture)
[2.1 High-Level Layered Architecture](#21-high-level-layered-architecture)
[2.2 Data Flow (Happy Path)](#22-data-flow-happy-path)
[3. Module Breakdown](#3-module-breakdown)
[3.1 Exam Configuration (Admin / Instructor)](#31-exam-configuration-admin-instructor)
[3.2 Pre-Exam Student Detail Form](#32-pre-exam-student-detail-form)
[3.3 Exam Delivery Client (React)](#33-exam-delivery-client-react)
[3.4 Server-Authoritative Timer](#34-server-authoritative-timer)
[3.5 Auto-Submit on Key Press (MCQ Mode)](#35-auto-submit-on-key-press-mcq-mode)
[3.6 Server-Side Blind Grading](#36-server-side-blind-grading)
[3.7 Certificate of Recognition (CoR) Generation](#37-certificate-of-recognition-cor-generation)
[3.8 Audit &amp; Compliance Spine](#38-audit-compliance-spine)
[4. Integration with Existing Aerojet Academy](#4-integration-with-existing-aerojet-academy)
[4.1 Routes (Next.js App Router)](#41-routes-nextjs-app-router)
[4.2 Database Schema (Prisma)](#42-database-schema-prisma)
[4.3 Reuse of Existing Aerojet Infrastructure](#43-reuse-of-existing-aerojet-infrastructure)
[5. Security Controls by Layer (Defense in Depth)](#5-security-controls-by-layer-defense-in-depth)
[5.1 Client-Side Controls](#51-client-side-controls)
[5.2 Server-Side Controls](#52-server-side-controls)
[5.3 Physical / Process Controls](#53-physical-process-controls)
[6. UI/UX Flow](#6-uiux-flow)
[6.1 Student Journey](#61-student-journey)
[6.2 Admin / Instructor Journey](#62-admin-instructor-journey)
[7. Technology Choices &amp; Rationale](#7-technology-choices-rationale)
[8. Implementation Phases](#8-implementation-phases)
[Phase 1: Core Exam Delivery (Weeks 1–4)](#phase-1-core-exam-delivery-weeks-14)
[Phase 2: Anti-Cheat &amp; Integrity (Weeks 5–8)](#phase-2-anti-cheat-integrity-weeks-58)
[Phase 3: Grading &amp; Certificates (Weeks 9–12)](#phase-3-grading-certificates-weeks-912)
[Phase 4: Hardening &amp; Compliance (Weeks 13–16)](#phase-4-hardening-compliance-weeks-1316)
[9. Risks &amp; Mitigations](#9-risks-mitigations)
[10. Verification &amp; Testing Plan](#10-verification-testing-plan)
[10.1 Unit Tests](#101-unit-tests)
[10.2 Integration Tests](#102-integration-tests)
[10.3 Security Tests](#103-security-tests)
[10.4 EASA Compliance Validation](#104-easa-compliance-validation)
[11. Open Questions &amp; Out-of-Scope Items](#11-open-questions-out-of-scope-items)
[In Scope (this plan)](#in-scope-this-plan)
[Out of Scope (future phases)](#out-of-scope-future-phases)
[Open Questions for User](#open-questions-for-user)
[12. References](#12-references)
On this page
[01 · Goal](#01-goal)
[02 · 1. Regulatory &amp;amp;amp; Threat Landscape (Why This Exists)](#02-1-regulatory-ampamp-threat-landscape-why-this-exists)
[1.1 Regulatory Drivers](#11-regulatory-drivers)
[1.2 Threat Model (from research)](#12-threat-model-from-research)
[03 · 2. System Architecture](#03-2-system-architecture)
[2.1 High-Level Layered Architecture](#21-high-level-layered-architecture)
[2.2 Data Flow (Happy Path)](#22-data-flow-happy-path)
[04 · 3. Module Breakdown](#04-3-module-breakdown)
[3.1 Exam Configuration (Admin / Instructor)](#31-exam-configuration-admin-instructor)
[3.2 Pre-Exam Student Detail Form](#32-pre-exam-student-detail-form)
[3.3 Exam Delivery Client (React)](#33-exam-delivery-client-react)
[3.4 Server-Authoritative Timer](#34-server-authoritative-timer)
[3.5 Auto-Submit on Key Press (MCQ Mode)](#35-auto-submit-on-key-press-mcq-mode)
[3.6 Server-Side Blind Grading](#36-server-side-blind-grading)
[3.7 Certificate of Recognition (CoR) Generation](#37-certificate-of-recognition-cor-generation)
[3.8 Audit &amp;amp; Compliance Spine](#38-audit-amp-compliance-spine)
[05 · 4. Integration with Existing Aerojet Academy](#05-4-integration-with-existing-aerojet-academy)
[4.1 Routes (Next.js App Router)](#41-routes-nextjs-app-router)
[4.2 Database Schema (Prisma)](#42-database-schema-prisma)
[4.3 Reuse of Existing Aerojet Infrastructure](#43-reuse-of-existing-aerojet-infrastructure)
[06 · 5. Security Controls by Layer (Defense in Depth)](#06-5-security-controls-by-layer-defense-in-depth)
[5.1 Client-Side Controls](#51-client-side-controls)
[5.2 Server-Side Controls](#52-server-side-controls)
[5.3 Physical / Process Controls](#53-physical-process-controls)
[07 · 6. UI/UX Flow](#07-6-uiux-flow)
[6.1 Student Journey](#61-student-journey)
[6.2 Admin / Instructor Journey](#62-admin-instructor-journey)
[08 · 7. Technology Choices &amp;amp;amp; Rationale](#08-7-technology-choices-ampamp-rationale)
[09 · 8. Implementation Phases](#09-8-implementation-phases)
[Phase 1: Core Exam Delivery (Weeks 1–4)](#phase-1-core-exam-delivery-weeks-14)
[Phase 2: Anti-Cheat &amp;amp; Integrity (Weeks 5–8)](#phase-2-anti-cheat-amp-integrity-weeks-58)
[Phase 3: Grading &amp;amp; Certificates (Weeks 9–12)](#phase-3-grading-amp-certificates-weeks-912)
[Phase 4: Hardening &amp;amp; Compliance (Weeks 13–16)](#phase-4-hardening-amp-compliance-weeks-1316)
[10 · 9. Risks &amp;amp;amp; Mitigations](#10-9-risks-ampamp-mitigations)
[11 · 10. Verification &amp;amp;amp; Testing Plan](#11-10-verification-ampamp-testing-plan)
[10.1 Unit Tests](#101-unit-tests)
[10.2 Integration Tests](#102-integration-tests)
[10.3 Security Tests](#103-security-tests)
[10.4 EASA Compliance Validation](#104-easa-compliance-validation)
[12 · 11. Open Questions &amp;amp;amp; Out-of-Scope Items](#12-11-open-questions-ampamp-out-of-scope-items)
[In Scope (this plan)](#in-scope-this-plan)
[Out of Scope (future phases)](#out-of-scope-future-phases)
[Open Questions for User](#open-questions-for-user)
[13 · 12. References](#13-12-references)

  On this page
  [01 · 01 · Goal](#01-01-goal)
    [02 · 02 · 1. Regulatory &amp;amp;amp;amp; Threat Landscape (Why This Exists)](#02-02-1-regulatory-ampampamp-threat-landscape-why-this-exists)
    [1.1 Regulatory Drivers](#11-regulatory-drivers)
    [1.2 Threat Model (from research)](#12-threat-model-from-research)
    [03 · 03 · 2. System Architecture](#03-03-2-system-architecture)
    [2.1 High-Level Layered Architecture](#21-high-level-layered-architecture)
    [2.2 Data Flow (Happy Path)](#22-data-flow-happy-path)
    [04 · 04 · 3. Module Breakdown](#04-04-3-module-breakdown)
    [3.1 Exam Configuration (Admin / Instructor)](#31-exam-configuration-admin-instructor)
    [3.2 Pre-Exam Student Detail Form](#32-pre-exam-student-detail-form)
    [3.3 Exam Delivery Client (React)](#33-exam-delivery-client-react)
    [3.4 Server-Authoritative Timer](#34-server-authoritative-timer)
    [3.5 Auto-Submit on Key Press (MCQ Mode)](#35-auto-submit-on-key-press-mcq-mode)
    [3.6 Server-Side Blind Grading](#36-server-side-blind-grading)
    [3.7 Certificate of Recognition (CoR) Generation](#37-certificate-of-recognition-cor-generation)
    [3.8 Audit &amp;amp; Compliance Spine](#38-audit-amp-compliance-spine)
    [05 · 05 · 4. Integration with Existing Aerojet Academy](#05-05-4-integration-with-existing-aerojet-academy)
    [4.1 Routes (Next.js App Router)](#41-routes-nextjs-app-router)
    [4.2 Database Schema (Prisma)](#42-database-schema-prisma)
    [4.3 Reuse of Existing Aerojet Infrastructure](#43-reuse-of-existing-aerojet-infrastructure)
    [06 · 06 · 5. Security Controls by Layer (Defense in Depth)](#06-06-5-security-controls-by-layer-defense-in-depth)
    [5.1 Client-Side Controls](#51-client-side-controls)
    [5.2 Server-Side Controls](#52-server-side-controls)
    [5.3 Physical / Process Controls](#53-physical-process-controls)
    [07 · 07 · 6. UI/UX Flow](#07-07-6-uiux-flow)
    [6.1 Student Journey](#61-student-journey)
    [6.2 Admin / Instructor Journey](#62-admin-instructor-journey)
    [08 · 08 · 7. Technology Choices &amp;amp;amp;amp; Rationale](#08-08-7-technology-choices-ampampamp-rationale)
    [09 · 09 · 8. Implementation Phases](#09-09-8-implementation-phases)
    [Phase 1: Core Exam Delivery (Weeks 1–4)](#phase-1-core-exam-delivery-weeks-14)
    [Phase 2: Anti-Cheat &amp;amp; Integrity (Weeks 5–8)](#phase-2-anti-cheat-amp-integrity-weeks-58)
    [Phase 3: Grading &amp;amp; Certificates (Weeks 9–12)](#phase-3-grading-amp-certificates-weeks-912)
    [Phase 4: Hardening &amp;amp; Compliance (Weeks 13–16)](#phase-4-hardening-amp-compliance-weeks-1316)
    [10 · 10 · 9. Risks &amp;amp;amp;amp; Mitigations](#10-10-9-risks-ampampamp-mitigations)
    [11 · 11 · 10. Verification &amp;amp;amp;amp; Testing Plan](#11-11-10-verification-ampampamp-testing-plan)
    [10.1 Unit Tests](#101-unit-tests)
    [10.2 Integration Tests](#102-integration-tests)
    [10.3 Security Tests](#103-security-tests)
    [10.4 EASA Compliance Validation](#104-easa-compliance-validation)
    [12 · 12 · 11. Open Questions &amp;amp;amp;amp; Out-of-Scope Items](#12-12-11-open-questions-ampampamp-out-of-scope-items)
    [In Scope (this plan)](#in-scope-this-plan)
    [Out of Scope (future phases)](#out-of-scope-future-phases)
    [Open Questions for User](#open-questions-for-user)
    [13 · 13 · 12. References](#13-13-12-references)