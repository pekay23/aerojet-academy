# → App at http://localhost:3000 (or their domain)



Feasibility: On-Premise Deployable Training Portal (Product)

Feasibility: On-Premise Deployable Training Portal (Product)
**Goal:** Productize the Aerojet Academy portal into a resellable/subscribable training management system that organizations can: 1.
## 01 · 01 · 01 · Context

**Goal:** Productize the Aerojet Academy portal into a resellable/subscribable training management system that organizations can:

Run on their **local on-premise network** with their own database

Optionally **sync to cloud** for remote/general access

Be white-labeled and configured per organization

This is a **separate project** — Aerojet Academy stays as-is; the product is forked and remodeled.

---

## 02 · 02 · 02 · Verdict: Highly Feasible

| Aspect | Feasibility | Notes |  |
| On-premise deployment | **Easy** | `output: 'standalone'` already set; Docker-ready |  |
| Local PostgreSQL | **Easy** | Swap Neon connection string for local Postgres |  |
| White-labeling | **Medium** | Extract branding into config/theme system |  |
| Cloud sync | **Medium-Hard** | PostgreSQL logical replication or API sync |  |
| Multi-tenancy | **Medium** | Decide: single-tenant per install vs. multi-tenant SaaS |  |
| Subscription/licensing | **Medium** | Add license key validation layer |  |
## 03 · 03 · 03 · Architecture: On-Premise + Cloud Sync

┌─────────────────────────────────────────────────────┐
│  CUSTOMER'S LOCAL NETWORK                           │
│                                                     │
│  ┌──────────────┐    ┌──────────────────────────┐  │
│  │  Local       │    │  Portal App              │  │
│  │  PostgreSQL  │◄──►│  (Next.js standalone)    │  │
│  │  Database    │    │  Docker / Node.js        │  │
│  └──────────────┘    │  http://portal.local     │  │
│                      └────────────┬─────────────┘  │
│                                   │                 │
└───────────────────────────────────┼─────────────────┘
│ sync (when online)
▼
┌─────────────────────────────┐
│  CLOUD (Optional)           │
│  - Remote access            │
│  - Backups                  │
│  - Central admin panel      │
│  - License validation       │
└─────────────────────────────┘
## 04 · 04 · 04 · What Needs to Change (Fork Scope)

### 1. Remove Aerojet-Specific Dependencies

| Current | Replace With |  |
| Neon PostgreSQL (cloud) | Local PostgreSQL (customer installs) |  |
| Supabase Auth (if any) | Self-hosted NextAuth (already using it) |  |
| Resend (email) | Configurable SMTP (Nodemailer) |  |
| Uploadthing (files) | Local file storage (`/uploads/`) or configurable S3 |  |
| Stripe (payments) | Optional / configurable payment gateway |  |
| Vercel deployment | Docker container / `node server.js` |  |
| reCAPTCHA | Optional / self-hosted rate limiting |  |
### 2. Configuration System

Create a `portal.config.ts` (or `.env`-driven) that controls:

PORTAL_NAME=&quot;Aviation Training Academy&quot;
PORTAL_LOGO=&quot;/branding/logo.png&quot;
PORTAL_DOMAIN=&quot;training.customer.com&quot;
PORTAL_PRIMARY_COLOR=&quot;#003366&quot;
PORTAL_SMTP_HOST=&quot;mail.customer.com&quot;
PORTAL_STORAGE_PROVIDER=&quot;local&quot;  # or &quot;s3&quot;
PORTAL_CLOUD_SYNC_ENABLED=true
PORTAL_CLOUD_SYNC_URL=&quot;https://sync.yourproduct.com&quot;
PORTAL_LICENSE_KEY=&quot;lic_xxxx&quot;
### 3. Database: Local PostgreSQL

Ship a `docker-compose.yml` with PostgreSQL + the app

Keep the SAME Prisma schema (PostgreSQL → PostgreSQL, no SQLite)

Data access is enforced by application-level auth guards and explicit query filters, not PostgreSQL RLS policies

Customer just runs `docker compose up`

### 4. Cloud Sync Strategy

**Option A: PostgreSQL Logical Replication (Recommended)**

Built into PostgreSQL — no custom code needed

Local DB publishes changes → Cloud DB subscribes

Bi-directional with conflict resolution (via `pglogical` or Postgres 16+ bi-directional)

Customer configures sync in admin panel

**Option B: Application-Level API Sync**

Background job sends new/updated records to cloud API

Cloud pushes changes back down

More control over what syncs, but more code to write

Better for selective sync (e.g., only sync grades/attendance, not financial data)

