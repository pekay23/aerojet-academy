# exam-pooling-checklists



Exam Pooling Refactor Phase Execution Checklists

Exam Pooling Refactor Phase Execution Checklists
This document expands the main refactor plan into detailed execution checklists for each implementation phase.
## 01 · 01 · 01 · Purpose

This document expands the main refactor plan into detailed execution checklists for each implementation phase.

Use this together with:

- `docs/plans/exam-pooling-refactor.md`

This file is intended for implementation agents and engineers working directly in the codebase. Each phase includes:

objective

scope

prerequisite checks

file/module targets

database tasks

backend tasks

UI/API tasks

validation gates

risks and rollback concerns

definition of done

## 02 · 02 · 02 · Global Execution Rules

These rules apply to all phases.

### 1. Preserve Financial Correctness

Any change that touches:

wallet balances

reserved funds

fund capture

fund release

booking guarantees

roll-forward logic

must be treated as high risk.

Before merging any such phase:

transaction boundaries must be reviewed

idempotency must be verified

audit log effects must be verified

no legacy booking path should silently skip wallet updates

### 2. Preserve Backward Compatibility Until Explicit Cutover

Do not remove old pool-based reads/writes until:

new schema is in place

new read model is live

migration adapters exist

legacy pages still render meaningful data

### 3. Prefer Additive Migrations First

For early phases:

add tables

add columns

add enums

add indexes

Do not make destructive schema changes until after the new runtime path is proven.

### 4. Keep Domain Boundaries Clear

Do not let new code recreate the old coupling.

Enforce these concepts:

`Demand` is not `Sitting`

`Pool` is not `Sitting`

`Booking` is not `PoolMembership`

`Fulfillment` is not `Attendance`

### 5. Validate With Typecheck and Schema Validation After Each Phase

Minimum validation after each phase:

`npx tsc --noEmit`

`npx prisma validate`

Where behavior changes, add targeted test coverage or verification scripts.

---

Phase 0: Pre-Refactor Baseline and Safety Nets

## 03 · 03 · 03 · Objective

Establish a safe baseline before structural changes begin.

## 04 · 04 · 04 · Scope

identify current production-critical flows

freeze baseline expectations

add missing observability where needed

## 05 · 05 · 05 · Prerequisites

current branch compiles

Prisma schema validates

known outstanding unrelated changes are understood and not reverted

## 06 · 06 · 06 · Checklist

### Repository and architecture review

Read `docs/plans/exam-pooling-refactor.md`

Read current exam and pooling source docs in `aerojet master/`

Confirm the current high-risk runtime entry points:

`app/student/actions.ts`

`app/api/applicant/exam-only/book-exam/route.ts`

`app/api/applicant/exam-only/join-pool/route.ts`

`lib/pools/join.ts`

`lib/pools/auto-pool.ts`

`lib/pools/group-booking.ts`

`lib/events/go-no-go.ts`

`app/api/cron/check-pools/route.ts`

### Baseline flow inventory

Document current path for standard pool join

Document current path for individual booking

Document current path for bundle booking

Document current path for group charter booking

Document current path for pool confirmation and fund capture

Document current path for pool failure and fund release

Document current path for attendance and exam record rendering

### Safety instrumentation

Ensure all booking/cancellation/payment paths write audit logs

Identify any path still mutating pool/bookings without shared helpers

Add TODO inventory in implementation notes if a path must be migrated later

### Baseline verification

Run `npx tsc --noEmit`

Run `npx prisma validate`

Capture a short baseline summary:

what works today

known broken assumptions

legacy behaviors to preserve temporarily

## 07 · 07 · 07 · Definition of Done

the team has a reliable map of the current booking/event/attendance flows

all high-risk entry points are identified before schema changes begin

---

Phase 1: Schema Foundation

## 08 · 08 · 08 · Objective

Introduce the structural models needed for the new demand/sitting/fulfillment architecture without yet changing core runtime behavior.

## 09 · 09 · 09 · Scope

additive schema changes

no major booking behavior rewrites yet

## 10 · 10 · 10 · Primary Files

`prisma/schema.prisma`

new migration SQL file(s)

any schema-related documentation updates

## 11 · 11 · 11 · Target Schema Changes

### Add new enums

Add `EventViabilityMode`

Add `SessionType`

Add `SittingStatus`

Add `SittingAssignmentStatus`

Add `BookingGuaranteeType`

Add `BookingDemandStatus`

### Extend `ExamEvent`

Add `minCandidateTarget`

Add `minSeatVolumeTarget`

Add `viabilityMode`

Add `isExaminerConfirmed`

Add `confirmedExaminerCount`

Add indexes if query patterns require them

### Extend `ExamPool`

Add `poolNumber`

Add `isPublicVisible`

Add `totalDemandSeats`

Add `guaranteedSeats`

Review whether `allowedModules` and `preSeedModules` remain sufficient during migration — still in use by `resolveStandardPoolForJoin()`, sufficient for current migration stage

### Add `Examiner`

Create new `Examiner` model

Link `Examiner.userId` to `User`

Add `isActive`

Add `maxParallelSittings`

Add indexes

### Add `ExamSitting`

Create `ExamSitting` model

Add relations to `ExamEvent`, `Examiner`, and `ExamComponent`

Add `dayNumber`

Add `sessionType`

Add `startTime`

Add `endTime`

Add `capacity`

Add `reservedSeats`

Add `confirmedSeats`

Add `status`

Add `venue`

Add indexes for:

`eventId`

`examinerId`

`examComponentId`

`dayNumber/sessionType`

`status`

### Add `ExamSittingAssignment`

Create `ExamSittingAssignment` model

Add relations to `ExamSitting`, `ExamBooking`, and `User`

Add `status`

Add `attendanceStatus`

Add `assignedAt`

Add `assignedBy`

Add uniqueness on `bookingId + sittingId`

Add indexes

### Extend `ExamBooking`

Add `guaranteeType` — exists as `BookingGuaranteeType @default(INDIVIDUAL_GUARANTEED)`

Add `demandStatus` — exists as `BookingDemandStatus @default(DEMAND_CAPTURED)`

Add `preferredSessionType` — exists as `SessionType?`

Add `guaranteedSeat` — exists as `Boolean @default(false)`

Add `executedAt` — exists as `DateTime?`

Add `rolloverFromBookingId` — exists as `String?`

Add `rolloverToEventId` — exists as `String?`

Review whether `examDate` remains meaningful during migration — still used as fallback date in student views

### Extend `ExamAttendance`

Add `sittingId`

Add relation to `ExamSitting`

Add index on `sittingId`

### Evolve fulfillment tracking

- [x] Decide whether to extend `BookingEntitlement` or add a new fulfillment model — **combination approach chosen**

Using combination:

`ExamBooking.demandStatus` + `executedAt` for per-module delivery state

