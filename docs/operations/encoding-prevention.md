# Box-drawing and common patterns



Encoding Prevention Guide

Encoding Prevention Guide
This guide documents how to prevent mojibake (mis-encoded Unicode characters) from entering the Aerojet Academy codebase, and how to remediate it if it does appear.
## 01 · 01 · 01 · Overview

This guide documents how to prevent mojibake (mis-encoded Unicode characters) from entering the Aerojet Academy codebase, and how to remediate it if it does appear.

## 02 · 02 · 02 · What is Mojibake?

Mojibake occurs when UTF-8 byte sequences are misinterpreted as another encoding (typically Windows-1252/Latin-1) and then re-encoded as UTF-8. The result is garbled text that looks like `â&amp;amp;quot;€`, `Ã—`, `Â·`, or `ðŸŽ‰` instead of the intended characters.

## 03 · 03 · 03 · Common Patterns in This Codebase

| Mojibake | Intended Character | Unicode Code Point |  |
| `â&amp;amp;quot;€` | `─` Box Drawings Light Horizontal | U+2500 |  |
| `â‚¬` | `€` Euro Sign | U+20AC |  |
| `â€&amp;amp;quot;` | `–` En Dash | U+2013 |  |
| `â€&amp;amp;quot;` | `—` Em Dash | U+2014 |  |
| `â€¦` | `…` Horizontal Ellipsis | U+2026 |  |
| `â€œ` / `â€` | `&amp;amp;quot;` / `&amp;amp;quot;` Quotation Marks | U+201C / U+201D |  |
| `â€™` / `â€˜` | `'` / `'` Single Quotation Marks | U+2019 / U+2018 |  |
| `â€¢` | `•` Bullet | U+2022 |  |
| `Â·` | `·` Middle Dot | U+00B7 |  |
| `Ã—` | `×` Multiplication Sign | U+00D7 |  |
| `â†'` | `→` Right Arrow | U+2192 |  |
| `â†'` | `↑` Up Arrow | U+2191 |  |
| `â†&amp;amp;quot;` | `↓` Down Arrow | U+2193 |  |
| `â†µ` | `↕` Up Down Arrow | U+2195 |  |
| `â†'` | `←` Left Arrow | U+2190 |  |
| `âœ…` | `✅` Check Mark Button | U+2705 |  |
| `âœˆï¸` | `✈` Airplane | U+2708 |  |
| `â‰¥` | `≥` Greater-Than or Equal | U+2265 |  |
| `ðŸŽ‰` | `🎉` Party Popper | U+1F389 |  |
| `ðŸ“‹` | `📋` Clipboard | U+1F4CB |  |
| `ðŸ“…` | `📅` Calendar | U+1F4C5 |  |
| `ðŸ’°` | `💰` Money Bag | U+1F4B0 |  |
| `ðŸŽ¯` | `🎯` Direct Hit | U+1F3AF |  |
| `ðŸ“¦` | `📦` Package | U+1F4E6 |  |
## 04 · 04 · 04 · Prevention Rules

### For Agents Writing Code

**Use Unicode escapes for special characters**: When generating code that requires special characters, use Unicode escape sequences instead of raw characters:

`\u2014` instead of `—`

`\u2500` instead of `─`

`\u2192` instead of `→`

`\u20AC` instead of `€`

**Avoid raw emoji in generated code**: Emoji are particularly prone to mojibake because they use 4-byte UTF-8 sequences. Prefer:

Unicode escapes: `\uD83D\uDE00` for 😀

Or better: use `lucide-react` icons instead of emoji

**Test regex patterns against actual file bytes**: When writing fix scripts, verify that regex patterns match the actual byte sequences in files before running bulk replacements.

**Never paste raw UTF-8 from training data**: Training data may contain characters that get re-encoded incorrectly. Always use escapes or well-known ASCII alternatives.

### For Human Developers

**Ensure UTF-8 editor settings**: Configure your editor to use UTF-8 without BOM.

**Disable smart quotes/auto-dash**: Features that automatically convert `&amp;amp;quot;` to `&amp;amp;quot;` or `--` to `—` can introduce Windows-1252 characters.