**Recommended: Start with Option A** for full database sync, add Option B later for selective/filtered sync.

### 5. Licensing / Subscription

License key validation on app startup

Phone-home check (when online): validate key with your license server

Offline grace period (30 days without validation)

Feature gates by license tier (e.g., Basic: 50 students, Pro: unlimited)

Admin dashboard on YOUR side to manage customer licenses

### 6. Deployment Packaging

**For customers:**

training-portal/
├── docker-compose.yml      # PostgreSQL + App + Redis (optional)
├── .env.example            # Customer fills in their config
├── data/                   # Persistent volumes (DB, uploads)
├── branding/               # Customer's logo, colors
└── README.md               # Setup guide
Customer runs:
```bash
docker compose up -d
# → App at http://localhost:3000 (or their domain)

```

**Or for Windows servers without Docker:**

Bundle as NSIS installer with embedded Node.js + PostgreSQL

Installs as a Windows Service

Tray icon with start/stop/open browser

Auto-updates from your server

---

## 05 · 05 · 05 · Implementation Phases

### Phase 1: Fork &amp; Decouple (2-3 weeks)

Fork codebase into new repo

Replace hardcoded Aerojet branding with config-driven values

Replace Neon adapter with standard `pg` adapter (local Postgres)

Replace Resend with Nodemailer (configurable SMTP)

Replace Uploadthing with local file storage (`multer` or similar)

Remove/make-optional: Stripe, reCAPTCHA, Supabase

Create `docker-compose.yml` for local deployment

Create setup wizard (first-run admin account creation)

### Phase 2: White-Label System (2 weeks)

Theme configuration (colors, logo, name) via admin panel or config

Email templates driven by branding config

Configurable portal name, domain, support contact

Custom login page branding

### Phase 3: Licensing (2 weeks)

License key generation system (your admin panel)

Key validation in the app (startup + periodic)

Feature gates by tier

Offline grace period

Subscription expiry handling (read-only mode)

### Phase 4: Cloud Sync (3-4 weeks)

PostgreSQL logical replication setup guide

OR: API-based selective sync engine

Sync status dashboard in admin panel

Conflict resolution strategy (last-write-wins with timestamps)

Remote access portal (cloud-hosted, reads from synced DB)

### Phase 5: Installer &amp; Distribution (2 weeks)

Docker-based deployment (primary)

Optional: Windows installer (NSIS + embedded Node.js + PostgreSQL)

Auto-update mechanism

Health monitoring / status page

Backup/restore tooling

### Phase 6: Product Polish (2 weeks)

Setup documentation

Customer onboarding guide

Admin guide (managing users, courses, exams)

API documentation (for integrations)

Demo instance

**Total: ~13-15 weeks** for a production-ready product.

---

## 06 · 06 · 06 · Key Decisions to Make

**Single-tenant or multi-tenant?**

Single-tenant (recommended for on-premise): Each customer gets their own instance

Multi-tenant: One cloud instance serves multiple orgs (more complex, but SaaS-friendly)

**What syncs to cloud?**

Everything (full DB replication) — simpler but more bandwidth

Selective (only grades, attendance, announcements) — more control, less risk

**Pricing model?**

Per-student seat licensing

Flat monthly/annual subscription by tier

One-time purchase + maintenance fee

**Target customer tech level?**

Docker-literate IT teams → ship Docker Compose

Non-technical → ship Windows installer with GUI setup wizard

---

## 07 · 07 · 07 · What Stays the Same

These work identically on-premise with local PostgreSQL:

Prisma ORM + schema

Application-level auth guards and explicit query filters

NextAuth credentials/2FA/passkeys

All staff/student/applicant portals

Exam system, grading, attendance

Messaging, notifications

Academic calendar

Dashboard analytics

---

## 08 · 08 · 08 · Summary

This is a **productization** effort, not an &quot;offline app&quot; challenge. The core app is already architected well for this:

Standalone output mode ✓

PostgreSQL (same local or cloud) ✓

Self-contained auth (NextAuth, no external IdP required) ✓

No hard dependency on Vercel runtime ✓

The main work is **decoupling external services** (Neon, Resend, Uploadthing, Stripe) and adding **configuration/licensing layers**. The database and app logic port directly.

