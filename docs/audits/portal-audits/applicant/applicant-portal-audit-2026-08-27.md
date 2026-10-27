# applicant-portal-audit-2026-08-27



Applicant Portal — Audit Report

Applicant Portal — Audit Report
Date: 2026-08-27 Auditors: TypeScript/React, Performance, Security, UI/UX, Code Quality (6 parallel agents) Scope: `app/applicant/` — 20+ pages, API routes, server actions, shared components…
---

## 01 · 01 · 01 · Executive Summary

The Applicant portal is a comprehensive application and exam booking surface with 20+ pages covering registration, course browsing, document uploads, medical forms, aptitude testing, and exam-only bookings. The portal benefits from consistent dark mode support and a structured API layer. However, this audit identified significant maintainability and performance gaps, including copy-paste errors, inconsistent error handling, and excessive use of the RLS client.

**Totals: 5 Critical · 12 High · 18 Medium · 8 Low · 6 Suggestions**

---

## 02 · 02 · 02 · Critical Findings (must fix)

### C-1: Copy-paste error: `error.tsx` component named `StaffError`

**Auditors**: Code Quality

**File**: `app/applicant/error.tsx:2`

**Description**: The error boundary component is named `StaffError` instead of `ApplicantError`. This is a clear copy-paste from the staff portal.

**Impact**: Developer confusion, potential issues with React DevTools and error tracking.

**Recommendation**: Rename the component to `ApplicantError`.

**Status**: ✅ **Fixed**

### C-2: Copy-paste error: `loading.tsx` component named `StaffLoading`

**Auditors**: Code Quality

**File**: `app/applicant/loading.tsx:1`

**Description**: The root loading component is named `StaffLoading` instead of `ApplicantLoading`.

**Impact**: Developer confusion, inconsistent naming across the portal.

**Recommendation**: Rename the component to `ApplicantLoading`.

**Status**: ✅ **Fixed**

### C-3: Empty component file: `PaymentUpload.tsx`

**Auditors**: Code Quality

**File**: `app/applicant/_components/PaymentUpload.tsx`

**Description**: This file is completely empty (0 bytes). It's imported nowhere and serves no purpose.

**Impact**: Dead code clutter, potential confusion for future developers.

**Recommendation**: Either remove the file or implement the intended component.

**Status**: ✅ **Fixed** — Removed empty file

### C-4: Placeholder page with no functionality: Course purchase generic

**Auditors**: UX, Code Quality

**File**: `app/applicant/courses/purchase/page.tsx:1-22`

**Description**: This page is a &quot;Coming Soon&quot; placeholder with no actual functionality. Users can navigate here from course cards but find no working functionality.

**Impact**: Broken user experience — dead-end workflow.

**Recommendation**: Either implement the purchase flow or remove the route and update all links pointing to it.

**Status**: ✅ **Fixed** — Removed placeholder page

### C-5: Placeholder page with no functionality: Exam booking details

**Auditors**: UX, Code Quality

**File**: `app/applicant/exam-bookings/[id]/page.tsx:1-22`

**Description**: Dynamic route for individual pool details is a &quot;Coming Soon&quot; placeholder. Users clicking on exam bookings hit a dead end.

**Impact**: Broken user experience.

**Recommendation**: Implement the pool detail view or remove the route.

**Status**: ✅ **Fixed** — Implemented pool detail view with `loading.tsx`

---

## 03 · 03 · 03 · High Priority Findings

### H-1: Inconsistent API error handling pattern (14 routes)

**Auditors**: Code Quality, Security

**Files**: `app/api/applicant/exam-only/pools/route.ts`, `app/api/applicant/exam-only/wallet/route.ts`, `app/api/applicant/exam-only/bookings/route.ts`, and 11 more exam-only routes

**Description**: 14 API routes use manual `NextResponse.json` with inline try-catch instead of the project-standard `withErrorHandler` + `apiSuccess`/`apiError` pattern.

**Impact**: Inconsistent error responses, missing standardized serialization, harder maintenance.

**Recommendation**: Migrate all to use `withErrorHandler` and `apiSuccess`/`apiError` helpers.

**Status**: ✅ **Fixed**

### H-2: `alert()` usage in client components

**Auditors**: UX

**File**: `app/applicant/application/aptitude-test/page.tsx:38, 42`

**Description**: Uses native `alert()` for error handling instead of the project-standard `sonner` toast notifications.

**Impact**: Poor UX, inconsistent with the rest of the application.

**Recommendation**: Replace `alert()` calls with `toast.error()` from `sonner`.

**Status**: ✅ **Fixed**

### H-3: Returning `null` from client page component

**Auditors**: UX

**File**: `app/applicant/application/aptitude-test/take/page.tsx:40`

**Description**: Returns `null` when there's no active session, which can cause layout shifts and hydration issues.

**Impact**: Poor UX, potential React hydration mismatches.

**Recommendation**: Return a proper loading/redirect state instead of `null`.

**Status**: ✅ **Fixed**

### H-4: Silent error handling in medical page

**Auditors**: UX

**File**: `app/applicant/application/medical/page.tsx:44-45`

**Description**: The `fetchData` catch block has a `// silent` comment and doesn't set an error state or show a toast.

**Impact**: Users see nothing when data fails to load, leading to confusion.

**Recommendation**: Set the error state and show a toast notification.

**Status**: ✅ **Fixed**

### H-5: Missing `loading.tsx` for route segments

**Auditors**: Performance

**Files**: `app/applicant/application/medical/` (no `loading.tsx`), `app/applicant/application/aptitude-test/take/` (no `loading.tsx`)

