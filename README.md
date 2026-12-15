# `editorial-calculators-core`

[![npm version](https://img.shields.io/npm/v/editorial-calculators-core.svg)](https://www.npmjs.com/package/editorial-calculators-core)
[![CI](https://github.com/drmail/editorial-calculators-core/actions/workflows/ci.yml/badge.svg)](https://github.com/drmail/editorial-calculators-core/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

Zero-dependency, deterministic ESM calculation engines (MIT) powering nine real-world planning tools across four editorial sites. TypeScript definitions are included (`src/index.d.ts`). Works in Node.js >= 18 and in browsers.

```bash
npm install editorial-calculators-core
```

| Site | Calculators | Interactive tool |
|---|---|---|
| retetedupaingrediente.ro | `calculateSarmale`, `calculateOvenRoastTime`, `calculateCakePanConversion` | [Sarmale](https://retetedupaingrediente.ro/unelte/calculator-sarmale/), [Roast time](https://retetedupaingrediente.ro/unelte/calculator-timp-friptura-cuptor/), [Cake pans](https://retetedupaingrediente.ro/unelte/calculator-tava-tort-prajituri/) |
| evergreen.tips | `calculateJuiceYield`, `calculateJuiceCostRoi` | [Juice yield](https://evergreen.tips/juice-yield-calculator/), [Juice cost](https://evergreen.tips/tools/juice-yield-cost-calculator/) |
| topweavehairstyles.com | `calculateWeaveBundles`, `calculateSewInAnnualCost` | [Bundles](https://topweavehairstyles.com/tools/weave-bundle-length-calculator/), [Sew-in cost](https://topweavehairstyles.com/tools/sew-in-cost-and-maintenance-calculator/) |
| perfectweddingtips.com | `calculateWeddingBar`, `calculateWeddingBudget` | [Alcohol](https://perfectweddingtips.com/wedding-alcohol-calculator/), [Budget](https://perfectweddingtips.com/wedding-budget-calculator/) |

## Two validation styles

- **v1.0 (`calculateSarmale`, `calculateWeddingBar`, `calculateJuiceYield`, `calculateWeaveBundles`)** clamp out-of-range numbers and fall back to defaults. They never throw.
- **v1.1 (`calculateOvenRoastTime`, `calculateCakePanConversion`, `calculateJuiceCostRoi`, `calculateSewInAnnualCost`, `calculateWeddingBudget`)** are strict. They throw `TypeError` (wrong type, unknown id) or `RangeError` (out of range) instead of silently guessing.

## Provenance and accuracy

The RDI roast planner, RDI cake-pan converter and TopWeave sew-in cost engine are ports of the production formulas. The calculator output was checked against the live site code over 7,590 input combinations (every cut, method, oven and start temperature; all pan-shape pairs; all method, hair, metro and tip combinations) with 0 differences in the exported fields. One deliberate difference: when `bone` is omitted, `calculateOvenRoastTime` uses the cut's default (as the site UI does), whereas the site's raw function defaults to boneless.

`calculateWeddingBudget` ports the site's largest-remainder allocation and tier presets. `calculateJuiceCostRoi` is new: it composes the verified yield model with *your* juicer price and *your* local store price. The default `storeJuicePer8ozUsd = 4` is an editable planning assumption, not a statistic. Cost bands in `calculateSewInAnnualCost` are illustrative US salon planning ranges, not survey data.

## Usage

```js
import {
  calculateSarmale,
  calculateOvenRoastTime,
  calculateCakePanConversion,
  calculateJuiceYield,
  calculateJuiceCostRoi,
  calculateWeaveBundles,
  calculateSewInAnnualCost,
  calculateWeddingBar,
  calculateWeddingBudget,
  buildAttributionSnippet,
} from 'editorial-calculators-core';

calculateSarmale({ guests: 12, piecesPerGuest: 5 });
// -> { totalPieces: 60, meatKg: 1.92, recommendedPotLiters: 6, ... }

calculateOvenRoastTime({ cutId: 'ceafa-porc', weightKg: 2, serveTime: '14:00' });
// -> { totalCookMin: 120, mainTempC: 180, restMin: 15, portions: 8,
//      schedule: { preheat: '11:30', intoOven: '11:45', outOfOven: '13:45', serve: '14:00', ... } }

calculateCakePanConversion({
  sourcePan: { shape: 'round', diameterCm: 20 },
  targetPan: { shape: 'round', diameterCm: 26 },
  ingredients: [
    { name: 'Eggs', qty: 6, unit: 'pcs', isEgg: true },
    { name: 'Sugar', qty: 180, unit: 'g' },
  ],
});
// -> { rawFactor: 1.69, targetEggs: 10, recommendedTempC: 165, estimatedBakeMin: 40,
//      ingredients: [{ name: 'Eggs', scaledQty: 10 }, { name: 'Sugar', scaledQty: 300 }], ... }

calculateJuiceYield({ produceGrams: 1000, juicerType: 'cold_press', produceCategory: 'citrus' });
calculateJuiceCostRoi({ juicerPriceUsd: 300, produceGramsPerBatch: 1500, batchesPerWeek: 4, storeJuicePer8ozUsd: 4 });
// -> { homeCostPer8ozUsd: 1.47, weeklySavingsUsd: 46.6, breakEvenWeeks: 7, ... }

calculateWeaveBundles({ lengthInches: 22, texture: 'body_wave', installType: 'closure_sew_in' });
calculateSewInAnnualCost({ methodId: 'closure', hairTierId: 'virgin', lengthInches: 18, metroId: 'national' });
// -> { dayOneTotal: 812, costPerWeek: 109.86, cyclesPerYear: 6, annualTotal: 4827, ... }

calculateWeddingBar({ guests: 100, hours: 5, style: 'full_bar' });
calculateWeddingBudget({ totalUsd: 35000, guests: 100, tier: 'classic' });
// -> { allocation: { venue: 15750, photo: 4200, attire: 3150, flowers: 3500,
//      music: 2800, planner: 2100, buffer: 3500 }, perGuestUsd: 350, ... }

// Strict calculators throw on bad input:
calculateOvenRoastTime({ weightKg: 25 }); // RangeError: weightKg must be between 0.4 and 10.
```

## Optional clean attribution

Attribution is optional under the MIT License. If you choose to credit a methodology page, `buildAttributionSnippet({ tool: 'weddingBudget', includeLink: true })` returns a single descriptive link with `rel="nofollow noopener noreferrer"`, in line with Google's Link Spam Policy (no hidden links, no keyword-stuffed anchors, no tracking parameters). Valid `tool` values: `sarmale`, `weddingBar`, `juiceYield`, `weaveBundles`, `ovenRoast`, `cakePan`, `juiceCostRoi`, `sewInCost`, `weddingBudget`.

## Test

```bash
npm test   # node scripts/check-dts-parity.mjs && node --test test/*.test.mjs
```

## Changelog

See [CHANGELOG.md](./CHANGELOG.md). Releases are published from GitHub Actions with npm OIDC Trusted Publishing and provenance attestations.
