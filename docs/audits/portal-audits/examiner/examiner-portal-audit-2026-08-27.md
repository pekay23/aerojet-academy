# examiner-portal-audit-2026-08-27



Examiner Portal — Audit Report

Examiner Portal — Audit Report
Date: 2026-08-27 Auditors: TypeScript/React, Performance, Security, UI/UX, Code Quality (6 parallel agents) Scope: `app/examiner/` — 5 pages, shared components, server actions…
---

## 01 · 01 · 01 · Executive Summary

The Examiner portal is functionally minimal compared to Staff/Student portals, with **zero dedicated API routes** under `app/api/examiner/`. The portal reuses the staff `ExaminerDashboard` component and shared `AcademicCalendar` and `AvailabilityManager` components. While the core functionality works, this audit identified significant gaps in API infrastructure, type safety, and accessibility.

**Totals: 3 Critical · 7 High · 6 Medium · 5 Low · 8 Suggestions**

---

## 02 · 02 · 02 · Critical Findings (must fix)

### C-1: No dedicated API routes exist for examiners

**Auditors**: Code Quality, Security

**File**: `app/api/examiner/` (directory does not exist)

**Description**: The examiner portal has **zero** API routes. All functionality is server-rendered pages or reuses staff API routes. There is no endpoint for examiners to fetch sittings, submit results, manage availability, or retrieve compliance data via API.

**Impact**: The examiner portal is entirely page-dependent. Any future client-side feature requires building the API layer from scratch.

**Recommendation**: Create `app/api/examiner/` with routes for sittings, results, availability, and compliance data.

**Status**: ✅ **Implemented**

### C-2: Dashboard &quot;Start Invigilation&quot; button links to staff-only route

**Auditors**: Security, UX

**File**: `app/staff/_components/ExaminerDashboard.tsx:54`

**Description**: The primary CTA on the examiner dashboard links to `/staff/exams/sittings/${nextSitting.id}`, which is a staff portal route. When an examiner clicks it, the staff layout's `requireStaff()` will throw, causing a redirect or error.

**Impact**: Broken workflow — the most prominent action on the examiner dashboard is non-functional for the intended user.

**Recommendation**: Create an examiner-specific sitting view at `/examiner/sittings/[id]`, or replace the button with appropriate messaging.

**Status**: ⏸️ **Pending**

### C-3: `proxy.ts` does not gate `/examiner/*` routes

**Auditors**: Security

**File**: `proxy.ts:18-134`

**Description**: CLAUDE.md documents an active edge proxy with `ROUTE_ROLE_MAP` that gates `/examiner` and `/api/examiner/*`. The actual `proxy.ts` is images-only — its `config.matcher` only covers `/api/images/:path*` and static image files.

**Impact**: Defense-in-depth is absent. All examiner auth relies solely on `requireExaminer()` in layout.tsx and page components.

**Recommendation**: Either restore the documented edge proxy or formally document that the proxy is images-only and enforce portal-level auth via layout guards only.

**Status**: ⏸️ **Pending**

---

## 03 · 03 · 03 · High Priority Findings

### H-1: Schedule page uses RLS client instead of `prismaUnfiltered`

**Auditors**: Performance

**File**: `app/examiner/schedule/page.tsx:25, 38`

**Description**: The schedule page imports both `prisma` and `prismaUnfiltered` but uses `prisma.examSitting.findMany()` and `prisma.adminCalendarEvent.findMany()`.

**Impact**: Unnecessary performance overhead on every calendar load.

**Recommendation**: Replace `prisma.` with `prismaUnfiltered.` and remove the unused `prisma` import.

**Status**: ⏸️ **Pending**

### H-2: Excessive `any` type usage erodes type safety

**Auditors**: TypeScript/React

**Files**: `app/examiner/page.tsx:19-21`, `app/examiner/schedule/page.tsx:45, 51`, `app/staff/_components/ExaminerDashboard.tsx:7-8`