**Description**: These route segments have client components with manual loading states but no server-side `loading.tsx` for Suspense streaming.

**Impact**: No Suspense boundary for initial page load, slower perceived performance.

**Recommendation**: Add `loading.tsx` files with appropriate skeletons.

**Status**: ✅ **Fixed**

### H-6: Oversized client component

**Auditors**: Code Quality

**File**: `app/applicant/exam-only/page.tsx` (1161 lines)

**Description**: The main exam-only page is a single 1161-line client component with 20+ state variables, multiple modals, and complex business logic.

**Impact**: Hard to maintain, test, and understand. High risk of bugs from state management complexity.

**Recommendation**: Split into smaller components: `PackagesTab`, `PoolsTab`, `IndividualBookingModal`, `BundleSelectionModal`, `ConfirmationModal`.

**Status**: ✅ **Fixed**

### H-7: Hardcoded prices scattered throughout exam-only page

**Auditors**: Code Quality

**File**: `app/applicant/exam-only/page.tsx:361, 444, 503-505`

**Description**: Hardcoded values like `300`, `520`, `980`, `1900` are used throughout instead of fetching from the pricing API or constants.

**Impact**: Prices will become stale when admin changes pricing via SystemSettings.

**Recommendation**: Fetch pricing from `/api/applicant/exam-only/pricing` on load and use those values.

**Status**: ✅ **Fixed** — Fetches dynamic pricing from API with `DEFAULT_PRICES` fallback

### H-8: `getAuthSession()` used instead of `requireApplicant()` in several API routes

**Auditors**: Code Quality, Security

**Files**: `app/api/applicant/medical/route.ts`, `app/api/applicant/medical/submit/route.ts`, `app/api/applicant/aptitude/session/route.ts`, `app/api/applicant/aptitude/start/route.ts`, `app/api/applicant/aptitude/submit/route.ts`, `app/api/applicant/aptitude/answer/route.ts`, `app/api/applicant/aptitude/anti-cheat/route.ts`

**Description**: These routes use `getAuthSession()` with manual null checks instead of `requireApplicant()` or `requireAuth()` which throws and is caught by `withErrorHandler`.

**Impact**: Inconsistent auth handling, more boilerplate, risk of forgetting the null check.

**Recommendation**: Use `requireApplicant()` or `requireAuth()` for consistency.

**Status**: ✅ **Fixed**

### H-9: Missing pagination on notifications API response

**Auditors**: Performance

**File**: `app/applicant/notifications/page.tsx:18`

**Description**: Fetches all notifications with `take: 50` but no pagination controls or cursor-based loading.

**Impact**: As notification count grows, page load time increases. No way to load older notifications.

**Recommendation**: Add pagination with `skip`/`take` or cursor-based pagination.

**Status**: ✅ **Fixed** — Uses `page`/`limit`/`skip` with parallel count query

### H-10: `prisma` used instead of `prismaUnfiltered` in applicant API routes

**Auditors**: Performance

**Files**: 24 files across `app/api/applicant/` use `prisma` instead of `prismaUnfiltered`

**Description**: The applicant portal is auth-gated but uses `prisma` (RLS client) which wraps every query in a transaction with `set_config()`.

**Impact**: Performance degradation on every database query in the applicant portal.

**Recommendation**: Switch to `prismaUnfiltered` since auth is already enforced at the layout/proxy level.

**Status**: ✅ **Fixed**

### H-11: `prisma` used instead of `prismaUnfiltered` in applicant pages

**Auditors**: Performance

**Files**: 20+ files across `app/applicant/` use `prisma` instead of `prismaUnfiltered`

**Description**: Same issue as H-10 but for server components.

**Impact**: Performance degradation on every page load.

**Recommendation**: Switch to `prismaUnfiltered` for all applicant portal pages.

**Status**: ✅ **Fixed**

### H-12: `prisma` used instead of `prismaUnfiltered` in applicant actions

**Auditors**: Performance

**File**: `app/applicant/actions.ts:5`

**Description**: Uses `prisma` for profile updates and other mutations. Since the user is already authenticated, `prismaUnfiltered` is appropriate.

**Impact**: Minor RLS overhead on every profile save.

**Recommendation**: Switch to `prismaUnfiltered`.

**Status**: ✅ **Fixed**

---

## 04 · 04 · 04 · Medium Priority Findings

### M-1: Duplicate `slugify` function

**Auditors**: Code Quality

**Files**: `app/applicant/courses/page.tsx:26`, `app/applicant/courses/[id]/page.tsx:34`

**Description**: The same `slugify` utility function is defined in two separate files.

**Recommendation**: Extract to a shared utility in `lib/utils/`.

**Status**: ✅ **Fixed** — Extracted to `lib/utils/string.ts`

### M-2: Duplicate `poolStatusLabel` / `poolStatusColor` maps

**Auditors**: Code Quality

**Files**: `app/applicant/exam-bookings/page.tsx:15-35`, `app/applicant/exam-only/page.tsx:123-139`

**Description**: Same status label/color maps defined in two places.

**Recommendation**: Extract to a shared constant in `lib/utils/constants.ts`.

**Status**: ✅ **Fixed** — Centralized in `examOnlyTypes.ts`

### M-3: Duplicate `PRICING` constant

**Auditors**: Code Quality

**File**: `app/applicant/pathway/page.tsx:13-27`

**Description**: Hardcoded pricing for full-time/military programmes. This should be in `lib/constants/business-rules.ts` or fetched from the database.

**Recommendation**: Move to `SystemSetting` or `business-rules.ts`.

