# Run SEB tests



Tests Plan for SEB &amp;amp; Certificates

Tests Plan for SEB &amp; Certificates
describe('verifySebRequestHash', () =&gt; { test('returns true for valid hash', () =&gt; { const pair = generateBekPair() const hash = verifySebRequestHash('expected', pair, 'url', 3600) // ... test hash verification logic })…
## 01 · 01 · 01 · Objective

Add comprehensive test coverage for the SEB config system and certificate generation.

## 02 · 02 · 02 · Test Categories

### 1. SEB Config Unit Tests

**File:** `tests/unit/lib/seb-config.test.ts`

```ts
describe('generateBekPair', () =&amp;amp;gt; {
  test('generates valid BEK pair with correct lengths', () =&amp;amp;gt; {
    const pair = generateBekPair()
    expect(pair.publicKey).toHaveLength(64) // 32 bytes hex
    expect(pair.privateKey).toHaveLength(128) // 64 bytes hex
    expect(pair.configKey).toHaveLength(32) // 16 bytes hex
  })
})

describe('verifySebRequestHash', () =&amp;amp;gt; {
  test('returns true for valid hash', () =&amp;amp;gt; {
    const pair = generateBekPair()
    const hash = verifySebRequestHash('expected', pair, 'url', 3600)
    // ... test hash verification logic
  })
})

describe('generateSebConfig', () =&amp;amp;gt; {
  test('generates valid ZIP with config.json', () =&amp;amp;gt; {
    const zip = generateSebConfig({...})
    // Verify ZIP structure
  })
})

```

### 2. SEB API Integration Tests

**File:** `tests/integration/api/seb-config.test.ts`

```ts
describe('GET /api/staff/exams/internal/sessions/[id]/seb-config', () =&amp;amp;gt; {
  test('returns .seb file for valid session with SEB required', async () =&amp;amp;gt; {
    // Setup: create bank, class schedule with sebRequired=true, session
    // Request: GET /api/staff/exams/internal/sessions/[id]/seb-config?sessionId=xxx
    // Assert: 200, Content-Type: application/octet-stream, .seb file
  })

  test('returns 403 when SEB not required', async () =&amp;amp;gt; {
    // Setup: class schedule with sebRequired=false
    // Assert: 403
  })
})

```

### 3. SEB Validation Middleware Tests

**File:** `tests/unit/lib/seb-validation.test.ts`

```ts
describe('validateSebRequest', () =&amp;amp;gt; {
  test('passes for valid SEB request', () =&amp;amp;gt; {})
  test('fails for missing header', () =&amp;amp;gt; {})
  test('fails for invalid hash', () =&amp;amp;gt; {})
})

```

### 4. Certificate Generation Unit Tests

**File:** `tests/unit/lib/certificates/generator.test.ts`

```ts
describe('generateCertificate', () =&amp;amp;gt; {
  test('renders template with correct variables', () =&amp;amp;gt; {})
  test('generates valid PDF', () =&amp;amp;gt; {})
  test('stores PDF in Supabase', () =&amp;amp;gt; {})
})

```

### 5. Certificate API Tests

**File:** `tests/integration/api/certificates.test.ts`

```ts
describe('POST /api/certificates', () =&amp;amp;gt; {
  test('creates certificate when enabled', async () =&amp;amp;gt; {})
  test('returns 403 when disabled', async () =&amp;amp;gt; {})
})

describe('GET /api/certificates/verify/[id]', () =&amp;amp;gt; {
  test('returns certificate details', async () =&amp;amp;gt; {})
})

```

### 6. E2E Tests

**File:** `tests/e2e/seb-certificates.spec.ts`

```ts
test('staff can download SEB config', async ({ page }) =&amp;amp;gt; {})
test('student sees download button when SEB required', async ({ page }) =&amp;amp;gt; {})
test('certificate is generated after exam submission', async ({ page }) =&amp;amp;gt; {})

```

## 03 · 03 · 03 · Test Data Setup

Seed helper in `tests/helpers/seb-fixtures.ts`

Mock Supabase storage for certificate tests

Mock PDF generation for unit tests

## 04 · 04 · 04 · Commands

```bash
# Run SEB tests
bun run test --run tests/unit/lib/seb-config.test.ts
bun run test --run tests/integration/api/seb-config.test.ts

# Run certificate tests
bun run test --run tests/unit/lib/certificates/
bun run test --run tests/integration/api/certificates.test.ts

# Run E2E
bun run test:e2e tests/e2e/seb-certificates.spec.ts

```

On this page
[Objective](#objective)
[Test Categories](#test-categories)
[1. SEB Config Unit Tests](#1-seb-config-unit-tests)
[2. SEB API Integration Tests](#2-seb-api-integration-tests)
[3. SEB Validation Middleware Tests](#3-seb-validation-middleware-tests)
[4. Certificate Generation Unit Tests](#4-certificate-generation-unit-tests)
[5. Certificate API Tests](#5-certificate-api-tests)
[6. E2E Tests](#6-e2e-tests)
[Test Data Setup](#test-data-setup)
[Commands](#commands)
On this page
[01 · Objective](#01-objective)
[02 · Test Categories](#02-test-categories)
[1. SEB Config Unit Tests](#1-seb-config-unit-tests)
[2. SEB API Integration Tests](#2-seb-api-integration-tests)
[3. SEB Validation Middleware Tests](#3-seb-validation-middleware-tests)
[4. Certificate Generation Unit Tests](#4-certificate-generation-unit-tests)
[5. Certificate API Tests](#5-certificate-api-tests)
[6. E2E Tests](#6-e2e-tests)
[03 · Test Data Setup](#03-test-data-setup)
[04 · Commands](#04-commands)

  On this page
  [01 · 01 · Objective](#01-01-objective)
    [02 · 02 · Test Categories](#02-02-test-categories)
    [1. SEB Config Unit Tests](#1-seb-config-unit-tests)
    [2. SEB API Integration Tests](#2-seb-api-integration-tests)
    [3. SEB Validation Middleware Tests](#3-seb-validation-middleware-tests)
    [4. Certificate Generation Unit Tests](#4-certificate-generation-unit-tests)
    [5. Certificate API Tests](#5-certificate-api-tests)
    [6. E2E Tests](#6-e2e-tests)
    [03 · 03 · Test Data Setup](#03-03-test-data-setup)
    [04 · 04 · Commands](#04-04-commands)