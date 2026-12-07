<<<<<<< HEAD
# Security System Bundle Builder

A data-driven, responsive React and TypeScript product configurator that lets shoppers build a customized home security system across four accordion steps with independent variant quantities, bidirectional review synchronization, integer-cent pricing calculations, and explicit `localStorage` persistence.

## Overview & Key Features

- **Four-Step Accordion Builder**: Interactive navigation across _Choose your cameras_, _Choose your plan_, _Choose your sensors_, and _Add extra protection_ with `Step X of 4` progress labels, step-specific Lucide icons, distinct selected-product counts, `Next:` step transitions, and keyboard navigation (`ArrowUp`, `ArrowDown`, `Home`, `End`, `Enter`, `Space`).
- **JSON-Driven Catalogue**: All steps, products, descriptions, pricing, discount badges, finish variants, quantity limits, billing intervals, and included dependencies (`Wyze Sense Hub` automatically included with `Wyze Sense Motion Sensor`) are loaded and validated from `src/data/steps.json`, `src/data/products.json`, and `src/data/initial-configuration.json`.
- **Independent Variant Quantities**: Normalized `selections[productId][variantId]` map stored independently of `activeVariants[productId]`. Switching variants preserves existing quantities across finishes, keeps per-variant review lines separate, and counts distinct products per step.
- **Bidirectional Review Synchronization**: Both product-card steppers and compact review-panel steppers read from and mutate the single Zustand store, removing zero-quantity variant lines individually while keeping sibling variants intact.
- **Integer-Cent Pricing Engine**: Pure pricing functions compute hardware subtotals, compare-at totals, monthly subscription recurring amounts, shipping savings, and bundle savings using integer cents and `Intl.NumberFormat` (`en-US` / `USD`).
- **Explicit Client-Side Persistence**: _Save my system for later_ validates, versions (`security-bundle-builder:v1`), and writes configurations to `localStorage`. Unsaved edits do not overwrite saved state, and corrupted, unsupported, or restricted storage gracefully falls back to the seeded initial configuration without misleading success messages.
- **Prototype Checkout & Product Info Dialogs**: Accessible modal `<dialog>` confirmations with keyboard focus management (`Tab`/`Shift+Tab` wrapping, `Escape` dismissal, and opener focus restoration).
- **Responsive Multi-Breakpoint Layout**:
  - **Desktop (`>= 1200px`)**: Two-column split layout with 2-column horizontal product cards and sticky-style side review panel.
  - **Tablet / Stacked (`640px – 1199px`)**: Full-width builder with vertical product cards (3-column at `640–959px`, 5-column row at `960–1199px`) and 2-column review summary below.
  - **Mobile (`<= 639px`)**: Single-column flow with centered page heading, touch-sized steppers (`36x36px`), and full-bleed review panel.

## Technology Stack

- **Runtime & UI**: React 19, TypeScript 5.9 (strict mode), Vite 7, Tailwind CSS v4 + CSS custom properties (`src/styles/tokens.css`), Lucide React
- **State Management**: Zustand 5
- **Unit & Integration Testing**: Vitest 4, React Testing Library, jsdom, `@vitest/coverage-v8`
- **E2E, Responsive & Accessibility Testing**: Playwright, `@axe-core/playwright`
- **Code Quality & CI**: ESLint 9, Prettier 3, GitHub Actions

## Prerequisites

- **Node.js**: `>= 22.12.0` (verified on `v24.16.0`)
- **npm**: `>= 10.x` (verified on `10.7.0`)

## Installation & Clean-Clone Setup

```bash
git clone <repository-url>
cd frontend-bundle-builder
npm ci
npm run dev
```

For end-to-end Playwright browser tests:

```bash
npx playwright install chromium firefox webkit
```

## Available Scripts

| Command                 | Description                                                                     |
| ----------------------- | ------------------------------------------------------------------------------- |
| `npm run dev`           | Start Vite development server on `127.0.0.1`                                    |
| `npm run build`         | Run TypeScript typecheck (`tsc --noEmit`) and build production bundle (`dist/`) |
| `npm run preview`       | Serve the production `dist/` bundle locally                                     |
| `npm run lint`          | Run ESLint checks across the workspace                                          |
| `npm run format`        | Format files with Prettier                                                      |
| `npm run format:check`  | Check Prettier formatting                                                       |
| `npm run typecheck`     | Run strict TypeScript compiler checks                                           |
| `npm run test`          | Run Vitest unit and component integration tests once                            |
| `npm run test:coverage` | Run Vitest with V8 coverage report (`>= 90%` threshold on `src/domain/`)        |
| `npm run test:e2e`      | Run Playwright E2E, responsive layout, and axe-core accessibility tests         |

## Project Structure