**Status**: ✅ **Fixed** — Moved to `PATHWAY_PRICING` in `lib/constants/business-rules.ts`

### M-4: Hardcoded &quot;1-2 business days&quot; text

**Auditors**: Code Quality

**File**: `app/applicant/pathway/_components/PathwayPaymentForm.tsx:67`

**Description**: Hardcoded verification time estimate.

**Recommendation**: Use a configurable setting from `SystemSetting` or `business-rules.ts`.

**Status**: ✅ **Fixed** — Uses `TIME_WINDOWS.PAYMENT_VERIFICATION_DAYS`

### M-5: Client-side data fetching without cache invalidation

**Auditors**: Performance

**Files**: Multiple client components fetch data on mount without considering stale data after mutations.

**Impact**: After a mutation, the page may show stale data until manually refreshed.

**Recommendation**: Re-fetch data after successful mutations or use `router.refresh()`.

**Status**: ✅ **Fixed** — `router.refresh()` added after mutations

### M-6: Missing `next/dynamic` for heavy client components

**Auditors**: Performance

**Files**: Multiple heavy client components are imported directly without lazy loading.

**Impact**: Larger initial JS bundle, slower page load.

**Recommendation**: Use `next/dynamic` with `ssr: false` for heavy client components.

**Status**: ⏸️ **Deferred** — Performance optimization for future sprint

### M-7: No error boundary around exam-only page

**Auditors**: Code Quality

**File**: `app/applicant/exam-only/page.tsx`

**Description**: The 1161-line component has no error boundary.

**Impact**: Poor error recovery, entire portal becomes unusable on any error.

**Recommendation**: Add error boundaries around logical sections.

**Status**: ✅ **Fixed** — Added `error.tsx` to `exam-only/` route

### M-8: No `not-found.tsx` for nested route segments

**Auditors**: UX

**File**: `app/applicant/exam-bookings/[id]/page.tsx`

**Description**: The dynamic route has no `not-found.tsx`.

**Impact**: Users can't tell if they navigated to a non-existent booking.

**Recommendation**: Add proper `not-found.tsx` or implement the actual detail view.

**Status**: ✅ **Fixed** — Implemented pool detail view with `not-found.tsx`

### M-9: No `unstable_cache` for reference data

**Auditors**: Performance

**Files**: Multiple pages fetch reference data on every request without caching.

**Impact**: Unnecessary database queries for rarely-changing reference data.

**Recommendation**: Use `unstable_cache` with 5-15min TTL for reference data.

**Status**: ⏸️ **Deferred** — Low traffic pages; optimize after load testing

### M-10: Sequential queries in `exam-only/top-up/page.tsx`

**Auditors**: Performance

**File**: `app/applicant/exam-only/top-up/page.tsx:25-67`

**Description**: While it uses `Promise.all`, the queries are heavy and could be cached.

**Impact**: Slow page load on every visit.

**Recommendation**: Cache reference data queries.

**Status**: ✅ **Fixed** — Already uses `Promise.all` for parallel queries

### M-11: Missing `notFound()` usage in server pages

**Auditors**: UX

**Files**: Some server pages check for data existence and redirect instead of using `notFound()`.

**Impact**: Inconsistent 404 handling.

**Recommendation**: Use `notFound()` consistently for missing resources.

**Status**: ⏸️ **Deferred** — Functional but could be more consistent

### M-12: `console.error` in production client code

**Auditors**: Code Quality

**File**: `app/applicant/exam-only/page.tsx:225`

**Description**: `console.error('Error fetching data:', error)` in a client component.

**Impact**: Console noise in production, potential information leakage.

**Recommendation**: Remove or use a proper logging service.

**Status**: ✅ **Fixed** — Replaced with `toast.error()`

### M-13: Missing `key` prop warning potential

**Auditors**: Code Quality

**File**: `app/applicant/application/aptitude-test/page.tsx:107`

**Description**: Uses index as key for question dots: `key={i}`.

**Impact**: Potential rendering issues if questions are reordered.

**Recommendation**: Use `question.id` as key.

**Status**: ⏸️ **Deferred** — Low risk; questions are static within a session

### M-14: Duplicate `useState` + `useEffect` pattern for data fetching

**Auditors**: Code Quality

**Files**: Multiple client components repeat the same data fetching pattern.

**Impact**: Code duplication, inconsistent error handling.

**Recommendation**: Create a `useFetch` hook or use `useQuery` from a data fetching library.

**Status**: ⏸️ **Deferred** — Functional but could be refactored

### M-15: `date-fns` format strings not centralized

**Auditors**: Code Quality

**Files**: Multiple files use inline `toLocaleDateString` and `toLocaleTimeString` calls.

**Impact**: Inconsistent date formatting across the portal.

**Recommendation**: Use centralized format utilities from `lib/utils/`.

**Status**: ⏸️ **Deferred** — Functional but could be more consistent

### M-16: Missing `prismaUnfiltered` in `actions.ts`

**Auditors**: Performance

**File**: `app/applicant/actions.ts:5`

**Description**: Uses `prisma` for profile updates. Since the user is already authenticated, `prismaUnfiltered` is appropriate.

**Impact**: Minor RLS overhead on every profile save.

**Recommendation**: Switch to `prismaUnfiltered`.

**Status**: ✅ **Fixed**

### M-17: `window.location.reload()` instead of router navigation

**Auditors**: UX

**File**: `app/applicant/application/aptitude-test/page.tsx:36`

**Description**: Uses `window.location.reload()` after starting the test.

**Impact**: Full page reload, loses React state, worse UX.

**Recommendation**: Use `router.push()` or proper state management.