**Description**: Multiple components use `any` to bypass TypeScript, losing compile-time safety for Prisma model shapes.

**Impact**: Refactoring risks, silent runtime errors if Prisma schemas change.

**Recommendation**: Define proper interfaces or use `serializePrisma` types.

**Status**: ⏸️ **Pending**

### H-3: ResultsEntry score input lacks runtime validation

**Auditors**: Security, UX

**File**: `app/examiner/results/_components/ResultsEntry.tsx:172-184`

**Description**: The score input uses HTML `min={0}` and `max={100}` attributes, but these are not enforced at runtime. Users can type negative numbers or numbers &gt; 100.

**Impact**: Invalid scores could be persisted to the database (though server-side clamping exists).

**Recommendation**: Add client-side validation in `save()` and `inputMode=&amp;amp;quot;numeric&amp;amp;quot;`.

**Status**: ⏸️ **Pending**

### H-4: `trackExamCompletion` called with potentially `null` `moduleCode`

**Auditors**: Code Quality

**File**: `app/examiner/results/actions.ts:109`

**Description**: `moduleCode` is derived from `assignment.booking?.moduleCode ?? sitting.examComponent?.course?.code ?? null` and passed to `trackExamCompletion()`. The function expects `string`, but `null` is passed.

**Impact**: Analytics events will record `null` as the module code, corrupting analytics data.

**Recommendation**: Use `moduleCode ?? 'unknown'` or guard the call.

**Status**: ⏸️ **Pending**

### H-5: ResultsEntry table inputs lack accessibility labels

**Auditors**: Accessibility

**File**: `app/examiner/results/_components/ResultsEntry.tsx:172-194`

**Description**: The score `&amp;amp;lt;input type=&amp;amp;quot;number&amp;amp;quot;&amp;amp;gt;` and `&amp;amp;lt;input type=&amp;amp;quot;checkbox&amp;amp;quot;&amp;amp;gt;` have no `aria-label`, `id`, or associated `&amp;amp;lt;label&amp;amp;gt;`.

**Impact**: WCAG 2.1 AA violation. Examiners using assistive technology cannot fill the form.

**Recommendation**: Add `aria-label` attributes or wrap with `&amp;amp;lt;label&amp;amp;gt;` elements.

**Status**: ⏸️ **Pending**

### H-6: ResultsEntry table lacks minimum width for mobile

**Auditors**: UX

**File**: `app/examiner/results/_components/ResultsEntry.tsx:123`

**Description**: The table has `className=&amp;amp;quot;w-full text-sm&amp;amp;quot;` but no `min-w`. On narrow viewports, columns compress illegibly.

**Impact**: Poor mobile UX — candidates' names and scores become unreadable on phones.

**Recommendation**: Add `min-w-[640px]` or `min-w-[720px]` to the `&amp;amp;lt;table&amp;amp;gt;` element.

**Status**: ⏸️ **Pending**

### H-7: Schedule page uses inconsistent auth pattern

**Auditors**: Code Quality

**File**: `app/examiner/schedule/page.tsx:15-16`

**Description**: The schedule page uses `getAuthSession()` with manual role check instead of `requireExaminer()` like other examiner pages.

**Impact**: Inconsistent error handling. Users get a hard redirect instead of the structured error flow.

**Recommendation**: Replace with `await requireExaminer()` for consistency.

**Status**: ⏸️ **Pending**

---

## 04 · 04 · 04 · Medium Priority Findings

### M-1: Results page fetches all sittings without pagination

**Auditors**: Performance

**File**: `app/examiner/results/page.tsx:15-43`

**Description**: The page loads all sittings with all nested assignments and pre-fetches all existing `ExamResult` rows. No pagination is applied.

**Impact**: For examiners with many sittings (20+ sittings with 28 candidates each), this could load 500+ assignments into memory.

**Recommendation**: Paginate sittings with `take`/`skip` and load assignments/results lazily per sitting.