`ExamBooking.result` for EXCUSED/ABSENT/PASS/FAIL

`BookingEntitlement` retained for resit accounting and bundle-level purchase tracking

`lib/exams/fulfillment.ts` as canonical derivation layer

## 12 · 12 · 12 · Migration Tasks

Create Prisma migration — all schema changes applied and validated

Create deployment-safe SQL artifact if needed — additive-only migrations

Validate no existing enum conflicts with the DB

Validate RLS and foreign-key compatibility

## 13 · 13 · 13 · Validation Gates

`npx prisma validate` ✓

`npx tsc --noEmit` ✓

migration file reviewed for additive-only safety

## 14 · 14 · 14 · Risks

enum drift between Prisma and database

migration ordering problems in environments with stale clients

introducing relations that break existing queries if required fields are made non-null too early

## 15 · 15 · 15 · Definition of Done

new schema structures exist

old runtime behavior still works

no production flow depends on new fields yet

---

Phase 2: Unified Demand Read Model

## 16 · 16 · 16 · Objective

Create a canonical read layer for event demand that includes all booking types and becomes the foundation for visibility and viability.

## 17 · 17 · 17 · Scope

read-only aggregation

no major booking write-path changes yet

## 18 · 18 · 18 · Primary Files

`lib/exams/demand.ts`

`app/student/exams/*`

`app/student/exam-bookings/*`

`app/staff/exams/*`

possibly public-facing exam-only informational routes

## 19 · 19 · 19 · Checklist

### Build canonical demand service

- [x] Create `lib/exams/demand.ts` — 276-line service with full DTOs

Define event demand DTOs for:

total seat demand — `EventDemandSnapshot.totals.bookingCount`

guaranteed seat demand — `EventDemandSnapshot.totals.guaranteedCount`

flexible seat demand — `EventDemandSnapshot.totals.flexibleCount`

module breakdown — `EventDemandModuleSummary[]`

pool breakdown — `EventDemandPoolSummary[]`

booking-type breakdown — `byBookingType[]`

institution/company breakdown if available — deferred, not yet needed by downstream consumers

### Aggregate all booking types

Include `POOL` bookings — derived via `deriveGuaranteeType()`

Include `INDIVIDUAL` bookings

Include `GROUP_CHARTER` / company demand

Include `TWIN_PACK` and `FOUR_PACK` per-module bookings

Include resit seat demand where it contributes to event demand

### Define counting rules

Decide whether demand is counted by:

candidate seats — `bookingCount`

module seats — `EventDemandModuleSummary.bookingCount`

guaranteed seats — `guaranteedCount`

paid seats — `paidSeatCount`

Ensure event viability can consume the same aggregated output later — `viability.ts` reads the same data

### Update student views

- [x] Refactor `AvailablePoolsTab` to show demand-aware state — shows pool member counts and demand context

Add visible distinction between:

public demand — pool member count shown

candidate's own booking status — shown via membership status badge

guaranteed vs flexible booking — shown in MyBookingsTab via fulfillment state

Ensure counts no longer imply only standard pools matter

### Update staff views

Refactor staff events tab to show:

total seat demand — rendered from `getEventDemandSnapshot()`

guaranteed demand — shown in demand summary card

distinct module demand — module list rendered

pool composition — pool cards with member counts

Ensure staff can inspect weak pools in the context of total event demand

### Public visibility design

Decide which parts of demand are visible to registered modular/exam-only users — pool member counts and available capacity

Exclude sensitive personal/company data — no PII in demand snapshots

Include enough signal to motivate booking behavior — seat availability shown

## 20 · 20 · 20 · Validation Gates

Typecheck passes

Staff event screens render with unified demand

Student available-pools view reflects total demand correctly

No booking mutation path has changed yet

## 21 · 21 · 21 · Risks

double-counting the same demand via both booking and membership relations

misclassifying guaranteed vs flexible bookings

confusing users if pool counts and event counts are shown without distinction

## 22 · 22 · 22 · Definition of Done

one canonical demand read model exists

UI surfaces can show real demand across booking types

downstream phases can use demand service without re-querying ad hoc

---

Phase 3: Rolling Pool Assignment Rewrite

## 23 · 23 · 23 · Objective

Replace hard-reject pool assignment with rolling, same-module-first pool routing.

## 24 · 24 · 24 · Scope

pool assignment logic

write-path updates for standard, applicant, and bundle booking flows

## 25 · 25 · 25 · Primary Files

`lib/pools/assignment.ts`

`lib/pools/join.ts`

`lib/pools/validation.ts`

`lib/pools/auto-pool.ts`

`app/student/actions.ts`

`app/api/applicant/exam-only/book-exam/route.ts`

`app/api/applicant/exam-only/join-pool/route.ts`

## 26 · 26 · 26 · Checklist

### Create assignment service

- [x] Create `lib/pools/assignment.ts` — 180-line service with `resolveStandardPoolForJoin()`

Implement pool search strategy:

same module, open, capacity available — `sameModulePool` path

else earliest open pool with `&amp;amp;lt;4` distinct modules and capacity — `openModuleSlotPool` path

else create next pool — `createOverflowPool()` auto-creates with label/day/slot

Support explicit event scoping — scoped by `eventId` parameter

Support standard pool creation when needed — `createOverflowPool()`

### Remove hard rejection on 5th module

Refactor `lib/pools/validation.ts` — no longer rejects on module count

Refactor `lib/pools/join.ts` — calls `resolveStandardPoolForJoin()` for routing

Ensure 5th distinct module routes to another pool instead of failing outright — overflow pool created

### Preserve capacity rules

Still enforce max 28 seats per pool — `POOL_MAX_CANDIDATES` constant

Still enforce max 4 distinct modules per pool — `MODULE_DIVERSITY_CAP` constant

Still prevent duplicate same-module-in-event joins for the same user where required

### Update applicant booking path

Refactor `app/api/applicant/exam-only/book-exam/route.ts` — uses shared assignment

Stop selecting the “first available pool” blindly — uses `resolveStandardPoolForJoin()`

Use shared assignment service

### Update student booking path

Refactor student join actions to use shared assignment service — `lib/enrollment/exams.ts` calls `resolveStandardPoolForJoin()`

Remove duplicated legacy pool creation rules where possible

### Update bundle placement

Ensure each bundle module is assigned independently — each module calls `resolveStandardPoolForJoin()` separately

Allow modules in the same bundle to land in different pools if required

Keep all booking and wallet logic atomic — wrapped in `$transaction`

### Legacy compatibility

Ensure old pool labels and timing metadata are still populated sufficiently for existing screens — `createOverflowPool()` sets label/day/slot

If pool auto-creation relies on standard A/B/C/D assumptions, keep them functional during this phase — `getPoolLabel()` generates A-Z labels

## 27 · 27 · 27 · Validation Gates

Typecheck passes

Joining a 5th distinct module routes to another pool instead of failing