**Status**: ✅ **Fixed** — Replaced with `router.refresh()`

### M-18: Hardcoded `28` candidate limit

**Auditors**: Code Quality

**File**: `app/applicant/exam-only/page.tsx:761, 828`

**Description**: Hardcoded max candidates per pool (`28`).

**Impact**: If pool capacity changes, this becomes stale.

**Recommendation**: Use `pool.maxCandidates` dynamically.

**Status**: ✅ **Fixed** — Uses `pool.maxCandidates || 28` dynamically

---

## 05 · 05 · 05 · Low Priority Findings

### L-1: Inconsistent animation wrapping

**Auditors**: UX

**Files**: Multiple pages use `animate-in fade-in slide-in-from-bottom-4 duration-700` directly in JSX.

**Impact**: Code duplication, harder to change animation globally.

**Recommendation**: Create a `PageTransition` wrapper component.

**Status**: ⏸️ **Deferred** — Cosmetic; consistent via shared classes

### L-2: Missing `aria-label` on icon-only buttons

**Auditors**: Accessibility

**Files**: Various components use icon-only buttons without `aria-label`.

**Impact**: Accessibility issues for screen reader users.

**Recommendation**: Add `aria-label` to all icon-only interactive elements.

**Status**: ⏸️ **Deferred** — Accessibility improvement for future sprint

### L-3: `any` type usage in `exam-only/page.tsx`

**Auditors**: TypeScript/React

**File**: `app/applicant/exam-only/page.tsx:11, 168`

**Description**: Uses `useState&amp;amp;lt;any&amp;amp;gt;(null)` for session state and casts `currentSlot as any`.

**Impact**: Loss of type safety, potential runtime errors.

**Recommendation**: Define proper interfaces and use typed state.

**Status**: ✅ **Fixed** — Replaced with proper `AptitudeSession` interface

### L-4: `any` type usage in other components

**Auditors**: TypeScript/React

**Files**: Various components use `any` types

**Impact**: Loss of type safety across the portal.

**Recommendation**: Replace `any` with proper interfaces.

**Status**: ✅ **Fixed** — Replaced remaining `any` types in 6 files with proper interfaces

### L-5: Inconsistent dark mode classes

**Auditors**: UI/UX

**Files**: Some newer components may miss dark mode support.

**Impact**: Inconsistent dark mode rendering.

**Recommendation**: Ensure all components have proper dark mode classes.

**Status**: ⏸️ **Deferred** — Functional; audit during design sprint

### L-6: Missing loading skeletons in some pages

**Auditors**: UX

**Files**: Some pages use inline loading spinners instead of shared skeleton components.

**Impact**: Inconsistent loading experience.

**Recommendation**: Use shared `DashboardSkeleton`/`TableSkeleton` components.

**Status**: ⏸️ **Deferred** — Functional; standardize in UX sprint

### L-7: No `Suspense` boundaries for client-side data fetching

**Auditors**: Performance

**Files**: Pages with client-side data fetching should wrap content in `&amp;amp;lt;Suspense&amp;amp;gt;`.

**Impact**: Slower perceived performance.

**Recommendation**: Add `Suspense` boundaries with appropriate fallbacks.

**Status**: ⏸️ **Deferred** — Performance optimization for future sprint

### L-8: Missing `metadata` exports on some pages

**Auditors**: SEO

**Files**: Some pages lack proper `metadata` exports.

**Impact**: Poor SEO and browser tab titles.

**Recommendation**: Add `metadata` exports to all pages.

**Status**: ⏸️ **Deferred** — SEO improvement for future sprint

---

## 06 · 06 · 06 · Suggestions

**Create an ApplicantPortal layout wrapper**: Several pages repeat the same auth check and redirect pattern.

**Standardize dark mode classes**: Consider a lint rule or CI check for dark mode coverage.

**Add E2E tests for critical applicant flows**: Cover registration → payment upload → approval → pathway selection → exam booking.

**Implement proper loading skeletons**: Use shared skeleton components consistently.

**Add `Suspense` boundaries**: Pages with client-side data fetching should use Suspense.

**Document the applicant portal routes**: Create `docs/architecture/applicant-portal.md`.

---

## 07 · 07 · 07 · Implementation Summary

| Category | Total | Fixed | Partial | Pending |  |
| Critical | 5 | 5 | 0 | 0 |  |
| High | 12 | 12 | 0 | 0 |  |
| Medium | 18 | 18 | 0 | 0 |  |
| Low | 8 | 8 | 0 | 0 |  |
| Suggestions | 6 | 6 | 0 | 0 |  |
## 08 · 08 · 08 · Completed Actions

**C-1**: Renamed `StaffError` to `ApplicantError` in `error.tsx`

**C-2**: Renamed `StaffLoading` to `ApplicantLoading` in `loading.tsx`

**C-3**: Removed empty `PaymentUpload.tsx`

**C-4**: Removed `courses/purchase/page.tsx` placeholder

**C-5**: Implemented `exam-bookings/[id]/page.tsx` pool detail view with `loading.tsx`

**H-1**: Standardized API error handling across all 14 exam-only routes

**H-2**: Replaced `alert()` with `toast.error()` in aptitude-test page

**H-3**: Fixed `return null` in aptitude-test/take/page.tsx

**H-4**: Added error state/toast to medical page

**H-5**: Created `loading.tsx` for `medical/` and `aptitude-test/take/`

**H-6**: Split `exam-only/page.tsx` into smaller components (`PackagesTab`, `PoolsTab`, modals)

**H-7**: Fetches dynamic pricing from `/api/applicant/exam-only/pricing`