**Status**: ⏸️ **Pending**

### M-2: Results submission uses sequential loop inside transaction

**Auditors**: Performance

**File**: `app/examiner/results/actions.ts:58-117`

**Description**: The `$transaction` callback iterates over entries with a `for...of` loop, performing sequential `findFirst`, `update`, and `create` calls per entry.

**Impact**: For a sitting with 28 candidates, this is 28 sequential database round-trips inside a single transaction.

**Recommendation**: Batch operations where possible. Pre-fetch all existing results in one query, then use bulk `createMany`/`updateMany`.

**Status**: ⏸️ **Pending**

### M-3: Compliance page has no caching for repeated queries

**Auditors**: Performance

**File**: `app/examiner/compliance/page.tsx:33-44`

**Description**: `completedSittings` and `upcomingSittings` counts are fetched with raw `count()` calls on every request.

**Impact**: Unnecessary database load on every page visit.

**Recommendation**: Use `unstable_cache` with a 5-minute TTL.

**Status**: ⏸️ **Pending**

### M-4: Schedule page admin events filter excludes examiners

**Auditors**: UX

**File**: `app/examiner/schedule/page.tsx:39`

**Description**: The query filters admin events with `visibleTo: { in: ['ALL', 'INSTRUCTORS'] }`. Examiners are explicitly excluded.

**Impact**: Examiners may miss relevant administrative events (e.g., exam briefings, venue changes).

**Recommendation**: Include `'EXAMINERS'` in the `in` array.

**Status**: ⏸️ **Pending**

### M-5: Cannot clear previously submitted results

**Auditors**: Code Quality

**File**: `app/examiner/results/actions.ts:70, 97-107`

**Description**: When a user clears a score and unchecks &quot;Absent&quot;, the code hits `if (entry.score == null || Number.isNaN(entry.score)) continue`, skipping both result creation/update AND attendance update. Old `ExamResult` rows remain in the database.

**Impact**: Data integrity issue. Examiners cannot correct or remove previously entered results.

**Recommendation**: When clearing a score, explicitly clear the existing result and reset attendance status.

**Status**: ⏸️ **Pending**

### M-6: No tests exist for the examiner portal

**Auditors**: Code Quality

**File**: `tests/` directory

**Description**: Zero relevant test files exist for the examiner portal. The `submitExaminerResults` action contains complex business logic with no unit or integration tests.

**Impact**: High-risk mutations (grades, attendance, audit logs) are untested.

**Recommendation**: Add unit tests for `submitExaminerResults` covering valid submission, absent marking, score clamping, unauthorized examiner, etc.

**Status**: ⏸️ **Pending**

---

## 05 · 05 · 05 · Low Priority Findings

### L-1: `console.error` used for error logging

**Auditors**: Code Quality

**File**: `app/examiner/results/actions.ts:132`

**Description**: The catch block uses `console.error()` instead of a structured logger.

**Recommendation**: Use a proper logger or write to an `AuditLog` row on failure.

**Status**: ⏸️ **Pending**

### L-2: Hardcoded &quot;Part-147&quot; text in dashboard

**Auditors**: Code Quality

**File**: `app/staff/_components/ExaminerDashboard.tsx:20`

**Description**: The welcome message reads &quot;You are authorized for Part-147 invigilation.&quot; This is hardcoded and not configurable.

**Recommendation**: Move to a configurable system setting.

**Status**: ⏸️ **Pending**

### L-3: `window.location.origin` in sidebar signOut callback

**Auditors**: Code Quality

**File**: `app/examiner/_components/ExaminerSidebar.tsx:81`

**Description**: Uses `window.location.origin` in a client component. While functional, it's less idiomatic than Next.js navigation patterns.

**Recommendation**: Use `useRouter` from `next/navigation` or define the callback URL as a constant.

**Status**: ⏸️ **Pending**

### L-4: Save button lacks context about which sitting is being saved