**Avoid copy-pasting from PDFs/Word**: These formats often use Windows-1252 encoding. Paste into a plain text editor first to strip formatting.

**Use the encoding check before committing**: Run `bun run scripts/check-encoding.mjs` to verify no mojibake exists.

## 05 · 05 · 05 · Detection

### Automated Checks

The project has two automated checks that run automatically:

**Pre-commit hook** (`.husky/pre-commit`): Runs `scripts/check-encoding.mjs` before every commit. Fails if mojibake is detected.

**CI check** (`.github/workflows/ci.yml`): Runs `scripts/check-encoding.mjs` on every push and PR.

### Manual Scan

To manually scan for mojibake:

```bash
bun run scripts/check-encoding.mjs

```

Or use the underlying scanner directly:

```bash
node -e &amp;amp;quot;
const fs = require('fs');
const dirs = ['app', 'lib', 'components', 'docs', 'tests', 'prisma'];
const skip = new Set(['node_modules', '.next', '.venv', '__pycache__', 'scripts']);
const badPrefixes = ['â', 'Ã', 'Â', 'ð'];

function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const p = dir + '/' + e.name;
    if (skip.has(e.name)) continue;
    if (e.isDirectory()) walk(p);
    else if (/\.(ts|tsx|js|jsx|md|json|mjs|html)$/.test(e.name)) {
      const b = fs.readFileSync(p, 'utf8');
      for (let i = 0; i &amp;amp;lt; b.length; i++) {
        if (badPrefixes.includes(b[i])) {
          console.log(p + ':' + i + ' ' + JSON.stringify(b.slice(i, i + 4)));
        }
      }
    }
  }
}

for (const d of dirs) walk(d);
&amp;amp;quot;

```

## 06 · 06 · 06 · Remediation

If mojibake is detected, use the appropriate fix script:

### Quick Fix

Run all fix scripts in sequence:

```bash
bun run scripts/fix-encoding-all.mjs
bun run scripts/fix-encoding-remaining.mjs
bun run scripts/fix-encoding-final.mjs
bun run scripts/fix-encoding-emoji.mjs

```

### Individual Fixes

If you know the specific pattern, run the corresponding script:

```bash
# Box-drawing and common patterns
bun run scripts/fix-encoding-all.mjs

# Arrow patterns
bun run scripts/fix-encoding-remaining.mjs

# Ã/Â-prefixed patterns
bun run scripts/fix-encoding-final.mjs

# Emoji corruption
bun run scripts/fix-encoding-emoji.mjs

```

### After Fixing

Verify the fix: `bun run scripts/check-encoding.mjs`

Run type-check: `bun run type-check`

Run tests: `bun run test --run --no-file-parallelism --no-color`

Commit the changes

## 07 · 07 · 07 · Fix Scripts Reference

### `scripts/check-encoding.mjs`

Scans source files for mojibake prefixes (`â`, `Ã`, `Â`, `ð`). Exits with code 1 if any are found.

### `scripts/fix-encoding-all.mjs`

Fixes 9 originally reported files with box-drawing and common patterns:

`â&amp;amp;quot;€` → `─`

`â‚¬` → `€`

`Â·` → `·`

### `scripts/fix-encoding-remaining.mjs`

Fixes arrow patterns in 4 specific files:

`â†'` → `→`

`â†'` → `↑`

`â†&amp;amp;quot;` → `↓`

`â†µ` → `↕`

### `scripts/fix-encoding-final.mjs`

Fixes `Ã`/`Â`-prefixed patterns in 2 files:

`Ã—` → `×`

`Â·` → `·`

`â€&amp;amp;quot;` → `–`

`â€&amp;amp;quot;` → `—`

`âœ…` → `✅`

`â‰¥` → `≥`

`â†'` → `←`

`â€¦` → `…`

### `scripts/fix-encoding-emoji.mjs`

Fixes emoji corruption in 3 files:

`ðŸŽ‰` → `🎉`

`ðŸ“‹` → `📋`

`ðŸ“…` → `📅`

`ðŸ’°` → `💰`

`ðŸŽ¯` → `🎯`

`ðŸ“¦` → `📦`