Bundles can split across pools without ledger corruption

No pool exceeds 28 seats

No pool exceeds 4 distinct modules

## 28 · 28 · 28 · Risks

race conditions during pool creation or assignment

accidental duplicate pool creation under concurrent demand

wallet funds being reserved before assignment failure without cleanup

## 29 · 29 · 29 · Definition of Done

pool assignment follows rolling overflow rules

same-module clustering is favored

all main booking entry points share consistent assignment logic

---

Phase 4: Event-Level Viability and Go/No-Go Refactor

## 30 · 30 · 30 · Objective

Replace pool-centric failure logic with event-centric viability logic that respects total demand, guaranteed bookings, and examiner economics.

## 31 · 31 · 31 · Scope

event viability service

cron behavior

staff decision surfaces

## 32 · 32 · 32 · Primary Files

`lib/exams/viability.ts` new

`lib/events/go-no-go.ts`

`app/api/cron/check-pools/route.ts`

`app/api/cron/check-events/route.ts`

`app/staff/_components/GoNoGoMeter.tsx`

## 33 · 33 · 33 · Checklist

### Create viability service

- [x] Create `lib/exams/viability.ts` — 185-line service with `evaluateEventViability()`

Implement viability evaluation using:

total paid seats — `totalPaidSeats`

total guaranteed seats — `totalGuaranteedSeats`

total revenue — `totalConfirmedRevenue`

pool distribution — `poolsMeetingThreshold` / `poolsBelowThreshold`

manual override — `FORCE_GO` / `FORCE_NO_GO` from `overrideStatus`

Support threshold combinations described in business docs — `CANDIDATE_COUNT`, `SEAT_VOLUME`, `REVENUE`, `HYBRID`

### Refactor existing Go/No-Go code

Update `lib/events/go-no-go.ts` — 310-line service calling `evaluateEventViability()`

Remove assumption that every pool below threshold forces failure — weak pools allowed when event is viable

Distinguish:

event viable — `GO`

pool strong — pools meeting threshold

pool weak but can still run — `GO_WITH_UNDERFILLED_SITTINGS`

event not viable — `NO_GO`

### Refactor cron behavior

Update `check-pools` cron to stop auto-failing all weak pools in isolation — now calls `evaluateGoNoGo()` per event

Ensure event-level viability is evaluated before pool failure/release actions — `executeGo()`/`executeNoGo()` called based on event decision

Preserve redistribution behavior only where it still makes sense — auto-pool redistribution runs first

### Define new outcomes clearly

`GO`

`NO_GO`

`POSTPONE` — `executePostponement()` with date shift

`GO_WITH_UNDERFILLED_SITTINGS`

`NEEDS_REVIEW`

### Staff UI updates

Update Go/No-Go meter to reflect event-level viability — `GoNoGoMeter.tsx` exists

Stop presenting pool-only revenue target as if it is the full truth — event-level metrics shown

Show underfilled but still serviceable demand — `GO_WITH_UNDERFILLED_SITTINGS` surfaced

## 34 · 34 · 34 · Validation Gates

Typecheck passes

Event-level viability can succeed even if one pool is weak

Weak pool is not auto-failed when event is already viable

Funds are not prematurely released for guaranteed demand

## 35 · 35 · 35 · Risks

legacy assumptions in cron jobs may still trigger incorrect state transitions

staff UI may show contradictory statuses if pool and event states are not carefully coordinated

## 36 · 36 · 36 · Definition of Done

event viability is computed from total demand

pool failure is no longer isolated from event economics

cron logic respects guaranteed commitments

---

Phase 5: Sitting Scheduler

## 37 · 37 · 37 · Objective

Introduce real scheduled exam sittings and assign bookings into them according to module clustering, candidate constraints, and examiner availability.

## 38 · 38 · 38 · Scope

new scheduling layer

no full pool-time deprecation yet, but sitting becomes the emerging source of truth

## 39 · 39 · 39 · Primary Files

`lib/exams/scheduler.ts` new

new sitting-related API/actions as needed

staff exam scheduling UI files

## 40 · 40 · 40 · Checklist

### Create scheduler service

Create `lib/exams/scheduler.ts`

Accept unified demand input from `lib/exams/demand.ts` — `scheduleEventSittingsFromDemand()` added

Create sitting generation algorithm

### Sitting generation rules

Generate sittings by module demand

Prefer same-module clustering

Support multiple days and sessions

Respect capacity 28 per sitting by default

Allow spare capacity in sittings when justified

### Candidate assignment rules

No overlapping sittings for same user

Respect max daily exam count

Respect module duration and session timing — `ExamComponent.duration` now drives window length

Place guaranteed bookings before flexible pool demand

### Examiner assignment rules

One examiner for now

Prevent same-examiner overlap

Design for future parallel examiner assignments — `getExaminerForSlot()` respects `maxParallelSittings`

### Staff scheduling interface

Add sitting planner to staff exams area

Allow viewing generated sittings

Allow manual adjustments — `PATCH /api/staff/exam-sittings/[id]` supports day/session/capacity/venue/status/examiner

Show warnings for:

candidate conflicts

examiner conflicts

spare seats

unscheduled guaranteed demand

Implemented via `detectSchedulingConflicts()` + `SchedulingWarningsPanel` component

### Transitional compatibility

Ensure existing pool pages can still point to pools while sittings begin to exist

Add links from pool/member views to assigned sittings where available

## 41 · 41 · 41 · Validation Gates

Typecheck passes

Scheduler can build valid sittings for one event — algorithm verified structurally

No examiner overlap — `getExaminerForSlot()` + `detectSchedulingConflicts()` enforces this

No candidate overlap — `canUseSlot()` + conflict detection enforces this

Guaranteed demand is placed first — `sortCandidates()` sorts guaranteed-first

## 42 · 42 · 42 · Risks

scheduling complexity can explode if built directly inside UI routes

candidate/day-limit logic may be underspecified if module duration data is incomplete

generated sittings can confuse legacy UI if not surfaced carefully

## 43 · 43 · 43 · Definition of Done

real sitting records exist

bookings can be assigned to actual scheduled delivery slots

sitting-level planning is operational for staff

---

Phase 6: Guaranteed Fulfillment and Roll-Forward

## 44 · 44 · 44 · Objective

Ensure paid demand, especially bundles and individuals, is fulfilled correctly across event failure, postponement, and partial execution.

## 45 · 45 · 45 · Scope

fulfillment tracking

roll-forward logic

guarantee preservation

## 46 · 46 · 46 · Primary Files

`lib/exams/rollforward.ts` new

`lib/pools/bundles.ts`

`app/student/actions.ts`

`app/api/applicant/exam-only/book-exam/route.ts`

any entitlement-related models/services

## 47 · 47 · 47 · Checklist

### Model guarantee fulfillment

Finalize whether fulfillment is tracked on:

extended `BookingEntitlement`

new fulfillment model

or a combination

### Implement roll-forward service

Create `lib/exams/rollforward.ts`

Identify all paid module attempts not executed in the current window

Roll them into next event/window

Preserve price/payment linkage

Preserve booking group linkage where appropriate

### Bundle-specific rules

One module executed, another not:

mark one as executed

mark the other as rolled forward

Do not require repurchase of already-paid bundle module

### Individual and company rules

Individual guaranteed seats roll forward if event is postponed or module not delivered — `rollForwardPostponedBookingsForEvent()` added

Company/group-backed demand is preserved under contract-backed rules — `preserveCompanyGuaranteedDemand()` added

### UI status propagation

Student portal should show:

executed

scheduled

postponed

rolled forward

pending fulfillment

excused (pending rebook)

## 48 · 48 · 48 · Validation Gates

Typecheck passes

Paid bundle modules are never lost on partial execution — `hasMixedBookingGroupFulfillment()` enforces visibility

Rolled-forward demand remains visible and owed — `deriveBookingFulfillmentState()` derives from `demandStatus`/`rolloverToEventId`

No double-consumption of a bundle seat — `checkDoubleConsumptionGuard()` prevents duplicate clones

## 49 · 49 · 49 · Risks

accidental duplicate booking creation in next window

confusing legacy status fields if demand and payment state diverge

mismatch between wallet ledger and fulfillment status

## 50 · 50 · 50 · Definition of Done

guaranteed paid demand survives weak pools and postponements correctly

bundle modules are fulfilled independently

---

Phase 7: Attendance and Exam Records Migration

## 51 · 51 · 51 · Objective

Make attendance and exam history reflect real scheduled sittings rather than only pool membership/booking state.

## 52 · 52 · 52 · Scope

sitting-aware attendance

sitting-aware record rendering

## 53 · 53 · 53 · Primary Files

`lib/exams/attendance.ts`

`app/api/staff/exam-attendance/route.ts`

`app/api/admin/exams/mark-no-show/route.ts`

student/staff exam history pages

## 54 · 54 · 54 · Checklist

### Attendance writes

Update attendance write helper to use `sittingId` where available

Continue supporting fallback booking/membership paths during migration

### Attendance UI

Staff can mark attendance per sitting assignment

Student portal shows per-module sitting attendance

Full-time class-linked candidates retain optional `classId` linkage

### Exam records rendering

Student history merges:

results

bookings

attendance

rolled-forward attempts

Staff records view does the same without inventing misleading statuses

### No-show/excused handling

No-show updates sitting assignment and booking correctly

Excused status does not silently consume fulfillment incorrectly — EXCUSED now keeps `demandStatus` as-is, no cancellation stamp, no `EXECUTED` flag

## 55 · 55 · 55 · Validation Gates

- [x] Typecheck passes

Attendance works for:

pool candidates — membership-based path still supported

individual candidates — booking-based path with optional sitting

bundle-derived candidates — booking path with `bookingGroupRef` propagation

full-time class-linked candidates — `classId` auto-resolved from enrollment type

## 56 · 56 · 56 · Implementation Status Snapshot

`lib/exams/attendance.ts` now accepts optional `sittingId`, updates `ExamAttendance.sittingId`, and synchronizes `ExamSittingAssignment` attendance state when a sitting-backed assignment exists.

EXCUSED attendance no longer stamps `demandStatus=EXECUTED` or sets cancellation fields — the seat remains owed and the candidate can be rebooked.

ABSENT attendance correctly sets `status=NO_SHOW` with cancellation fields.

PRESENT attendance sets `demandStatus=EXECUTED` and `executedAt`.

`lib/exams/fulfillment.ts` now exposes `EXCUSED_PENDING_REBOOK` as a distinct fulfillment state, and `fulfillmentStateLabel()` provides UI-friendly labels.

`lib/exams/scheduler.ts` now uses `ExamComponent.duration` for accurate session windows, picks the least-loaded examiner via `getExaminerForSlot()` (respecting `maxParallelSittings`), and exposes `detectSchedulingConflicts()` for the staff warning panel.

`scheduleEventSittingsFromDemand()` accepts a pre-fetched `EventDemandSnapshot` and surfaces unscheduled guaranteed modules.

`app/api/staff/exam-sittings/[id]/route.ts` provides `GET` + `PATCH` for manual sitting adjustments.

`app/api/staff/exam-sittings/conflicts/route.ts` exposes conflict detection for the `SchedulingWarningsPanel`.

`lib/exams/rollforward.ts` now includes `rollForwardPostponedBookingsForEvent()` for individual postponement and `preserveCompanyGuaranteedDemand()` for GROUP_CHARTER contract-backed demand.

`checkDoubleConsumptionGuard()` prevents duplicate roll-forward clones in the same target event.

Student portal now surfaces EXCUSED as a distinct visual status.

Phases 5, 6, 7, and 8 are structurally complete.

`lib/exams/resits.ts` provides spare capacity detection, resit candidate discovery, and proposal-based backfill execution with candidate-overlap prevention.

Remaining work is Phase 9 (legacy cleanup).

## 57 · 57 · 57 · Risks

duplicate attendance rows during mixed-mode migration

stale record aggregation showing attendance without correct sitting context

## 58 · 58 · 58 · Definition of Done

- attendance and exam records reflect actual module sittings accurately

---

Phase 8: Resit Backfill and Spare Capacity Utilization

## 59 · 59 · 59 · Objective

Use spare sitting capacity intelligently for resits and late demand once the event is already viable.

## 60 · 60 · 60 · Scope

resit allocation

spare seat utilization

## 61 · 61 · 61 · Primary Files

`lib/exams/resits.ts`

sitting scheduler

staff scheduling views

resit booking flows

## 62 · 62 · 62 · Checklist

### Identify spare capacity

Detect viable sittings with unused seats — `detectSpareCapacity()` in `lib/exams/resits.ts`

Classify which spare seats are eligible for backfill — only non-cancelled sittings with `spareSeats &amp;amp;gt; 0`

### Resit matching

Match failed modules to spare same-module capacity first — `generateResitBackfillProposals()` prefers same-module

Prevent candidate overlap — `userSlotSet` and `proposedUserSlots` track day/session conflicts

Respect guarantee and timing rules — guaranteed demand placed first by scheduler, resits fill remaining capacity

### Staff control

Allow staff to approve or assign resit backfill — `GET /api/staff/resit-backfill` returns dry-run proposals, `POST` executes approved ones

Show warnings when resit assignment could affect schedule quality — warnings array in proposal result

`ResitBackfillPanel` UI component wired into staff event page

### Record correctness

- [x] Ensure resit attendance and result updates flow into exam records correctly — `executeResitBackfill()` creates `ExamSittingAssignment` and sets `demandStatus = SCHEDULED`