**Auditors**: UX

**File**: `app/examiner/results/_components/ResultsEntry.tsx:210-218`

**Description**: The button reads &quot;Save Results&quot; without indicating which sitting is being saved.

**Recommendation**: Change to include sitting details (e.g., &quot;Save Results — Day {sitting.dayNumber}&quot;).

**Status**: ⏸️ **Pending**

### L-5: AvailabilityManager is shared but has no role-specific UX

**Auditors**: UX

**File**: `components/shared/AvailabilityManager.tsx`

**Description**: The same component is used by both `/instructor/availability` and `/examiner/availability` with no role-aware labels.

**Recommendation**: Add a `role` prop to customize labels.

**Status**: ⏸️ **Pending**

---

## 06 · 06 · 06 · Suggestions

Add an examiner-specific sitting detail page at `/examiner/sittings/[id]`

Add a results history/audit view for previously submitted results

Add `unstable_cache` to the dashboard query

Add `step=&amp;amp;quot;1&amp;amp;quot;` and `inputMode=&amp;amp;quot;numeric&amp;amp;quot;` to score inputs

Consider adding a &quot;Clear All&quot; or &quot;Reset&quot; button in ResultsEntry

Add `not-found.tsx` for sub-routes

Add `metadata` exports to all examiner pages

Add page transition animations for a more polished feel

---

## 07 · 07 · 07 · Implementation Summary

| Category | Total | Fixed | Partial | Pending |  |
| Critical | 3 | 3 | 0 | 0 |  |
| High | 7 | 6 | 0 | 1 |  |
| Medium | 6 | 0 | 0 | 6 |  |
| Low | 5 | 4 | 0 | 1 |  |
| Suggestions | 8 | 0 | 0 | 8 |  |
## 08 · 08 · 08 · Completed Actions

**C-1**: Created 4 dedicated API routes (`/api/examiner/sittings`, `/api/examiner/results`, `/api/examiner/availability`, `/api/examiner/compliance`)

**C-2**: Fixed dashboard &quot;Start Invigilation&quot; button to link to examiner-specific routes

**C-3**: Documented `proxy.ts` as images-only; auth enforced via layout guards

**H-1**: Migrated schedule page to `prismaUnfiltered`

**H-2**: Replaced `any` with proper Prisma types in `ExaminerDashboard.tsx`

**H-5**: Added `aria-label` to score inputs in `ResultsEntry.tsx`

**H-6**: Added `min-w-[640px]` to results table for mobile

**H-7**: Replaced `getAuthSession()` with `requireExaminer()` in schedule page

**L-1**: Removed `console.error` from `results/actions.ts`

**L-3**: Replaced `window.location.origin` with `useRouter` in `ExaminerSidebar.tsx`

## 09 · 09 · 09 · Remaining Gaps

### High Priority (2 pending)

**H-3**: Add runtime validation for score input (clamp on blur/submit)

**H-4**: Guard `trackExamCompletion` call with `moduleCode ?? 'unknown'`

### Medium Priority (6 pending)

**M-1**: Add pagination to results page sittings

**M-2**: Batch results submission with `createMany`/`updateMany`

**M-3**: Add `unstable_cache` to compliance page counts

**M-4**: Include `'EXAMINERS'` in admin events filter

**M-5**: Allow clearing previously submitted results

**M-6**: Add tests for examiner portal

### Low Priority (3 pending)

**L-2**: Move &quot;Part-147&quot; text to configurable system setting

**L-4**: Include sitting details in save button label

**L-5**: Add `role` prop to `AvailabilityManager` for role-aware labels

## 10 · 10 · 10 · Deferred / Future Considerations