```text
├── .github/workflows/ci.yml        # CI pipeline (lint, typecheck, coverage, build, Playwright)
├── public/assets/
│   ├── fonts/                      # Self-hosted DM Sans variable font + OFL.txt
│   └── products/                   # 14 optimized product & variant WebP images
├── src/
│   ├── app/App.tsx                 # Top-level responsive layout and review skip link
│   ├── components/
│   │   ├── builder/                # BundleBuilder accordion & ProductCard
│   │   ├── review/                 # ReviewPanel, Guarantee badge, CheckoutSummary
│   │   └── ui/                     # Accessible Dialog and QuantityStepper
│   ├── data/
│   │   ├── initial-configuration.json
│   │   ├── products.json
│   │   └── steps.json
│   ├── domain/                     # Pure validated catalogue, selection, pricing, persistence, store
│   ├── styles/                     # tokens.css, globals.css, builder.css, review.css
│   └── test/setup.ts
└── tests/e2e/                      # Playwright functional, responsive, and accessibility specs
```

## Architecture & Engineering Notes

### Variant-Specific State Model

`useBundleStore` maintains two orthogonal maps:

- `selections: Record<string, Record<string, number>>` — maps `productId -> variantId -> quantity` (using `"default"` for single-variant products). Only positive integer quantities are stored; zeroed variants are pruned cleanly.
- `activeVariants: Record<string, string>` — tracks whichever finish chip is currently viewed on each `ProductCard`.

Changing a radio chip updates `activeVariants[productId]` without touching `selections`. Adding or removing units updates `selections[productId][variantId]`. Card selection borders and `X selected` step counts derive from `getProductQuantity(selections, productId) > 0` across all variants of a product.

### Pricing Rules & Documented Assumptions

- All currency math operates in integer minor units (cents) and formats via `Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })`.
- Consistent with the design reference total (`$187.89` due today vs. `$264.80` compare-at, `$76.91` bundle savings), the first month of `Cam Unlimited` (`$9.99/mo`, compare-at `$12.99/mo`) is included in the due-today total while retaining its `/mo` billing label in the review panel and checkout renewal disclosure (`$9.99/month`).
- `Fast Shipping` is `$0.00` (`FREE`) with a `$5.99` compare-at benchmark whenever hardware items are present in the bundle.
- `Wyze Sense Hub` (`$0.00` `Free`, compare-at `$29.92`) is automatically included at quantity `1` when at least one `Wyze Sense Motion Sensor` is selected and removed when motion sensors drop to zero.
- Financing displays `Math.ceil(total / 12)` monthly estimate (`$15.66/mo` on the seeded `$187.89` bundle).

### Persistence & Validation

- Storage key: `security-bundle-builder:v1` with `{ version: 1, configuration }`.
- `validateConfiguration` rejects non-object records, unsupported versions, invalid `expandedStepId`, unknown `variantId`s, non-integer/negative quantities, and quantities exceeding `maxQuantity`, while preserving valid selections when unknown/removed product IDs are ignored.
- `syncIncludedProducts` reconciles required companion items (`sense-hub`) on hydration.
- Storage `getItem` / `setItem` errors (private browsing, disabled storage, quota limits) are caught safely; failed saves surface an explicit error status rather than a false confirmation.

### Visual & Design Assumptions

- External Notion specification pages and authenticated Figma inspect panels were inaccessible in the offline/unauthenticated environment; visual proportions, copy, pricing, and layout patterns were derived from the provided Figma canvas screenshot (`Frame 1735`, `Frame 1736`, and `iPhone 13 & 14 - 35`) and layout schematic.
- Product images in `public/assets/products/` are original studio-style WebP assets created specifically for this prototype, paired with self-hosted variable DM Sans (`OFL.txt`) aliased as `'Bundle Sans'`.

## Verification Summary & Known Limitations

- **Unit & Integration (`npm run test:coverage`)**: 19 / 19 tests passed across `src/domain/domain.test.ts` and `src/components/BundleBuilder.test.tsx`; domain coverage: `97.05%` statements, `94.23%` branches, `100%` functions, `99.12%` lines.
- **Playwright E2E (`npm run test:e2e`)**:
  - **Chromium**: 20 / 20 passed (11 functional/stress/axe-core E2E tests and 9 responsive viewport widths from `320px` to `1920px`).
  - **WebKit**: 20 / 20 passed.
  - **Firefox**: Blocked locally on Windows 11 Insider build `10.0.26300` due to Playwright `firefox-1572` crashing during `browserContext.newPage()` (`RenderCompositorSWGL failed mapping default framebuffer`). Firefox remains enabled in `playwright.config.ts` and `.github/workflows/ci.yml` for standard CI runners (`windows-latest`).
- **Known Limitations**: Checkout is a frontend prototype confirmation modal without payment gateway integration; direct Figma token extraction was unavailable without Figma authentication.
=======
# Security-System-Bundle-Builder
A responsive security bundle builder built with React, TypeScript, Tailwind CSS, and Zustand, featuring multi-step product selection, independent variant quantities, real-time pricing, synchronized cart management, and persistent configurations.
>>>>>>> 282a79c9f1ecac548b01d97058c9a9fd6ffd563d