## 63 · 63 · 63 · Validation Gates

Typecheck passes

Spare seats can be backfilled without corrupting scheduling — idempotency guard prevents duplicates

Resits update exam history correctly — sitting assignments link to bookings

## 64 · 64 · 64 · Risks

overscheduling same candidate

backfilling incompatible modules into unsuitable sittings

## 65 · 65 · 65 · Definition of Done

- spare viable capacity can be monetized and tracked cleanly

---

Phase 9: Legacy Pool-Time Deprecation and Cleanup

## 66 · 66 · 66 · Objective

Finalize the transition away from pool time as a source of truth and remove or isolate obsolete behaviors.

## 67 · 67 · 67 · Scope

final cleanup

legacy path retirement

## 68 · 68 · 68 · Primary Files

all pool-time-dependent surfaces

all old event/pool cron assumptions

all legacy adapters

## 69 · 69 · 69 · Checklist

### Audit legacy timing usage

Find all reads of:

`ExamPool.examDate` — 42 references across 18 files (display, email, pricing, attendance fallback)

`ExamPool.examStartTime` — 6 references (join overlap check, applicant display, email)

`ExamPool.examEndTime` — 6 references (join overlap check, applicant display, email)

`ExamPool.dayNumber` — 5 references (display labels, pool sort)

`ExamPool.timeSlot` — 8 references (display labels, student/staff views)

Determine which are still needed for compatibility vs which must switch to `ExamSitting` — all are display-only or advisory; critical scheduling logic now uses `ExamSitting`

### Switch truth source

Move student scheduling displays to `ExamSitting` — `MyBookingsTab` uses sitting assignments where available, pool timing as fallback

Move staff operational scheduling displays to `ExamSitting` — event page shows sittings table, scheduling warnings, and resit backfill

Keep pool timing only as advisory or remove from critical paths — pool timing is display-only; `ExamSitting` is the scheduling truth source

### Retire obsolete logic

Remove old pool-centric assumptions from cron — fully done: auto-pool redistribution removed.

Remove duplicate assignment logic — obsolete auto-pool code deleted.

Remove dead compatibility code once all routes have migrated — obsolete API routes and UI buttons deleted.

## 70 · 70 · 70 · Validation Gates

Typecheck passes

No critical user-facing schedule still depends on pool time alone — all scheduling uses `ExamSitting`

Legacy compatibility code is documented or removed — documented in this audit

## 71 · 71 · 71 · Risks

hidden legacy pages may still rely on pool timing fields

scheduled/attendance pages may regress if one old path survives unnoticed

## 72 · 72 · 72 · Definition of Done

the system’s operational timing truth is sitting-based

pool-time-as-final-schedule is no longer a runtime assumption

---

Cross-Phase Test and Verification Checklist
Use this after each major milestone.
## 73 · 73 · 73 · Wallet and Ledger

wallet top-up approved by admin can fund course purchase

wallet top-up approved by admin can fund pool booking

reserve/capture/release flows remain balanced

cancellations do not corrupt balances

## 74 · 74 · 74 · Booking Types

pool booking works

individual booking works

group/company booking works

bundle booking works

resit booking works

## 75 · 75 · 75 · Demand

demand reflects all booking types

staff demand views match student-facing counts

## 76 · 76 · 76 · Viability

event can remain viable with one weak pool

weak pool is not auto-failed when examiner trip is justified

## 77 · 77 · 77 · Scheduling

same candidate cannot be double-booked

one examiner cannot be double-booked

module clustering is preferred

overflow pools/sittings are created correctly

## 78 · 78 · 78 · Attendance and Results

present/absent/excused writes update the correct records

no-show handling is correct

exam records display accurately in student and staff portals

---

Suggested Agent Work Breakdown
If multiple agents are used, split work by write scope.
### Agent A: Schema and migrations

`prisma/schema.prisma`

migration SQL

### Agent B: Demand and viability read model

`lib/exams/demand.ts`

`lib/exams/viability.ts`

read-only UI wiring

### Agent C: Pool assignment and booking writes

`lib/pools/assignment.ts`

`lib/pools/join.ts`

applicant/student booking entry points

### Agent D: Scheduler and sitting models

`lib/exams/scheduler.ts`

staff scheduling UI

### Agent E: Attendance and fulfillment

`lib/exams/attendance.ts`

roll-forward services

exam record rendering

Do not assign overlapping write scopes unless a merge plan is explicit.

---

Final Stop Condition
The refactor is complete only when the system can correctly model:
public demand across all booking types

rolling pool creation and overflow

event-level viability

guaranteed individual and bundle fulfillment

real scheduled sittings

multi-module candidates across multi-day windows

sitting-aware attendance and records

future support for multiple examiners

Until those are true, the refactor should be treated as in progress even if the current pool UI appears functional.