## 08 · 08 · 08 · Best Practices

**Prefer ASCII or Unicode escapes** in source code for special characters

**Use icon libraries** (`lucide-react`) instead of emoji in UI components

**Run encoding check** before committing

**Configure editor** to use UTF-8 without BOM

**Avoid copy-pasting** from formatted documents (PDF, Word)

**Review diffs** carefully for unexpected character changes

On this page
[Overview](#overview)
[What is Mojibake?](#what-is-mojibake)
[Common Patterns in This Codebase](#common-patterns-in-this-codebase)
[Prevention Rules](#prevention-rules)
[For Agents Writing Code](#for-agents-writing-code)
[For Human Developers](#for-human-developers)
[Detection](#detection)
[Automated Checks](#automated-checks)
[Manual Scan](#manual-scan)
[Remediation](#remediation)
[Quick Fix](#quick-fix)
[Individual Fixes](#individual-fixes)
[After Fixing](#after-fixing)
[Fix Scripts Reference](#fix-scripts-reference)
[scripts/check-encoding.mjs](#scriptscheck-encodingmjs)
[scripts/fix-encoding-all.mjs](#scriptsfix-encoding-allmjs)
[scripts/fix-encoding-remaining.mjs](#scriptsfix-encoding-remainingmjs)
[scripts/fix-encoding-final.mjs](#scriptsfix-encoding-finalmjs)
[scripts/fix-encoding-emoji.mjs](#scriptsfix-encoding-emojimjs)
[Best Practices](#best-practices)
On this page
[01 · Overview](#01-overview)
[02 · What is Mojibake?](#02-what-is-mojibake)
[03 · Common Patterns in This Codebase](#03-common-patterns-in-this-codebase)
[04 · Prevention Rules](#04-prevention-rules)
[For Agents Writing Code](#for-agents-writing-code)
[For Human Developers](#for-human-developers)
[05 · Detection](#05-detection)
[Automated Checks](#automated-checks)
[Manual Scan](#manual-scan)
[06 · Remediation](#06-remediation)
[Quick Fix](#quick-fix)
[Individual Fixes](#individual-fixes)
[After Fixing](#after-fixing)
[07 · Fix Scripts Reference](#07-fix-scripts-reference)
[scripts/check-encoding.mjs](#scriptscheck-encodingmjs)
[scripts/fix-encoding-all.mjs](#scriptsfix-encoding-allmjs)
[scripts/fix-encoding-remaining.mjs](#scriptsfix-encoding-remainingmjs)
[scripts/fix-encoding-final.mjs](#scriptsfix-encoding-finalmjs)
[scripts/fix-encoding-emoji.mjs](#scriptsfix-encoding-emojimjs)
[08 · Best Practices](#08-best-practices)

  On this page
  [01 · 01 · Overview](#01-01-overview)
    [02 · 02 · What is Mojibake?](#02-02-what-is-mojibake)
    [03 · 03 · Common Patterns in This Codebase](#03-03-common-patterns-in-this-codebase)
    [04 · 04 · Prevention Rules](#04-04-prevention-rules)
    [For Agents Writing Code](#for-agents-writing-code)
    [For Human Developers](#for-human-developers)
    [05 · 05 · Detection](#05-05-detection)
    [Automated Checks](#automated-checks)
    [Manual Scan](#manual-scan)
    [06 · 06 · Remediation](#06-06-remediation)
    [Quick Fix](#quick-fix)
    [Individual Fixes](#individual-fixes)
    [After Fixing](#after-fixing)
    [07 · 07 · Fix Scripts Reference](#07-07-fix-scripts-reference)
    [scripts/check-encoding.mjs](#scriptscheck-encodingmjs)
    [scripts/fix-encoding-all.mjs](#scriptsfix-encoding-allmjs)
    [scripts/fix-encoding-remaining.mjs](#scriptsfix-encoding-remainingmjs)
    [scripts/fix-encoding-final.mjs](#scriptsfix-encoding-finalmjs)
    [scripts/fix-encoding-emoji.mjs](#scriptsfix-encoding-emojimjs)
    [08 · 08 · Best Practices](#08-08-best-practices)