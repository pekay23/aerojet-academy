# encoding-fix-scripts



Encoding Fix Scripts

Encoding Fix Scripts
This document describes the encoding fix scripts used to remediate mojibake in the Aerojet Academy codebase.
## 01 · 01 · 01 · Overview

This document describes the encoding fix scripts used to remediate mojibake in the Aerojet Academy codebase. These scripts are maintained in the repository and should be used for future encoding issues.

## 02 · 02 · 02 · Scripts

### `scripts/check-encoding.mjs`

**Purpose**: Scan source files for mojibake prefixes and fail if any are found.

**Usage**:

```bash
bun run scripts/check-encoding.mjs

```

**Exit codes**:

`0` — No mojibake detected

`1` — Mojibake detected; check the output for file paths and instance counts

**What it scans**:

Directories: `app/`, `lib/`, `components/`, `docs/`, `tests/`, `prisma/`

Extensions: `.ts`, `.tsx`, `.js`, `.jsx`, `.md`, `.json`, `.mjs`, `.html`

Excluded: `node_modules/`, `.next/`, `.venv/`, `__pycache__/`, `scripts/`

**Patterns detected**: `â`, `Ã`, `Â`, `ð` (common mojibake prefixes)

---

### `scripts/fix-encoding-all.mjs`

**Purpose**: Fix the 9 originally reported files with box-drawing and common patterns.

**Usage**:

```bash
bun run scripts/fix-encoding-all.mjs

```

**Files fixed**:

`app/instructor/exams/_components/InstructorExamsDashboard.tsx`

`app/staff/_components/ReportsPanel.tsx`

`app/staff/exams/_components/RecordsTab.tsx`

`app/staff/exams/internal/preview/_components/ExamPreviewClient.tsx`

`app/staff/finance/refunds/_components/RefundsManager.tsx`

`app/staff/settings/_components/EmailRegistryTab.tsx`

`app/student/exams/internal/_components/InternalExamInterface.tsx`

`components/layouts/DashboardSidebar.tsx`

`components/Tour/AppTour.tsx`

**Replacements**:

- `â&amp;amp;quot;€` → `─` (box-drawing light horizontal)

---

### `scripts/fix-encoding-remaining.mjs`

**Purpose**: Fix arrow patterns in 4 specific files.

**Usage**:

```bash
bun run scripts/fix-encoding-remaining.mjs

```

**Files fixed**:

`app/staff/exams/internal/_components/ExamOperations.tsx`

`app/staff/settings/_components/EmailDeliveryTab.tsx`

`components/CurrencyToggle.tsx`

`components/public/SearchModal.tsx`

**Replacements**:

`â†'` → `→` (right arrow)

`â†'` → `↑` (up arrow)

`â†&amp;amp;quot;` → `↓` (down arrow)

`â†µ` → `↕` (up down arrow)

---

### `scripts/fix-encoding-final.mjs`

**Purpose**: Fix `Ã`/`Â`-prefixed patterns in 2 files.

**Usage**:

```bash
bun run scripts/fix-encoding-final.mjs

```

**Files fixed**:

`app/staff/exams/internal/_components/ExamBankManager.tsx`

`docs/html/design-system.html`

**Replacements**:

`Ã—` → `×` (multiplication sign)

`Â·` → `·` (middle dot)

`â€&amp;amp;quot;` → `–` (en dash)

`â€&amp;amp;quot;` → `—` (em dash)

`âœ…` → `✅` (check mark button)

`â‰¥` → `≥` (greater-than or equal)

`â†'` → `←` (left arrow)

`â€¦` → `…` (horizontal ellipsis)

---

### `scripts/fix-encoding-emoji.mjs`

**Purpose**: Fix emoji corruption in 3 files.

**Usage**:

```bash
bun run scripts/fix-encoding-emoji.mjs

```

**Files fixed**:

`app/staff/dashboard/_components/AlertsCenter.tsx`

`components/exam-only/MyPoolsDashboard.tsx`

`components/public/SearchModal.tsx`

**Replacements**:

`ðŸŽ‰` → `🎉` (party popper)

`ðŸ“‹` → `📋` (clipboard)

`ðŸ“…` → `📅` (calendar)

`ðŸ’°` → `💰` (money bag)

`ðŸŽ¯` → `🎯` (direct hit)

`ðŸ“¦` → `📦` (package)

---

## 03 · 03 · 03 · Running All Fixes

To run all fix scripts in sequence:

```bash
bun run scripts/fix-encoding-all.mjs
bun run scripts/fix-encoding-remaining.mjs
bun run scripts/fix-encoding-final.mjs
bun run scripts/fix-encoding-emoji.mjs

```

## 04 · 04 · 04 · After Running Fixes

**Verify**: Run `bun run scripts/check-encoding.mjs` to confirm no mojibake remains.

**Type-check**: Run `bun run type-check` to ensure no TypeScript errors.

**Test**: Run `bun run test --run --no-file-parallelism --no-color` to ensure no test failures.

**Commit**: Commit the fixed files with a descriptive message.

## 05 · 05 · 05 · Adding New Patterns

If new mojibake patterns are discovered:

Identify the exact byte sequence in the corrupted file.

Determine the intended Unicode character.

Add the replacement to the appropriate fix script.

Update `scripts/check-encoding.mjs` if a new prefix is introduced.

Document the pattern in `docs/operations/encoding-prevention.md`.

## 06 · 06 · 06 · Notes

Fix scripts use exact literal-string matching with `split().join()` to avoid regex metacharacter issues.

Patterns are ordered by specificity to avoid partial matches.

The scripts intentionally contain `â`, `Ã`, `Â`, and `ð` characters as search patterns — these are not corruption.

On this page
[Overview](#overview)
[Scripts](#scripts)
[scripts/check-encoding.mjs](#scriptscheck-encodingmjs)
[scripts/fix-encoding-all.mjs](#scriptsfix-encoding-allmjs)
[scripts/fix-encoding-remaining.mjs](#scriptsfix-encoding-remainingmjs)
[scripts/fix-encoding-final.mjs](#scriptsfix-encoding-finalmjs)
[scripts/fix-encoding-emoji.mjs](#scriptsfix-encoding-emojimjs)
[Running All Fixes](#running-all-fixes)
[After Running Fixes](#after-running-fixes)
[Adding New Patterns](#adding-new-patterns)
[Notes](#notes)
On this page
[01 · Overview](#01-overview)
[02 · Scripts](#02-scripts)
[scripts/check-encoding.mjs](#scriptscheck-encodingmjs)
[scripts/fix-encoding-all.mjs](#scriptsfix-encoding-allmjs)
[scripts/fix-encoding-remaining.mjs](#scriptsfix-encoding-remainingmjs)
[scripts/fix-encoding-final.mjs](#scriptsfix-encoding-finalmjs)
[scripts/fix-encoding-emoji.mjs](#scriptsfix-encoding-emojimjs)
[03 · Running All Fixes](#03-running-all-fixes)
[04 · After Running Fixes](#04-after-running-fixes)
[05 · Adding New Patterns](#05-adding-new-patterns)
[06 · Notes](#06-notes)

  On this page
  [01 · 01 · Overview](#01-01-overview)
    [02 · 02 · Scripts](#02-02-scripts)
    [scripts/check-encoding.mjs](#scriptscheck-encodingmjs)
    [scripts/fix-encoding-all.mjs](#scriptsfix-encoding-allmjs)
    [scripts/fix-encoding-remaining.mjs](#scriptsfix-encoding-remainingmjs)
    [scripts/fix-encoding-final.mjs](#scriptsfix-encoding-finalmjs)
    [scripts/fix-encoding-emoji.mjs](#scriptsfix-encoding-emojimjs)
    [03 · 03 · Running All Fixes](#03-03-running-all-fixes)
    [04 · 04 · After Running Fixes](#04-04-after-running-fixes)
    [05 · 05 · Adding New Patterns](#05-05-adding-new-patterns)
    [06 · 06 · Notes](#06-06-notes)