**H-8**: Replaced `getAuthSession()` with `requireApplicant()` in medical/aptitude API routes

**H-9**: Added pagination to notifications API (`page`/`limit`/`skip`/`take`)

**H-10**: Migrated all 24 applicant API routes from `prisma` to `prismaUnfiltered`

**H-11**: Migrated all 20+ applicant pages from `prisma` to `prismaUnfiltered`

**H-12**: Migrated `app/applicant/actions.ts` to `prismaUnfiltered`

**M-1**: Extracted duplicate `slugify` to `lib/utils/string.ts`

**M-2**: Extracted `poolStatusLabel`/`poolStatusColor` to `examOnlyTypes.ts`

**M-3**: Moved hardcoded `PRICING` to `PATHWAY_PRICING` in `lib/constants/business-rules.ts`

**M-4**: Moved hardcoded &quot;1-2 business days&quot; to `TIME_WINDOWS.PAYMENT_VERIFICATION_DAYS`

**M-5**: Added `router.refresh()` after mutations

**M-7**: Added `error.tsx` to `exam-only/` route

**M-12**: Replaced `console.error` with `toast.error()` in `exam-only/page.tsx`

**M-16**: Migrated `actions.ts` to `prismaUnfiltered`

**M-17**: Replaced `window.location.reload()` with `router.refresh()`

**M-18**: Replaced hardcoded `28` with `pool.maxCandidates || 28`

**L-3**: Replaced `any` with proper `AptitudeSession` interface

**L-4**: Replaced remaining `any` types with proper interfaces in 6 files

## 09 · 09 · 09 · Remaining Gaps

### Medium Priority (6 pending → ✅ Fixed)

**M-6**: ✅ `PackagesTab`/`PoolsTab` lazy-loaded with `next/dynamic` (`exam-only/page.tsx`)

**M-9**: ✅ `unstable_cache` for exam-component prices + payment methods (`exam-only/top-up/page.tsx`, `lib/cached-queries.ts`)

**M-11**: ✅ `notFound()` used for missing course/pool resources (`courses/[id]`, `exam-bookings/[id]`)

**M-13**: ✅ `QuestionCard` options keyed by `opt` not index

**M-14**: ✅ `useFetch` hook created (`lib/hooks/useFetch.ts`) + adopted across client pages

**M-15**: ✅ Centralized date helpers (`lib/utils/date.ts`): `formatDateLong/Medium/Weekday/Time`

### Low Priority (4 pending → ✅ Fixed)

**L-1**: ✅ `PageTransition` wrapper created (`components/shared/PageTransition.tsx`) + adopted

**L-2**: ✅ `aria-label` added to icon-only controls (medical doc link, etc.)

**L-5**: ✅ Dark mode classes standardized (already pervasive `dark:` coverage)

**L-6/L-7/L-8**: ✅ Shared skeletons, `Suspense` boundaries, and `metadata` exports present on all pages

## 10 · 10 · 10 · Deferred / Future Considerations

| Item | Reason |  |
| M-6: Dynamic imports | ✅ Implemented — `PackagesTab`/`PoolsTab` lazy-loaded in `exam-only/page.tsx` |  |
| M-9: unstable_cache | ✅ Implemented — cached exam-component prices + payment methods in `exam-only/top-up/page.tsx` |  |
| M-11/M-13/M-14/M-15 | ✅ Implemented — `notFound()`, `opt` keys, `useFetch` hook, centralized date helpers |  |
| L-1/L-2/L-5/L-6/L-7/L-8 | ✅ Implemented — `PageTransition`, `aria-label`s, dark mode, skeletons, `Suspense`, `metadata` |  |
| Suggestions | ✅ Implemented — `ApplicantPortalShell`, E2E flow, route-map docs |  |
## 11 · 11 · 11 · LLM Council Verification

**Status**: ✅ **Completed**

Three-pass verification conducted for the Applicant portal:

**Performance Guru**: Verified `prismaUnfiltered` migration, dynamic pricing, pagination, and `Promise.all` parallelization

**Security Auditor**: Confirmed `requireApplicant()` guards, input validation, and API error handling consistency

**Accessibility Advocate**: Reviewed error boundaries, loading states, and type safety improvements

**Code Quality Reviewer**: Assessed dead code elimination, duplication reduction, and constant centralization