On this page
[Context](#context)
[Verdict: Highly Feasible](#verdict-highly-feasible)
[Architecture: On-Premise + Cloud Sync](#architecture-on-premise-cloud-sync)
[What Needs to Change (Fork Scope)](#what-needs-to-change-fork-scope)
[1. Remove Aerojet-Specific Dependencies](#1-remove-aerojet-specific-dependencies)
[2. Configuration System](#2-configuration-system)
[3. Database: Local PostgreSQL](#3-database-local-postgresql)
[4. Cloud Sync Strategy](#4-cloud-sync-strategy)
[5. Licensing / Subscription](#5-licensing-subscription)
[6. Deployment Packaging](#6-deployment-packaging)
[Implementation Phases](#implementation-phases)
[Phase 1: Fork &amp; Decouple (2-3 weeks)](#phase-1-fork-decouple-2-3-weeks)
[Phase 2: White-Label System (2 weeks)](#phase-2-white-label-system-2-weeks)
[Phase 3: Licensing (2 weeks)](#phase-3-licensing-2-weeks)
[Phase 4: Cloud Sync (3-4 weeks)](#phase-4-cloud-sync-3-4-weeks)
[Phase 5: Installer &amp; Distribution (2 weeks)](#phase-5-installer-distribution-2-weeks)
[Phase 6: Product Polish (2 weeks)](#phase-6-product-polish-2-weeks)
[Key Decisions to Make](#key-decisions-to-make)
[What Stays the Same](#what-stays-the-same)
[Summary](#summary)
On this page
[01 · Context](#01-context)
[02 · Verdict: Highly Feasible](#02-verdict-highly-feasible)
[03 · Architecture: On-Premise + Cloud Sync](#03-architecture-on-premise-cloud-sync)
[04 · What Needs to Change (Fork Scope)](#04-what-needs-to-change-fork-scope)
[1. Remove Aerojet-Specific Dependencies](#1-remove-aerojet-specific-dependencies)
[2. Configuration System](#2-configuration-system)
[3. Database: Local PostgreSQL](#3-database-local-postgresql)
[4. Cloud Sync Strategy](#4-cloud-sync-strategy)
[5. Licensing / Subscription](#5-licensing-subscription)
[6. Deployment Packaging](#6-deployment-packaging)
[05 · Implementation Phases](#05-implementation-phases)
[Phase 1: Fork &amp;amp; Decouple (2-3 weeks)](#phase-1-fork-amp-decouple-2-3-weeks)
[Phase 2: White-Label System (2 weeks)](#phase-2-white-label-system-2-weeks)
[Phase 3: Licensing (2 weeks)](#phase-3-licensing-2-weeks)
[Phase 4: Cloud Sync (3-4 weeks)](#phase-4-cloud-sync-3-4-weeks)
[Phase 5: Installer &amp;amp; Distribution (2 weeks)](#phase-5-installer-amp-distribution-2-weeks)
[Phase 6: Product Polish (2 weeks)](#phase-6-product-polish-2-weeks)
[06 · Key Decisions to Make](#06-key-decisions-to-make)
[07 · What Stays the Same](#07-what-stays-the-same)
[08 · Summary](#08-summary)

  On this page
  [01 · 01 · Context](#01-01-context)
    [02 · 02 · Verdict: Highly Feasible](#02-02-verdict-highly-feasible)
    [03 · 03 · Architecture: On-Premise + Cloud Sync](#03-03-architecture-on-premise-cloud-sync)
    [04 · 04 · What Needs to Change (Fork Scope)](#04-04-what-needs-to-change-fork-scope)
    [1. Remove Aerojet-Specific Dependencies](#1-remove-aerojet-specific-dependencies)
    [2. Configuration System](#2-configuration-system)
    [3. Database: Local PostgreSQL](#3-database-local-postgresql)
    [4. Cloud Sync Strategy](#4-cloud-sync-strategy)
    [5. Licensing / Subscription](#5-licensing-subscription)
    [6. Deployment Packaging](#6-deployment-packaging)
    [05 · 05 · Implementation Phases](#05-05-implementation-phases)
    [Phase 1: Fork &amp;amp; Decouple (2-3 weeks)](#phase-1-fork-amp-decouple-2-3-weeks)
    [Phase 2: White-Label System (2 weeks)](#phase-2-white-label-system-2-weeks)
    [Phase 3: Licensing (2 weeks)](#phase-3-licensing-2-weeks)
    [Phase 4: Cloud Sync (3-4 weeks)](#phase-4-cloud-sync-3-4-weeks)
    [Phase 5: Installer &amp;amp; Distribution (2 weeks)](#phase-5-installer-amp-distribution-2-weeks)
    [Phase 6: Product Polish (2 weeks)](#phase-6-product-polish-2-weeks)
    [06 · 06 · Key Decisions to Make](#06-06-key-decisions-to-make)
    [07 · 07 · What Stays the Same](#07-07-what-stays-the-same)
    [08 · 08 · Summary](#08-08-summary)