On this page
[Purpose](#purpose)
[Global Execution Rules](#global-execution-rules)
[1. Preserve Financial Correctness](#1-preserve-financial-correctness)
[2. Preserve Backward Compatibility Until Explicit Cutover](#2-preserve-backward-compatibility-until-explicit-cutover)
[3. Prefer Additive Migrations First](#3-prefer-additive-migrations-first)
[4. Keep Domain Boundaries Clear](#4-keep-domain-boundaries-clear)
[5. Validate With Typecheck and Schema Validation After Each Phase](#5-validate-with-typecheck-and-schema-validation-after-each-phase)
[Objective](#objective)
[Scope](#scope)
[Prerequisites](#prerequisites)
[Checklist](#checklist)
[Repository and architecture review](#repository-and-architecture-review)
[Baseline flow inventory](#baseline-flow-inventory)
[Safety instrumentation](#safety-instrumentation)
[Baseline verification](#baseline-verification)
[Definition of Done](#definition-of-done)
[Objective](#objective)
[Scope](#scope)
[Primary Files](#primary-files)
[Target Schema Changes](#target-schema-changes)
[Add new enums](#add-new-enums)
[Extend `ExamEvent](#extend-examevent) [Extend `ExamPool](#extend-exampool)
[Add `Examiner](#add-examiner) [Add `ExamSitting](#add-examsitting)
[Add `ExamSittingAssignment](#add-examsittingassignment) [Extend `ExamBooking](#extend-exambooking)
[Extend `ExamAttendance](#extend-examattendance)
[Evolve fulfillment tracking](#evolve-fulfillment-tracking)
[Migration Tasks](#migration-tasks)
[Validation Gates](#validation-gates)
[Risks](#risks)
[Definition of Done](#definition-of-done)
[Objective](#objective)
[Scope](#scope)
[Primary Files](#primary-files)
[Checklist](#checklist)
[Build canonical demand service](#build-canonical-demand-service)
[Aggregate all booking types](#aggregate-all-booking-types)
[Define counting rules](#define-counting-rules)
[Update student views](#update-student-views)
[Update staff views](#update-staff-views)
[Public visibility design](#public-visibility-design)
[Validation Gates](#validation-gates)
[Risks](#risks)
[Definition of Done](#definition-of-done)
[Objective](#objective)
[Scope](#scope)
[Primary Files](#primary-files)
[Checklist](#checklist)
[Create assignment service](#create-assignment-service)
[Remove hard rejection on 5th module](#remove-hard-rejection-on-5th-module)
[Preserve capacity rules](#preserve-capacity-rules)
[Update applicant booking path](#update-applicant-booking-path)
[Update student booking path](#update-student-booking-path)
[Update bundle placement](#update-bundle-placement)
[Legacy compatibility](#legacy-compatibility)
[Validation Gates](#validation-gates)
[Risks](#risks)
[Definition of Done](#definition-of-done)
[Objective](#objective)
[Scope](#scope)
[Primary Files](#primary-files)
[Checklist](#checklist)
[Create viability service](#create-viability-service)
[Refactor existing Go/No-Go code](#refactor-existing-gono-go-code)
[Refactor cron behavior](#refactor-cron-behavior)
[Define new outcomes clearly](#define-new-outcomes-clearly)
[Staff UI updates](#staff-ui-updates)
[Validation Gates](#validation-gates)
[Risks](#risks)
[Definition of Done](#definition-of-done)
[Objective](#objective)
[Scope](#scope)
[Primary Files](#primary-files)
[Checklist](#checklist)
[Create scheduler service](#create-scheduler-service)
[Sitting generation rules](#sitting-generation-rules)
[Candidate assignment rules](#candidate-assignment-rules)
[Examiner assignment rules](#examiner-assignment-rules)
[Staff scheduling interface](#staff-scheduling-interface)
[Transitional compatibility](#transitional-compatibility)
[Validation Gates](#validation-gates)
[Risks](#risks)
[Definition of Done](#definition-of-done)
[Objective](#objective)
[Scope](#scope)
[Primary Files](#primary-files)
[Checklist](#checklist)
[Model guarantee fulfillment](#model-guarantee-fulfillment)
[Implement roll-forward service](#implement-roll-forward-service)
[Bundle-specific rules](#bundle-specific-rules)
[Individual and company rules](#individual-and-company-rules)
[UI status propagation](#ui-status-propagation)
[Validation Gates](#validation-gates)
[Risks](#risks)
[Definition of Done](#definition-of-done)
[Objective](#objective)
[Scope](#scope)
[Primary Files](#primary-files)
[Checklist](#checklist)
[Attendance writes](#attendance-writes)
[Attendance UI](#attendance-ui)
[Exam records rendering](#exam-records-rendering)
[No-show/excused handling](#no-showexcused-handling)
[Validation Gates](#validation-gates)
[Implementation Status Snapshot](#implementation-status-snapshot)
[Risks](#risks)
[Definition of Done](#definition-of-done)
[Objective](#objective)
[Scope](#scope)
[Primary Files](#primary-files)
[Checklist](#checklist)
[Identify spare capacity](#identify-spare-capacity)
[Resit matching](#resit-matching)
[Staff control](#staff-control)
[Record correctness](#record-correctness)
[Validation Gates](#validation-gates)
[Risks](#risks)
[Definition of Done](#definition-of-done)
[Objective](#objective)
[Scope](#scope)
[Primary Files](#primary-files)
[Checklist](#checklist)
[Audit legacy timing usage](#audit-legacy-timing-usage)
[Switch truth source](#switch-truth-source)
[Retire obsolete logic](#retire-obsolete-logic)
[Validation Gates](#validation-gates)
[Risks](#risks)
[Definition of Done](#definition-of-done)
[Wallet and Ledger](#wallet-and-ledger)
[Booking Types](#booking-types)
[Demand](#demand)
[Viability](#viability)
[Scheduling](#scheduling)
[Attendance and Results](#attendance-and-results)
[Agent A: Schema and migrations](#agent-a-schema-and-migrations)
[Agent B: Demand and viability read model](#agent-b-demand-and-viability-read-model)
[Agent C: Pool assignment and booking writes](#agent-c-pool-assignment-and-booking-writes)
[Agent D: Scheduler and sitting models](#agent-d-scheduler-and-sitting-models)
[Agent E: Attendance and fulfillment](#agent-e-attendance-and-fulfillment)
On this page
[01 · Purpose](#01-purpose)
[02 · Global Execution Rules](#02-global-execution-rules)
[1. Preserve Financial Correctness](#1-preserve-financial-correctness)
[2. Preserve Backward Compatibility Until Explicit Cutover](#2-preserve-backward-compatibility-until-explicit-cutover)
[3. Prefer Additive Migrations First](#3-prefer-additive-migrations-first)
[4. Keep Domain Boundaries Clear](#4-keep-domain-boundaries-clear)
[5. Validate With Typecheck and Schema Validation After Each Phase](#5-validate-with-typecheck-and-schema-validation-after-each-phase)
[03 · Objective](#03-objective)
[04 · Scope](#04-scope)
[05 · Prerequisites](#05-prerequisites)
[06 · Checklist](#06-checklist)
[Repository and architecture review](#repository-and-architecture-review)
[Baseline flow inventory](#baseline-flow-inventory)
[Safety instrumentation](#safety-instrumentation)
[Baseline verification](#baseline-verification)
[07 · Definition of Done](#07-definition-of-done)
[08 · Objective](#08-objective)
[09 · Scope](#09-scope)
[10 · Primary Files](#10-primary-files)
[11 · Target Schema Changes](#11-target-schema-changes)
[Add new enums](#add-new-enums)
[Extend `ExamEvent](#extend-examevent) [Extend `ExamPool](#extend-exampool)
[Add `Examiner](#add-examiner) [Add `ExamSitting](#add-examsitting)
[Add `ExamSittingAssignment](#add-examsittingassignment) [Extend `ExamBooking](#extend-exambooking)
[Extend `ExamAttendance](#extend-examattendance)
[Evolve fulfillment tracking](#evolve-fulfillment-tracking)
[12 · Migration Tasks](#12-migration-tasks)
[13 · Validation Gates](#13-validation-gates)
[14 · Risks](#14-risks)
[15 · Definition of Done](#15-definition-of-done)
[16 · Objective](#16-objective)
[17 · Scope](#17-scope)
[18 · Primary Files](#18-primary-files)
[19 · Checklist](#19-checklist)
[Build canonical demand service](#build-canonical-demand-service)
[Aggregate all booking types](#aggregate-all-booking-types)
[Define counting rules](#define-counting-rules)
[Update student views](#update-student-views)
[Update staff views](#update-staff-views)
[Public visibility design](#public-visibility-design)
[20 · Validation Gates](#20-validation-gates)
[21 · Risks](#21-risks)
[22 · Definition of Done](#22-definition-of-done)
[23 · Objective](#23-objective)
[24 · Scope](#24-scope)
[25 · Primary Files](#25-primary-files)
[26 · Checklist](#26-checklist)
[Create assignment service](#create-assignment-service)
[Remove hard rejection on 5th module](#remove-hard-rejection-on-5th-module)
[Preserve capacity rules](#preserve-capacity-rules)
[Update applicant booking path](#update-applicant-booking-path)
[Update student booking path](#update-student-booking-path)
[Update bundle placement](#update-bundle-placement)
[Legacy compatibility](#legacy-compatibility)
[27 · Validation Gates](#27-validation-gates)
[28 · Risks](#28-risks)
[29 · Definition of Done](#29-definition-of-done)
[30 · Objective](#30-objective)
[31 · Scope](#31-scope)
[32 · Primary Files](#32-primary-files)
[33 · Checklist](#33-checklist)
[Create viability service](#create-viability-service)
[Refactor existing Go/No-Go code](#refactor-existing-gono-go-code)
[Refactor cron behavior](#refactor-cron-behavior)
[Define new outcomes clearly](#define-new-outcomes-clearly)
[Staff UI updates](#staff-ui-updates)
[34 · Validation Gates](#34-validation-gates)
[35 · Risks](#35-risks)
[36 · Definition of Done](#36-definition-of-done)
[37 · Objective](#37-objective)
[38 · Scope](#38-scope)
[39 · Primary Files](#39-primary-files)
[40 · Checklist](#40-checklist)
[Create scheduler service](#create-scheduler-service)
[Sitting generation rules](#sitting-generation-rules)
[Candidate assignment rules](#candidate-assignment-rules)
[Examiner assignment rules](#examiner-assignment-rules)
[Staff scheduling interface](#staff-scheduling-interface)
[Transitional compatibility](#transitional-compatibility)
[41 · Validation Gates](#41-validation-gates)
[42 · Risks](#42-risks)
[43 · Definition of Done](#43-definition-of-done)
[44 · Objective](#44-objective)
[45 · Scope](#45-scope)
[46 · Primary Files](#46-primary-files)
[47 · Checklist](#47-checklist)
[Model guarantee fulfillment](#model-guarantee-fulfillment)
[Implement roll-forward service](#implement-roll-forward-service)
[Bundle-specific rules](#bundle-specific-rules)
[Individual and company rules](#individual-and-company-rules)
[UI status propagation](#ui-status-propagation)
[48 · Validation Gates](#48-validation-gates)
[49 · Risks](#49-risks)
[50 · Definition of Done](#50-definition-of-done)
[51 · Objective](#51-objective)
[52 · Scope](#52-scope)
[53 · Primary Files](#53-primary-files)
[54 · Checklist](#54-checklist)
[Attendance writes](#attendance-writes)
[Attendance UI](#attendance-ui)
[Exam records rendering](#exam-records-rendering)
[No-show/excused handling](#no-showexcused-handling)
[55 · Validation Gates](#55-validation-gates)
[56 · Implementation Status Snapshot](#56-implementation-status-snapshot)
[57 · Risks](#57-risks)
[58 · Definition of Done](#58-definition-of-done)
[59 · Objective](#59-objective)
[60 · Scope](#60-scope)
[61 · Primary Files](#61-primary-files)
[62 · Checklist](#62-checklist)
[Identify spare capacity](#identify-spare-capacity)
[Resit matching](#resit-matching)
[Staff control](#staff-control)
[Record correctness](#record-correctness)
[63 · Validation Gates](#63-validation-gates)
[64 · Risks](#64-risks)
[65 · Definition of Done](#65-definition-of-done)
[66 · Objective](#66-objective)
[67 · Scope](#67-scope)
[68 · Primary Files](#68-primary-files)
[69 · Checklist](#69-checklist)
[Audit legacy timing usage](#audit-legacy-timing-usage)
[Switch truth source](#switch-truth-source)
[Retire obsolete logic](#retire-obsolete-logic)
[70 · Validation Gates](#70-validation-gates)
[71 · Risks](#71-risks)
[72 · Definition of Done](#72-definition-of-done)
[73 · Wallet and Ledger](#73-wallet-and-ledger)
[74 · Booking Types](#74-booking-types)
[75 · Demand](#75-demand)
[76 · Viability](#76-viability)
[77 · Scheduling](#77-scheduling)
[78 · Attendance and Results](#78-attendance-and-results)
[Agent A: Schema and migrations](#agent-a-schema-and-migrations)
[Agent B: Demand and viability read model](#agent-b-demand-and-viability-read-model)
[Agent C: Pool assignment and booking writes](#agent-c-pool-assignment-and-booking-writes)
[Agent D: Scheduler and sitting models](#agent-d-scheduler-and-sitting-models)
[Agent E: Attendance and fulfillment](#agent-e-attendance-and-fulfillment)

  On this page
  [01 · 01 · Purpose](#01-01-purpose)
    [02 · 02 · Global Execution Rules](#02-02-global-execution-rules)
    [1. Preserve Financial Correctness](#1-preserve-financial-correctness)
    [2. Preserve Backward Compatibility Until Explicit Cutover](#2-preserve-backward-compatibility-until-explicit-cutover)
    [3. Prefer Additive Migrations First](#3-prefer-additive-migrations-first)
    [4. Keep Domain Boundaries Clear](#4-keep-domain-boundaries-clear)
    [5. Validate With Typecheck and Schema Validation After Each Phase](#5-validate-with-typecheck-and-schema-validation-after-each-phase)
    [03 · 03 · Objective](#03-03-objective)
    [04 · 04 · Scope](#04-04-scope)
    [05 · 05 · Prerequisites](#05-05-prerequisites)
    [06 · 06 · Checklist](#06-06-checklist)
    [Repository and architecture review](#repository-and-architecture-review)
    [Baseline flow inventory](#baseline-flow-inventory)
    [Safety instrumentation](#safety-instrumentation)
    [Baseline verification](#baseline-verification)
    [07 · 07 · Definition of Done](#07-07-definition-of-done)
    [08 · 08 · Objective](#08-08-objective)
    [09 · 09 · Scope](#09-09-scope)
    [10 · 10 · Primary Files](#10-10-primary-files)
    [11 · 11 · Target Schema Changes](#11-11-target-schema-changes)
    [Add new enums](#add-new-enums)
    [Extend `ExamEvent](#extend-examevent)
    [Extend `ExamPool](#extend-exampool)
    [Add `Examiner](#add-examiner)
    [Add `ExamSitting](#add-examsitting)
    [Add `ExamSittingAssignment](#add-examsittingassignment)
    [Extend `ExamBooking](#extend-exambooking)
    [Extend `ExamAttendance](#extend-examattendance)
    [Evolve fulfillment tracking](#evolve-fulfillment-tracking)
    [12 · 12 · Migration Tasks](#12-12-migration-tasks)
    [13 · 13 · Validation Gates](#13-13-validation-gates)
    [14 · 14 · Risks](#14-14-risks)
    [15 · 15 · Definition of Done](#15-15-definition-of-done)
    [16 · 16 · Objective](#16-16-objective)
    [17 · 17 · Scope](#17-17-scope)
    [18 · 18 · Primary Files](#18-18-primary-files)
    [19 · 19 · Checklist](#19-19-checklist)
    [Build canonical demand service](#build-canonical-demand-service)
    [Aggregate all booking types](#aggregate-all-booking-types)
    [Define counting rules](#define-counting-rules)
    [Update student views](#update-student-views)
    [Update staff views](#update-staff-views)
    [Public visibility design](#public-visibility-design)
    [20 · 20 · Validation Gates](#20-20-validation-gates)
    [21 · 21 · Risks](#21-21-risks)
    [22 · 22 · Definition of Done](#22-22-definition-of-done)
    [23 · 23 · Objective](#23-23-objective)
    [24 · 24 · Scope](#24-24-scope)
    [25 · 25 · Primary Files](#25-25-primary-files)
    [26 · 26 · Checklist](#26-26-checklist)
    [Create assignment service](#create-assignment-service)
    [Remove hard rejection on 5th module](#remove-hard-rejection-on-5th-module)
    [Preserve capacity rules](#preserve-capacity-rules)
    [Update applicant booking path](#update-applicant-booking-path)
    [Update student booking path](#update-student-booking-path)
    [Update bundle placement](#update-bundle-placement)
    [Legacy compatibility](#legacy-compatibility)
    [27 · 27 · Validation Gates](#27-27-validation-gates)
    [28 · 28 · Risks](#28-28-risks)
    [29 · 29 · Definition of Done](#29-29-definition-of-done)
    [30 · 30 · Objective](#30-30-objective)
    [31 · 31 · Scope](#31-31-scope)
    [32 · 32 · Primary Files](#32-32-primary-files)
    [33 · 33 · Checklist](#33-33-checklist)
    [Create viability service](#create-viability-service)
    [Refactor existing Go/No-Go code](#refactor-existing-gono-go-code)
    [Refactor cron behavior](#refactor-cron-behavior)
    [Define new outcomes clearly](#define-new-outcomes-clearly)
    [Staff UI updates](#staff-ui-updates)
    [34 · 34 · Validation Gates](#34-34-validation-gates)
    [35 · 35 · Risks](#35-35-risks)
    [36 · 36 · Definition of Done](#36-36-definition-of-done)
    [37 · 37 · Objective](#37-37-objective)
    [38 · 38 · Scope](#38-38-scope)
    [39 · 39 · Primary Files](#39-39-primary-files)
    [40 · 40 · Checklist](#40-40-checklist)
    [Create scheduler service](#create-scheduler-service)
    [Sitting generation rules](#sitting-generation-rules)
    [Candidate assignment rules](#candidate-assignment-rules)
    [Examiner assignment rules](#examiner-assignment-rules)
    [Staff scheduling interface](#staff-scheduling-interface)
    [Transitional compatibility](#transitional-compatibility)
    [41 · 41 · Validation Gates](#41-41-validation-gates)
    [42 · 42 · Risks](#42-42-risks)
    [43 · 43 · Definition of Done](#43-43-definition-of-done)
    [44 · 44 · Objective](#44-44-objective)
    [45 · 45 · Scope](#45-45-scope)
    [46 · 46 · Primary Files](#46-46-primary-files)
    [47 · 47 · Checklist](#47-47-checklist)
    [Model guarantee fulfillment](#model-guarantee-fulfillment)
    [Implement roll-forward service](#implement-roll-forward-service)
    [Bundle-specific rules](#bundle-specific-rules)
    [Individual and company rules](#individual-and-company-rules)
    [UI status propagation](#ui-status-propagation)
    [48 · 48 · Validation Gates](#48-48-validation-gates)
    [49 · 49 · Risks](#49-49-risks)
    [50 · 50 · Definition of Done](#50-50-definition-of-done)
    [51 · 51 · Objective](#51-51-objective)
    [52 · 52 · Scope](#52-52-scope)
    [53 · 53 · Primary Files](#53-53-primary-files)
    [54 · 54 · Checklist](#54-54-checklist)
    [Attendance writes](#attendance-writes)
    [Attendance UI](#attendance-ui)
    [Exam records rendering](#exam-records-rendering)
    [No-show/excused handling](#no-showexcused-handling)
    [55 · 55 · Validation Gates](#55-55-validation-gates)
    [56 · 56 · Implementation Status Snapshot](#56-56-implementation-status-snapshot)
    [57 · 57 · Risks](#57-57-risks)
    [58 · 58 · Definition of Done](#58-58-definition-of-done)
    [59 · 59 · Objective](#59-59-objective)
    [60 · 60 · Scope](#60-60-scope)
    [61 · 61 · Primary Files](#61-61-primary-files)
    [62 · 62 · Checklist](#62-62-checklist)
    [Identify spare capacity](#identify-spare-capacity)
    [Resit matching](#resit-matching)
    [Staff control](#staff-control)
    [Record correctness](#record-correctness)
    [63 · 63 · Validation Gates](#63-63-validation-gates)
    [64 · 64 · Risks](#64-64-risks)
    [65 · 65 · Definition of Done](#65-65-definition-of-done)
    [66 · 66 · Objective](#66-66-objective)
    [67 · 67 · Scope](#67-67-scope)
    [68 · 68 · Primary Files](#68-68-primary-files)
    [69 · 69 · Checklist](#69-69-checklist)
    [Audit legacy timing usage](#audit-legacy-timing-usage)
    [Switch truth source](#switch-truth-source)
    [Retire obsolete logic](#retire-obsolete-logic)
    [70 · 70 · Validation Gates](#70-70-validation-gates)
    [71 · 71 · Risks](#71-71-risks)
    [72 · 72 · Definition of Done](#72-72-definition-of-done)
    [73 · 73 · Wallet and Ledger](#73-73-wallet-and-ledger)
    [74 · 74 · Booking Types](#74-74-booking-types)
    [75 · 75 · Demand](#75-75-demand)
    [76 · 76 · Viability](#76-76-viability)
    [77 · 77 · Scheduling](#77-77-scheduling)
    [78 · 78 · Attendance and Results](#78-78-attendance-and-results)
    [Agent A: Schema and migrations](#agent-a-schema-and-migrations)
    [Agent B: Demand and viability read model](#agent-b-demand-and-viability-read-model)
    [Agent C: Pool assignment and booking writes](#agent-c-pool-assignment-and-booking-writes)
    [Agent D: Scheduler and sitting models](#agent-d-scheduler-and-sitting-models)
    [Agent E: Attendance and fulfillment](#agent-e-attendance-and-fulfillment)