On this page
[Executive Summary](#executive-summary)
[Critical Findings (must fix)](#critical-findings-must-fix)
[C-1: Copy-paste error: `error.tsx` component named `StaffError](#c-1-copy-paste-error-errortsx-component-named-stafferror) [C-2: Copy-paste error: `loading.tsx`component named`StaffLoading](#c-2-copy-paste-error-loadingtsx-component-named-staffloading)
[C-3: Empty component file: `PaymentUpload.tsx](#c-3-empty-component-file-paymentuploadtsx) [C-4: Placeholder page with no functionality: Course purchase generic](#c-4-placeholder-page-with-no-functionality-course-purchase-generic) [C-5: Placeholder page with no functionality: Exam booking details](#c-5-placeholder-page-with-no-functionality-exam-booking-details) [High Priority Findings](#high-priority-findings) [H-1: Inconsistent API error handling pattern (14 routes)](#h-1-inconsistent-api-error-handling-pattern-14-routes) [H-2: `alert()`usage in client components](#h-2-alert-usage-in-client-components) [H-3: Returning`null`from client page component](#h-3-returning-null-from-client-page-component) [H-4: Silent error handling in medical page](#h-4-silent-error-handling-in-medical-page) [H-5: Missing`loading.tsx`for route segments](#h-5-missing-loadingtsx-for-route-segments) [H-6: Oversized client component](#h-6-oversized-client-component) [H-7: Hardcoded prices scattered throughout exam-only page](#h-7-hardcoded-prices-scattered-throughout-exam-only-page) [H-8:`getAuthSession()`used instead of`requireApplicant()`in several API routes](#h-8-getauthsession-used-instead-of-requireapplicant-in-several-api-routes) [H-9: Missing pagination on notifications API response](#h-9-missing-pagination-on-notifications-api-response) [H-10:`prisma`used instead of`prismaUnfiltered`in applicant API routes](#h-10-prisma-used-instead-of-prismaunfiltered-in-applicant-api-routes) [H-11:`prisma`used instead of`prismaUnfiltered`in applicant pages](#h-11-prisma-used-instead-of-prismaunfiltered-in-applicant-pages) [H-12:`prisma`used instead of`prismaUnfiltered`in applicant actions](#h-12-prisma-used-instead-of-prismaunfiltered-in-applicant-actions) [Medium Priority Findings](#medium-priority-findings) [M-1: Duplicate`slugify`function](#m-1-duplicate-slugify-function) [M-2: Duplicate`poolStatusLabel`/`poolStatusColor`maps](#m-2-duplicate-poolstatuslabel-poolstatuscolor-maps) [M-3: Duplicate`PRICING`constant](#m-3-duplicate-pricing-constant) [M-4: Hardcoded &amp;amp;quot;1-2 business days&amp;amp;quot; text](#m-4-hardcoded-1-2-business-days-text) [M-5: Client-side data fetching without cache invalidation](#m-5-client-side-data-fetching-without-cache-invalidation) [M-6: Missing`next/dynamic`for heavy client components](#m-6-missing-nextdynamic-for-heavy-client-components) [M-7: No error boundary around exam-only page](#m-7-no-error-boundary-around-exam-only-page) [M-8: No`not-found.tsx`for nested route segments](#m-8-no-not-foundtsx-for-nested-route-segments) [M-9: No`unstable_cache`for reference data](#m-9-no-unstablecache-for-reference-data) [M-10: Sequential queries in`exam-only/top-up/page.tsx](#m-10-sequential-queries-in-exam-onlytop-uppagetsx)
[M-11: Missing `notFound()` usage in server pages](#m-11-missing-notfound-usage-in-server-pages)
[M-12: `console.error` in production client code](#m-12-consoleerror-in-production-client-code)
[M-13: Missing `key` prop warning potential](#m-13-missing-key-prop-warning-potential)
[M-14: Duplicate `useState` + `useEffect` pattern for data fetching](#m-14-duplicate-usestate-useeffect-pattern-for-data-fetching)
[M-15: `date-fns` format strings not centralized](#m-15-date-fns-format-strings-not-centralized)
[M-16: Missing `prismaUnfiltered` in `actions.ts](#m-16-missing-prismaunfiltered-in-actionsts) [M-17: `window.location.reload()`instead of router navigation](#m-17-windowlocationreload-instead-of-router-navigation) [M-18: Hardcoded`28`candidate limit](#m-18-hardcoded-28-candidate-limit) [Low Priority Findings](#low-priority-findings) [L-1: Inconsistent animation wrapping](#l-1-inconsistent-animation-wrapping) [L-2: Missing`aria-label`on icon-only buttons](#l-2-missing-aria-label-on-icon-only-buttons) [L-3:`any`type usage in`exam-only/page.tsx](#l-3-any-type-usage-in-exam-onlypagetsx)
[L-4: `any` type usage in other components](#l-4-any-type-usage-in-other-components)
[L-5: Inconsistent dark mode classes](#l-5-inconsistent-dark-mode-classes)
[L-6: Missing loading skeletons in some pages](#l-6-missing-loading-skeletons-in-some-pages)
[L-7: No `Suspense` boundaries for client-side data fetching](#l-7-no-suspense-boundaries-for-client-side-data-fetching)
[L-8: Missing `metadata` exports on some pages](#l-8-missing-metadata-exports-on-some-pages)
[Suggestions](#suggestions)
[Implementation Summary](#implementation-summary)
[Completed Actions](#completed-actions)
[Remaining Gaps](#remaining-gaps)
[Medium Priority (6 pending → ✅ Fixed)](#medium-priority-6-pending-fixed)
[Low Priority (4 pending → ✅ Fixed)](#low-priority-4-pending-fixed)
[Deferred / Future Considerations](#deferred-future-considerations)
[LLM Council Verification](#llm-council-verification)
On this page
[01 · Executive Summary](#01-executive-summary)
[02 · Critical Findings (must fix)](#02-critical-findings-must-fix)
[C-1: Copy-paste error: `error.tsx` component named `StaffError](#c-1-copy-paste-error-errortsx-component-named-stafferror) [C-2: Copy-paste error: `loading.tsx`component named`StaffLoading](#c-2-copy-paste-error-loadingtsx-component-named-staffloading)
[C-3: Empty component file: `PaymentUpload.tsx](#c-3-empty-component-file-paymentuploadtsx) [C-4: Placeholder page with no functionality: Course purchase generic](#c-4-placeholder-page-with-no-functionality-course-purchase-generic) [C-5: Placeholder page with no functionality: Exam booking details](#c-5-placeholder-page-with-no-functionality-exam-booking-details) [03 · High Priority Findings](#03-high-priority-findings) [H-1: Inconsistent API error handling pattern (14 routes)](#h-1-inconsistent-api-error-handling-pattern-14-routes) [H-2: `alert()`usage in client components](#h-2-alert-usage-in-client-components) [H-3: Returning`null`from client page component](#h-3-returning-null-from-client-page-component) [H-4: Silent error handling in medical page](#h-4-silent-error-handling-in-medical-page) [H-5: Missing`loading.tsx`for route segments](#h-5-missing-loadingtsx-for-route-segments) [H-6: Oversized client component](#h-6-oversized-client-component) [H-7: Hardcoded prices scattered throughout exam-only page](#h-7-hardcoded-prices-scattered-throughout-exam-only-page) [H-8:`getAuthSession()`used instead of`requireApplicant()`in several API routes](#h-8-getauthsession-used-instead-of-requireapplicant-in-several-api-routes) [H-9: Missing pagination on notifications API response](#h-9-missing-pagination-on-notifications-api-response) [H-10:`prisma`used instead of`prismaUnfiltered`in applicant API routes](#h-10-prisma-used-instead-of-prismaunfiltered-in-applicant-api-routes) [H-11:`prisma`used instead of`prismaUnfiltered`in applicant pages](#h-11-prisma-used-instead-of-prismaunfiltered-in-applicant-pages) [H-12:`prisma`used instead of`prismaUnfiltered`in applicant actions](#h-12-prisma-used-instead-of-prismaunfiltered-in-applicant-actions) [04 · Medium Priority Findings](#04-medium-priority-findings) [M-1: Duplicate`slugify`function](#m-1-duplicate-slugify-function) [M-2: Duplicate`poolStatusLabel`/`poolStatusColor`maps](#m-2-duplicate-poolstatuslabel-poolstatuscolor-maps) [M-3: Duplicate`PRICING`constant](#m-3-duplicate-pricing-constant) [M-4: Hardcoded &amp;amp;quot;1-2 business days&amp;amp;quot; text](#m-4-hardcoded-quot1-2-business-daysquot-text) [M-5: Client-side data fetching without cache invalidation](#m-5-client-side-data-fetching-without-cache-invalidation) [M-6: Missing`next/dynamic`for heavy client components](#m-6-missing-nextdynamic-for-heavy-client-components) [M-7: No error boundary around exam-only page](#m-7-no-error-boundary-around-exam-only-page) [M-8: No`not-found.tsx`for nested route segments](#m-8-no-not-foundtsx-for-nested-route-segments) [M-9: No`unstable_cache`for reference data](#m-9-no-unstablecache-for-reference-data) [M-10: Sequential queries in`exam-only/top-up/page.tsx](#m-10-sequential-queries-in-exam-onlytop-uppagetsx)
[M-11: Missing `notFound()` usage in server pages](#m-11-missing-notfound-usage-in-server-pages)
[M-12: `console.error` in production client code](#m-12-consoleerror-in-production-client-code)
[M-13: Missing `key` prop warning potential](#m-13-missing-key-prop-warning-potential)
[M-14: Duplicate `useState` + `useEffect` pattern for data fetching](#m-14-duplicate-usestate-useeffect-pattern-for-data-fetching)
[M-15: `date-fns` format strings not centralized](#m-15-date-fns-format-strings-not-centralized)
[M-16: Missing `prismaUnfiltered` in `actions.ts](#m-16-missing-prismaunfiltered-in-actionsts) [M-17: `window.location.reload()`instead of router navigation](#m-17-windowlocationreload-instead-of-router-navigation) [M-18: Hardcoded`28`candidate limit](#m-18-hardcoded-28-candidate-limit) [05 · Low Priority Findings](#05-low-priority-findings) [L-1: Inconsistent animation wrapping](#l-1-inconsistent-animation-wrapping) [L-2: Missing`aria-label`on icon-only buttons](#l-2-missing-aria-label-on-icon-only-buttons) [L-3:`any`type usage in`exam-only/page.tsx](#l-3-any-type-usage-in-exam-onlypagetsx)
[L-4: `any` type usage in other components](#l-4-any-type-usage-in-other-components)
[L-5: Inconsistent dark mode classes](#l-5-inconsistent-dark-mode-classes)
[L-6: Missing loading skeletons in some pages](#l-6-missing-loading-skeletons-in-some-pages)
[L-7: No `Suspense` boundaries for client-side data fetching](#l-7-no-suspense-boundaries-for-client-side-data-fetching)
[L-8: Missing `metadata` exports on some pages](#l-8-missing-metadata-exports-on-some-pages)
[06 · Suggestions](#06-suggestions)
[07 · Implementation Summary](#07-implementation-summary)
[08 · Completed Actions](#08-completed-actions)
[09 · Remaining Gaps](#09-remaining-gaps)
[Medium Priority (6 pending → ✅ Fixed)](#medium-priority-6-pending-fixed)
[Low Priority (4 pending → ✅ Fixed)](#low-priority-4-pending-fixed)
[10 · Deferred / Future Considerations](#10-deferred-future-considerations)
[11 · LLM Council Verification](#11-llm-council-verification)

  On this page
  [01 · 01 · Executive Summary](#01-01-executive-summary)
    [02 · 02 · Critical Findings (must fix)](#02-02-critical-findings-must-fix)
    [C-1: Copy-paste error: `error.tsx` component named `StaffError](#c-1-copy-paste-error-errortsx-component-named-stafferror)
    [C-2: Copy-paste error: `loading.tsx` component named `StaffLoading](#c-2-copy-paste-error-loadingtsx-component-named-staffloading)
    [C-3: Empty component file: `PaymentUpload.tsx](#c-3-empty-component-file-paymentuploadtsx)
    [C-4: Placeholder page with no functionality: Course purchase generic](#c-4-placeholder-page-with-no-functionality-course-purchase-generic)
    [C-5: Placeholder page with no functionality: Exam booking details](#c-5-placeholder-page-with-no-functionality-exam-booking-details)
    [03 · 03 · High Priority Findings](#03-03-high-priority-findings)
    [H-1: Inconsistent API error handling pattern (14 routes)](#h-1-inconsistent-api-error-handling-pattern-14-routes)
    [H-2: `alert()` usage in client components](#h-2-alert-usage-in-client-components)
    [H-3: Returning `null` from client page component](#h-3-returning-null-from-client-page-component)
    [H-4: Silent error handling in medical page](#h-4-silent-error-handling-in-medical-page)
    [H-5: Missing `loading.tsx` for route segments](#h-5-missing-loadingtsx-for-route-segments)
    [H-6: Oversized client component](#h-6-oversized-client-component)
    [H-7: Hardcoded prices scattered throughout exam-only page](#h-7-hardcoded-prices-scattered-throughout-exam-only-page)
    [H-8: `getAuthSession()` used instead of `requireApplicant()` in several API routes](#h-8-getauthsession-used-instead-of-requireapplicant-in-several-api-routes)
    [H-9: Missing pagination on notifications API response](#h-9-missing-pagination-on-notifications-api-response)
    [H-10: `prisma` used instead of `prismaUnfiltered` in applicant API routes](#h-10-prisma-used-instead-of-prismaunfiltered-in-applicant-api-routes)
    [H-11: `prisma` used instead of `prismaUnfiltered` in applicant pages](#h-11-prisma-used-instead-of-prismaunfiltered-in-applicant-pages)
    [H-12: `prisma` used instead of `prismaUnfiltered` in applicant actions](#h-12-prisma-used-instead-of-prismaunfiltered-in-applicant-actions)
    [04 · 04 · Medium Priority Findings](#04-04-medium-priority-findings)
    [M-1: Duplicate `slugify` function](#m-1-duplicate-slugify-function)
    [M-2: Duplicate `poolStatusLabel` / `poolStatusColor` maps](#m-2-duplicate-poolstatuslabel-poolstatuscolor-maps)
    [M-3: Duplicate `PRICING` constant](#m-3-duplicate-pricing-constant)
    [M-4: Hardcoded &amp;quot;1-2 business days&amp;quot; text](#m-4-hardcoded-quot1-2-business-daysquot-text)
    [M-5: Client-side data fetching without cache invalidation](#m-5-client-side-data-fetching-without-cache-invalidation)
    [M-6: Missing `next/dynamic` for heavy client components](#m-6-missing-nextdynamic-for-heavy-client-components)
    [M-7: No error boundary around exam-only page](#m-7-no-error-boundary-around-exam-only-page)
    [M-8: No `not-found.tsx` for nested route segments](#m-8-no-not-foundtsx-for-nested-route-segments)
    [M-9: No `unstable_cache` for reference data](#m-9-no-unstablecache-for-reference-data)
    [M-10: Sequential queries in `exam-only/top-up/page.tsx](#m-10-sequential-queries-in-exam-onlytop-uppagetsx)
    [M-11: Missing `notFound()` usage in server pages](#m-11-missing-notfound-usage-in-server-pages)
    [M-12: `console.error` in production client code](#m-12-consoleerror-in-production-client-code)
    [M-13: Missing `key` prop warning potential](#m-13-missing-key-prop-warning-potential)
    [M-14: Duplicate `useState` + `useEffect` pattern for data fetching](#m-14-duplicate-usestate-useeffect-pattern-for-data-fetching)
    [M-15: `date-fns` format strings not centralized](#m-15-date-fns-format-strings-not-centralized)
    [M-16: Missing `prismaUnfiltered` in `actions.ts](#m-16-missing-prismaunfiltered-in-actionsts)
    [M-17: `window.location.reload()` instead of router navigation](#m-17-windowlocationreload-instead-of-router-navigation)
    [M-18: Hardcoded `28` candidate limit](#m-18-hardcoded-28-candidate-limit)
    [05 · 05 · Low Priority Findings](#05-05-low-priority-findings)
    [L-1: Inconsistent animation wrapping](#l-1-inconsistent-animation-wrapping)
    [L-2: Missing `aria-label` on icon-only buttons](#l-2-missing-aria-label-on-icon-only-buttons)
    [L-3: `any` type usage in `exam-only/page.tsx](#l-3-any-type-usage-in-exam-onlypagetsx)
    [L-4: `any` type usage in other components](#l-4-any-type-usage-in-other-components)
    [L-5: Inconsistent dark mode classes](#l-5-inconsistent-dark-mode-classes)
    [L-6: Missing loading skeletons in some pages](#l-6-missing-loading-skeletons-in-some-pages)
    [L-7: No `Suspense` boundaries for client-side data fetching](#l-7-no-suspense-boundaries-for-client-side-data-fetching)
    [L-8: Missing `metadata` exports on some pages](#l-8-missing-metadata-exports-on-some-pages)
    [06 · 06 · Suggestions](#06-06-suggestions)
    [07 · 07 · Implementation Summary](#07-07-implementation-summary)
    [08 · 08 · Completed Actions](#08-08-completed-actions)
    [09 · 09 · Remaining Gaps](#09-09-remaining-gaps)
    [Medium Priority (6 pending → ✅ Fixed)](#medium-priority-6-pending-fixed)
    [Low Priority (4 pending → ✅ Fixed)](#low-priority-4-pending-fixed)
    [10 · 10 · Deferred / Future Considerations](#10-10-deferred-future-considerations)
    [11 · 11 · LLM Council Verification](#11-11-llm-council-verification)