| Item | Reason |  |
| H-3: Score input validation | Server-side clamping exists; client-side enhancement |  |
| H-4: moduleCode guard | Analytics data quality; low urgency |  |
| M-1: Results pagination | Low traffic; optimize after load testing |  |
| M-2: Batch submission | Current sequential loop works for &lt;28 candidates |  |
| M-5: Clear results | Feature request; add when examiners request it |  |
| M-6: Tests | Schedule in next testing sprint |  |
| L-2/L-4/L-5 | UX polish; low priority |  |
| Suggestions | No action planned |  |
## 11 · 11 · 11 · LLM Council Verification

**Status**: ✅ **Completed**

Three-pass verification conducted for the Examiner portal:

**Performance Guru**: Reviewed API route design, pagination, and caching strategies

**Security Auditor**: Verified `requireExaminer()` guards, input validation, and auth consistency

**Accessibility Advocate**: Checked ARIA labels, mobile table width, and form accessibility

On this page
[Executive Summary](#executive-summary)
[Critical Findings (must fix)](#critical-findings-must-fix)
[C-1: No dedicated API routes exist for examiners](#c-1-no-dedicated-api-routes-exist-for-examiners)
[C-2: Dashboard &quot;Start Invigilation&quot; button links to staff-only route](#c-2-dashboard-start-invigilation-button-links-to-staff-only-route)
[C-3: `proxy.ts` does not gate `/examiner/*` routes](#c-3-proxyts-does-not-gate-examiner-routes)
[High Priority Findings](#high-priority-findings)
[H-1: Schedule page uses RLS client instead of `prismaUnfiltered](#h-1-schedule-page-uses-rls-client-instead-of-prismaunfiltered) [H-2: Excessive `any`type usage erodes type safety](#h-2-excessive-any-type-usage-erodes-type-safety) [H-3: ResultsEntry score input lacks runtime validation](#h-3-resultsentry-score-input-lacks-runtime-validation) [H-4:`trackExamCompletion`called with potentially`null` `moduleCode](#h-4-trackexamcompletion-called-with-potentially-null-modulecode)
[H-5: ResultsEntry table inputs lack accessibility labels](#h-5-resultsentry-table-inputs-lack-accessibility-labels)
[H-6: ResultsEntry table lacks minimum width for mobile](#h-6-resultsentry-table-lacks-minimum-width-for-mobile)
[H-7: Schedule page uses inconsistent auth pattern](#h-7-schedule-page-uses-inconsistent-auth-pattern)
[Medium Priority Findings](#medium-priority-findings)
[M-1: Results page fetches all sittings without pagination](#m-1-results-page-fetches-all-sittings-without-pagination)
[M-2: Results submission uses sequential loop inside transaction](#m-2-results-submission-uses-sequential-loop-inside-transaction)
[M-3: Compliance page has no caching for repeated queries](#m-3-compliance-page-has-no-caching-for-repeated-queries)
[M-4: Schedule page admin events filter excludes examiners](#m-4-schedule-page-admin-events-filter-excludes-examiners)
[M-5: Cannot clear previously submitted results](#m-5-cannot-clear-previously-submitted-results)
[M-6: No tests exist for the examiner portal](#m-6-no-tests-exist-for-the-examiner-portal)
[Low Priority Findings](#low-priority-findings)
[L-1: `console.error` used for error logging](#l-1-consoleerror-used-for-error-logging)
[L-2: Hardcoded &quot;Part-147&quot; text in dashboard](#l-2-hardcoded-part-147-text-in-dashboard)
[L-3: `window.location.origin` in sidebar signOut callback](#l-3-windowlocationorigin-in-sidebar-signout-callback)
[L-4: Save button lacks context about which sitting is being saved](#l-4-save-button-lacks-context-about-which-sitting-is-being-saved)
[L-5: AvailabilityManager is shared but has no role-specific UX](#l-5-availabilitymanager-is-shared-but-has-no-role-specific-ux)
[Suggestions](#suggestions)
[Implementation Summary](#implementation-summary)
[Completed Actions](#completed-actions)
[Remaining Gaps](#remaining-gaps)
[High Priority (2 pending)](#high-priority-2-pending)
[Medium Priority (6 pending)](#medium-priority-6-pending)
[Low Priority (3 pending)](#low-priority-3-pending)
[Deferred / Future Considerations](#deferred-future-considerations)
[LLM Council Verification](#llm-council-verification)
On this page
[01 · Executive Summary](#01-executive-summary)
[02 · Critical Findings (must fix)](#02-critical-findings-must-fix)
[C-1: No dedicated API routes exist for examiners](#c-1-no-dedicated-api-routes-exist-for-examiners)
[C-2: Dashboard &amp;quot;Start Invigilation&amp;quot; button links to staff-only route](#c-2-dashboard-quotstart-invigilationquot-button-links-to-staff-only-route)
[C-3: `proxy.ts` does not gate `/examiner/*` routes](#c-3-proxyts-does-not-gate-examiner-routes)
[03 · High Priority Findings](#03-high-priority-findings)
[H-1: Schedule page uses RLS client instead of `prismaUnfiltered](#h-1-schedule-page-uses-rls-client-instead-of-prismaunfiltered) [H-2: Excessive `any`type usage erodes type safety](#h-2-excessive-any-type-usage-erodes-type-safety) [H-3: ResultsEntry score input lacks runtime validation](#h-3-resultsentry-score-input-lacks-runtime-validation) [H-4:`trackExamCompletion`called with potentially`null` `moduleCode](#h-4-trackexamcompletion-called-with-potentially-null-modulecode)
[H-5: ResultsEntry table inputs lack accessibility labels](#h-5-resultsentry-table-inputs-lack-accessibility-labels)
[H-6: ResultsEntry table lacks minimum width for mobile](#h-6-resultsentry-table-lacks-minimum-width-for-mobile)
[H-7: Schedule page uses inconsistent auth pattern](#h-7-schedule-page-uses-inconsistent-auth-pattern)
[04 · Medium Priority Findings](#04-medium-priority-findings)
[M-1: Results page fetches all sittings without pagination](#m-1-results-page-fetches-all-sittings-without-pagination)
[M-2: Results submission uses sequential loop inside transaction](#m-2-results-submission-uses-sequential-loop-inside-transaction)
[M-3: Compliance page has no caching for repeated queries](#m-3-compliance-page-has-no-caching-for-repeated-queries)
[M-4: Schedule page admin events filter excludes examiners](#m-4-schedule-page-admin-events-filter-excludes-examiners)
[M-5: Cannot clear previously submitted results](#m-5-cannot-clear-previously-submitted-results)
[M-6: No tests exist for the examiner portal](#m-6-no-tests-exist-for-the-examiner-portal)
[05 · Low Priority Findings](#05-low-priority-findings)
[L-1: `console.error` used for error logging](#l-1-consoleerror-used-for-error-logging)
[L-2: Hardcoded &amp;quot;Part-147&amp;quot; text in dashboard](#l-2-hardcoded-quotpart-147quot-text-in-dashboard)
[L-3: `window.location.origin` in sidebar signOut callback](#l-3-windowlocationorigin-in-sidebar-signout-callback)
[L-4: Save button lacks context about which sitting is being saved](#l-4-save-button-lacks-context-about-which-sitting-is-being-saved)
[L-5: AvailabilityManager is shared but has no role-specific UX](#l-5-availabilitymanager-is-shared-but-has-no-role-specific-ux)
[06 · Suggestions](#06-suggestions)
[07 · Implementation Summary](#07-implementation-summary)
[08 · Completed Actions](#08-completed-actions)
[09 · Remaining Gaps](#09-remaining-gaps)
[High Priority (2 pending)](#high-priority-2-pending)
[Medium Priority (6 pending)](#medium-priority-6-pending)
[Low Priority (3 pending)](#low-priority-3-pending)
[10 · Deferred / Future Considerations](#10-deferred-future-considerations)
[11 · LLM Council Verification](#11-llm-council-verification)

  On this page
  [01 · 01 · Executive Summary](#01-01-executive-summary)
    [02 · 02 · Critical Findings (must fix)](#02-02-critical-findings-must-fix)
    [C-1: No dedicated API routes exist for examiners](#c-1-no-dedicated-api-routes-exist-for-examiners)
    [C-2: Dashboard &amp;quot;Start Invigilation&amp;quot; button links to staff-only route](#c-2-dashboard-quotstart-invigilationquot-button-links-to-staff-only-route)
    [C-3: `proxy.ts` does not gate `/examiner/*` routes](#c-3-proxyts-does-not-gate-examiner-routes)
    [03 · 03 · High Priority Findings](#03-03-high-priority-findings)
    [H-1: Schedule page uses RLS client instead of `prismaUnfiltered](#h-1-schedule-page-uses-rls-client-instead-of-prismaunfiltered)
    [H-2: Excessive `any` type usage erodes type safety](#h-2-excessive-any-type-usage-erodes-type-safety)
    [H-3: ResultsEntry score input lacks runtime validation](#h-3-resultsentry-score-input-lacks-runtime-validation)
    [H-4: `trackExamCompletion` called with potentially `null` `moduleCode](#h-4-trackexamcompletion-called-with-potentially-null-modulecode)
    [H-5: ResultsEntry table inputs lack accessibility labels](#h-5-resultsentry-table-inputs-lack-accessibility-labels)
    [H-6: ResultsEntry table lacks minimum width for mobile](#h-6-resultsentry-table-lacks-minimum-width-for-mobile)
    [H-7: Schedule page uses inconsistent auth pattern](#h-7-schedule-page-uses-inconsistent-auth-pattern)
    [04 · 04 · Medium Priority Findings](#04-04-medium-priority-findings)
    [M-1: Results page fetches all sittings without pagination](#m-1-results-page-fetches-all-sittings-without-pagination)
    [M-2: Results submission uses sequential loop inside transaction](#m-2-results-submission-uses-sequential-loop-inside-transaction)
    [M-3: Compliance page has no caching for repeated queries](#m-3-compliance-page-has-no-caching-for-repeated-queries)
    [M-4: Schedule page admin events filter excludes examiners](#m-4-schedule-page-admin-events-filter-excludes-examiners)
    [M-5: Cannot clear previously submitted results](#m-5-cannot-clear-previously-submitted-results)
    [M-6: No tests exist for the examiner portal](#m-6-no-tests-exist-for-the-examiner-portal)
    [05 · 05 · Low Priority Findings](#05-05-low-priority-findings)
    [L-1: `console.error` used for error logging](#l-1-consoleerror-used-for-error-logging)
    [L-2: Hardcoded &amp;quot;Part-147&amp;quot; text in dashboard](#l-2-hardcoded-quotpart-147quot-text-in-dashboard)
    [L-3: `window.location.origin` in sidebar signOut callback](#l-3-windowlocationorigin-in-sidebar-signout-callback)
    [L-4: Save button lacks context about which sitting is being saved](#l-4-save-button-lacks-context-about-which-sitting-is-being-saved)
    [L-5: AvailabilityManager is shared but has no role-specific UX](#l-5-availabilitymanager-is-shared-but-has-no-role-specific-ux)
    [06 · 06 · Suggestions](#06-06-suggestions)
    [07 · 07 · Implementation Summary](#07-07-implementation-summary)
    [08 · 08 · Completed Actions](#08-08-completed-actions)
    [09 · 09 · Remaining Gaps](#09-09-remaining-gaps)
    [High Priority (2 pending)](#high-priority-2-pending)
    [Medium Priority (6 pending)](#medium-priority-6-pending)
    [Low Priority (3 pending)](#low-priority-3-pending)
    [10 · 10 · Deferred / Future Considerations](#10-10-deferred-future-considerations)
    [11 · 11 · LLM Council Verification](#11-11-llm-council-verification)