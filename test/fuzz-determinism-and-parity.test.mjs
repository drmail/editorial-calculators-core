import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import * as core from '../src/index.mjs';
import { checkDtsParity, parseDtsStringUnion } from '../scripts/check-dts-parity.mjs';

const {
  ROAST_CUTS,
  SEW_IN_METHODS,
  WEDDING_BUDGET_CATEGORIES,
  buildAttributionSnippet,
  calculateCakePanConversion,
  calculateJuiceCostRoi,
  calculateJuiceYield,
  calculateOvenRoastTime,
  calculateSarmale,
  calculateSewInAnnualCost,
  calculateWeddingBar,
  calculateWeddingBudget,
  calculateWeaveBundles
} = core;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DTS_PATH = path.resolve(__dirname, '..', 'src', 'index.d.ts');

/**
 * Deterministic 32-bit Mulberry32 PRNG: 0 Math.random(), 0 flakes, 100% reproducible.
 */
function createRng(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    float: (min, max) => min + next() * (max - min),
    int: (min, max) => Math.floor(min + next() * (max - min + 1)),
    pick: arr => arr[Math.floor(next() * arr.length)],
    bool: () => next() >= 0.5
  };
}

function assertAllFiniteNumbers(obj, label) {
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === 'number') {
      assert.ok(Number.isFinite(v), `${label}.${k} must be finite (got ${v})`);
    } else if (v && typeof v === 'object' && !Array.isArray(v)) {
      assertAllFiniteNumbers(v, `${label}.${k}`);
    } else if (Array.isArray(v)) {
      v.forEach((item, idx) => {
        if (item && typeof item === 'object') assertAllFiniteNumbers(item, `${label}.${k}[${idx}]`);
      });
    }
  }
}

const FUZZ_ITERS = 400;
const BASE_SEED = 0x20261203;

test('FUZZ-01: calculateSarmale seeded boundary, clamping, rounding & monotonicity invariants', () => {
  const rng = createRng(BASE_SEED + 1);
  const cabbages = ['murata', 'dulce', 'invalid', undefined];
  for (let i = 0; i < FUZZ_ITERS; i++) {
    const guests = i < 20 ? rng.pick([-50, 0, 1, 200, 999, NaN, Infinity, '15']) : rng.float(-10, 240);
    const piecesPerGuest = i < 20 ? rng.pick([-3, 0, 2, 12, 99, NaN, '6']) : rng.float(0, 16);
    const cabbageType = rng.pick(cabbages);
    const r1 = calculateSarmale({ guests, piecesPerGuest, cabbageType });
    const r2 = calculateSarmale({ guests, piecesPerGuest, cabbageType });
    assert.deepEqual(r1, r2, 'must be deterministic');
    assertAllFiniteNumbers(r1, `sarmale[${i}]`);
    assert.ok(r1.guests >= 1 && r1.guests <= 200 && Number.isInteger(r1.guests));
    assert.ok(r1.piecesPerGuest >= 2 && r1.piecesPerGuest <= 12 && Number.isInteger(r1.piecesPerGuest));
    assert.equal(r1.totalPieces, r1.guests * r1.piecesPerGuest);
    assert.ok(r1.recommendedPotLiters >= 4 && Number.isInteger(r1.recommendedPotLiters));
    assert.ok(r1.meatKg > 0 && Math.abs(r1.meatKg * 100 - Math.round(r1.meatKg * 100)) < 1e-9);
    assert.ok(r1.cabbageKg > 0 && Math.abs(r1.cabbageKg * 100 - Math.round(r1.cabbageKg * 100)) < 1e-9);
  }

  // Monotonicity & cabbage type ratio invariant
  for (let g = 1; g < 200; g += 7) {
    const a = calculateSarmale({ guests: g, piecesPerGuest: 5, cabbageType: 'murata' });
    const b = calculateSarmale({ guests: g + 1, piecesPerGuest: 5, cabbageType: 'murata' });
    const sweet = calculateSarmale({ guests: g, piecesPerGuest: 5, cabbageType: 'dulce' });
    assert.ok(b.totalPieces > a.totalPieces && b.meatKg >= a.meatKg && b.recommendedPotLiters >= a.recommendedPotLiters);
    assert.ok(sweet.cabbageKg <= a.cabbageKg, 'dulce cabbage density (0.048) must not exceed murata (0.055)');
  }
});

test('FUZZ-02: calculateWeddingBar seeded boundary, share normalization & monotonicity invariants', () => {
  const rng = createRng(BASE_SEED + 2);
  for (let i = 0; i < FUZZ_ITERS; i++) {
    const guests = i < 20 ? rng.pick([-5, 0, 10, 1000, 5000, NaN]) : rng.float(1, 1200);
    const hours = i < 20 ? rng.pick([-1, 0, 1, 10, 25, NaN]) : rng.float(0.5, 12);
    const style = rng.pick(['full_bar', 'beer_wine', 'unknown']);
    const zeroAll = i % 25 === 0;
    const wineShare = zeroAll ? 0 : rng.float(-0.2, 1.2);
    const beerShare = zeroAll ? 0 : rng.float(-0.2, 1.2);
    const liquorShare = zeroAll ? 0 : rng.float(-0.2, 1.2);
    const r = calculateWeddingBar({ guests, hours, style, wineShare, beerShare, liquorShare });
    assertAllFiniteNumbers(r, `weddingBar[${i}]`);
    assert.ok(r.guests >= 10 && r.guests <= 1000 && Number.isInteger(r.guests));
    assert.ok(r.hours >= 1 && r.hours <= 10);
    assert.ok(r.totalDrinks >= r.guests * 2);
    assert.equal(r.champagneToastBottles750ml, Math.ceil(r.guests / 6));
    assert.equal(r.iceLbs, Math.ceil(r.guests * 1.5));
    if (r.style === 'beer_wine') assert.equal(r.liquorBottles750ml, 0);
    assert.ok(r.wineBottles750ml >= 0 && r.beerUnits12oz >= 0 && r.liquorBottles750ml >= 0);
    assert.ok(r.wineBottles750ml + r.beerUnits12oz + r.liquorBottles750ml > 0);
  }
});

test('FUZZ-03: calculateJuiceYield & calculateJuiceCostRoi unit conversion (ml->oz->8oz) & ROI parity', () => {
  const rng = createRng(BASE_SEED + 3);
  const categories = ['citrus', 'apples_pears', 'leafy_greens', 'root_veg', 'cucumber_celery'];
  const juicers = ['cold_press', 'centrifugal'];

  for (let i = 0; i < FUZZ_ITERS; i++) {
    const produceGrams = i < 15 ? rng.pick([50, 25000, 0, -100, 99999, NaN]) : rng.float(50, 25000);
    const juicerType = rng.pick(juicers);
    const produceCategory = rng.pick(categories);
    const costPerKgUsd = i < 15 ? rng.pick([0, 100, -5, 500, NaN]) : rng.float(0, 100);
    const y = calculateJuiceYield({ produceGrams, juicerType, produceCategory, costPerKgUsd });
    assertAllFiniteNumbers(y, `juiceYield[${i}]`);
    assert.ok(y.produceGrams >= 50 && y.produceGrams <= 25000);
    assert.ok(y.yieldMl > 0 && Number.isInteger(y.yieldMl));
    // Exact ml -> US fl oz conversion accuracy within 1-decimal rounding tolerance
    assert.ok(Math.abs(y.yieldOz - y.yieldMl / 29.5735) <= 0.0501, 'ml->oz conversion drift');
    assert.ok(Math.abs(y.servings8oz - y.yieldOz / 8) <= 0.0501, 'oz->8oz servings drift');
    assert.ok(y.produceCostUsd >= 0 && y.costPer8ozUsd >= 0);

    // Cold-press always yields >= centrifugal for same produce & weight
    const cp = calculateJuiceYield({ produceGrams: y.produceGrams, juicerType: 'cold_press', produceCategory, costPerKgUsd: 4.5 });
    const cf = calculateJuiceYield({ produceGrams: y.produceGrams, juicerType: 'centrifugal', produceCategory, costPerKgUsd: 4.5 });
    assert.ok(cp.yieldMl >= cf.yieldMl);

    // ROI composition parity on valid strict-domain inputs
    const juicerPriceUsd = i % 20 === 0 ? 0 : Number(rng.float(0, 10000).toFixed(2));
    const batchesPerWeek = Number(rng.float(0.25, 21).toFixed(2));
    const storeJuicePer8ozUsd = Number(rng.float(0.1, 50).toFixed(2));
    const roi = calculateJuiceCostRoi({
      juicerPriceUsd,
      produceGramsPerBatch: y.produceGrams,
      batchesPerWeek,
      juicerType,
      produceCategory,
      costPerKgUsd: Math.min(100, Math.max(0, Number.isFinite(costPerKgUsd) ? costPerKgUsd : 4.5)),
      storeJuicePer8ozUsd
    });
    assertAllFiniteNumbers(roi, `juiceRoi[${i}]`);
    assert.equal(roi.yieldMlPerBatch, y.yieldMl);
    assert.equal(roi.servings8ozPerBatch, y.servings8oz);
    if (roi.weeklySavingsUsd <= 0) {
      assert.equal(roi.breakEvenWeeks, null);
    } else if (juicerPriceUsd === 0) {
      assert.equal(roi.breakEvenWeeks, 0);
    } else {
      assert.equal(roi.breakEvenWeeks, Math.ceil(juicerPriceUsd / roi.weeklySavingsUsd));
    }
    const expectedNet = Math.round((roi.weeklySavingsUsd * 52 - juicerPriceUsd + Number.EPSILON) * 100) / 100;
    assert.ok(Math.abs(roi.firstYearNetSavingsUsd - expectedNet) <= 0.011);
  }
});

test('FUZZ-04: calculateWeaveBundles seeded bounds, weight parity & length monotonicity', () => {
  const rng = createRng(BASE_SEED + 4);
  const textures = ['body_wave', 'silky_straight', 'deep_curly', 'kinky_curly', 'other'];
  const installs = ['closure_sew_in', 'frontal_sew_in', 'traditional_sew_in', 'other'];
  const heads = ['petite', 'average', 'large', 'other'];

  for (let i = 0; i < FUZZ_ITERS; i++) {
    const lengthInches = i < 15 ? rng.pick([0, 8, 14, 20, 26, 32, 60, NaN]) : rng.float(4, 38);
    const texture = rng.pick(textures);
    const installType = rng.pick(installs);
    const headSize = rng.pick(heads);
    const r = calculateWeaveBundles({ lengthInches, texture, installType, headSize });
    assertAllFiniteNumbers(r, `weave[${i}]`);
    assert.ok(r.lengthInches >= 8 && r.lengthInches <= 32);
    assert.ok(r.recommendedBundles >= 2 && r.recommendedBundles <= 6 && Number.isInteger(r.recommendedBundles));
    assert.equal(r.totalWeightGrams, r.recommendedBundles * 100);
  }

  for (const texture of textures.slice(0, 4)) {
    for (const installType of installs.slice(0, 3)) {
      let prev = 0;
      for (let len = 8; len <= 32; len += 2) {
        const cur = calculateWeaveBundles({ lengthInches: len, texture, installType, headSize: 'average' }).recommendedBundles;
        assert.ok(cur >= prev, `non-monotonic bundle count at ${len}" (${texture}/${installType})`);
        prev = cur;
      }
    }
  }
});

test('FUZZ-05: calculateOvenRoastTime seeded timing, schedule wrap-around & strict rejection', () => {
  const rng = createRng(BASE_SEED + 5);
  const cutIds = Object.keys(ROAST_CUTS);
  const methods = ['tava-acoperita', 'punga-copt', 'slow-roast', 'clasic-descoperit'];
  const ovens = ['electric-static', 'electric-ventilat', 'gaz'];
  const starts = ['temperat', 'frigider'];
  const donenesses = ['medium-rare', 'medium', 'bine-facuta'];
  const bones = [undefined, 'dezosat', 'cu-os'];
  const hhmmRe = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

  for (let i = 0; i < FUZZ_ITERS; i++) {
    const cutId = rng.pick(cutIds);
    const weightKg = Number(rng.float(0.4, 10).toFixed(2));
    const method = rng.pick(methods);
    const oven = rng.pick(ovens);
    const startTemp = rng.pick(starts);
    const doneness = rng.pick(donenesses);
    const bone = rng.pick(bones);
    const serveTime = `${String(rng.int(0, 23)).padStart(2, '0')}:${String(rng.int(0, 59)).padStart(2, '0')}`;

    const r = calculateOvenRoastTime({ cutId, weightKg, bone, method, oven, startTemp, doneness, serveTime });
    assertAllFiniteNumbers(r, `roast[${i}]`);
    assert.ok(r.totalCookMin >= 15 && r.totalCookMin % 5 === 0);
    assert.equal(r.coveredMin + r.brownMin, r.totalCookMin);
    assert.equal(r.totalWithRestMin, r.totalCookMin + r.restMin);
    assert.ok(r.mainTempC >= 135 && r.mainTempC <= 220 && r.mainTempC % 5 === 0);
    assert.ok(r.brownTempC % 5 === 0);
    assert.equal(r.cookedKg, Number((weightKg * ROAST_CUTS[cutId].yieldRatio).toFixed(2)));
    assert.ok(r.portions >= 2 && Number.isInteger(r.portions));
    assert.match(r.schedule.takeOutOfFridge, hhmmRe);
    assert.match(r.schedule.preheat, hhmmRe);
    assert.match(r.schedule.intoOven, hhmmRe);
    assert.match(r.schedule.outOfOven, hhmmRe);
    assert.equal(r.schedule.serve, serveTime);
    if (r.brownMin > 0) assert.match(r.schedule.uncover, hhmmRe);
    else assert.equal(r.schedule.uncover, null);
  }

  // Monotonicity in weight
  for (const cutId of cutIds) {
    const light = calculateOvenRoastTime({ cutId, weightKg: 1.0 });
    const heavy = calculateOvenRoastTime({ cutId, weightKg: 4.0 });
    assert.ok(heavy.totalCookMin >= light.totalCookMin && heavy.cookedKg > light.cookedKg && heavy.portions >= light.portions);
  }

  // Strict invalid-input rejection
  assert.throws(() => calculateOvenRoastTime({ weightKg: 0.39 }), RangeError);
  assert.throws(() => calculateOvenRoastTime({ weightKg: 10.01 }), RangeError);
  assert.throws(() => calculateOvenRoastTime({ serveTime: '24:00' }), RangeError);
  assert.throws(() => calculateOvenRoastTime({ serveTime: '12:60' }), RangeError);
  assert.throws(() => calculateOvenRoastTime({ cutId: 'invalid-cut' }), TypeError);
});

test('FUZZ-06: calculateCakePanConversion seeded geometry, rounding ladder & identity symmetry', () => {
  const rng = createRng(BASE_SEED + 6);
  const shapes = ['round', 'square', 'rectangle', 'loaf'];
  const heightModes = ['same', 'taller', 'thinner'];
  const randomPan = () => {
    const shape = rng.pick(shapes);
    if (shape === 'round') return { shape, diameterCm: Number(rng.float(10, 45).toFixed(1)) };
    if (shape === 'square') return { shape, sideCm: Number(rng.float(10, 45).toFixed(1)) };
    return { shape, lengthCm: Number(rng.float(10, 55).toFixed(1)), widthCm: Number(rng.float(6, 50).toFixed(1)) };
  };

  for (let i = 0; i < FUZZ_ITERS; i++) {
    const sourcePan = randomPan();
    const targetPan = randomPan();
    const heightMode = rng.pick(heightModes);
    const baseTempC = rng.int(120, 260);
    const baseBakeMin = rng.int(10, 240);
    const roundEggs = rng.bool();
    const ingredients = [
      { name: 'Eggs', qty: rng.int(1, 10), unit: 'buc', isEgg: true },
      { name: 'Flour', qty: Number(rng.float(15, 1200).toFixed(1)), unit: 'g' },
      { name: 'Milk', qty: Number(rng.float(5, 800).toFixed(1)), unit: 'ml' },
      { name: 'Baking powder', qty: Number(rng.float(0.5, 4).toFixed(2)), unit: 'tsp' }
    ];

    const r = calculateCakePanConversion({ sourcePan, targetPan, heightMode, baseTempC, baseBakeMin, roundEggs, ingredients });
    assertAllFiniteNumbers(r, `cakePan[${i}]`);
    assert.ok(r.sourceAreaCm2 > 0 && r.targetAreaCm2 > 0);
    assert.ok(r.rawFactor > 0 && r.effectiveFactor > 0);
    assert.equal(r.recommendedTempFanC, r.recommendedTempC - 15);
    assert.ok(r.estimatedBakeMin >= 10);
    assert.ok(r.targetEggs >= 1 && Number.isInteger(r.targetEggs));
    assert.equal(r.ingredients.length, ingredients.length);

    // Rounding ladder invariants
    for (const ing of r.ingredients) {
      if (ing.isEgg && roundEggs) assert.ok(Number.isInteger(ing.scaledQty) && ing.scaledQty >= 1);
      if ((ing.unit === 'g' || ing.unit === 'ml') && ing.scaledQty >= 100) {
        assert.equal(ing.scaledQty % 5, 0, `${ing.name} >=100 ${ing.unit} must round to multiple of 5`);
      }
      if (ing.unit === 'tsp') {
        assert.ok(Math.abs(ing.scaledQty * 4 - Math.round(ing.scaledQty * 4)) < 1e-9, 'non-g/ml must round to 0.25 step');
      }
    }
  }

  // Identity pan conversion symmetry
  const id = calculateCakePanConversion({
    sourcePan: { shape: 'round', diameterCm: 24 },
    targetPan: { shape: 'round', diameterCm: 24 },
    heightMode: 'same',
    ingredients: [{ name: 'Eggs', qty: 4, unit: 'buc', isEgg: true }]
  });
  assert.equal(id.rawFactor, 1);
  assert.equal(id.effectiveFactor, 1);
  assert.equal(id.deltaPct, 0);
  assert.equal(id.targetEggs, 4);
});

test('FUZZ-07: calculateSewInAnnualCost seeded accounting identities & DIY/BYO invariants', () => {
  const rng = createRng(BASE_SEED + 7);
  const methods = Object.keys(SEW_IN_METHODS);
  const tiers = ['virgin', 'raw', 'budget', 'byo'];
  const metros = ['national', 'major', 'boutique', 'diy'];
  const tips = [0, 15, 18, 20];

  for (let i = 0; i < FUZZ_ITERS; i++) {
    const methodId = rng.pick(methods);
    const hairTierId = rng.pick(tiers);
    const lengthInches = Number(rng.float(12, 30).toFixed(1));
    const metroId = rng.pick(metros);
    const wearWeeks = rng.bool() ? undefined : rng.int(2, 12);
    const includeMaintenance = rng.bool();
    const includeTakedown = rng.bool();
    const tipPct = rng.pick(tips);

    const r = calculateSewInAnnualCost({
      methodId,
      hairTierId,
      lengthInches,
      metroId,
      wearWeeks,
      includeMaintenance,
      includeTakedown,
      tipPct
    });
    assertAllFiniteNumbers(r, `sewIn[${i}]`);
    assert.equal(r.dayOneTotal, r.hairTotal + r.installLabor + Math.round((metroId === 'diy' ? 0 : (r.installLabor * tipPct) / 100)));
    assert.equal(r.annualTotal, r.annualHairSpend + r.annualSalonAndCareSpend);
    assert.equal(r.costPerWeek, Math.round((r.trueCycleCost / r.wearWeeks) * 100) / 100);
    assert.ok(r.cyclesPerYear >= 3 && r.cyclesPerYear <= 12);
    assert.ok(r.bundlesNeeded >= 2 && r.bundlesNeeded <= 5);
    if (hairTierId === 'byo') {
      assert.equal(r.hairTotal, 0);
      assert.equal(r.annualHairSpend, 0);
    }
    if (metroId === 'diy') assert.equal(r.totalTip, 0);
    if (!includeMaintenance) assert.equal(r.maintenanceCost, 0);
    if (!includeTakedown) assert.equal(r.takedownCost, 0);
  }
});

test('FUZZ-08: calculateWeddingBudget largest-remainder exact dollar conservation across 400 seeded vectors', () => {
  const rng = createRng(BASE_SEED + 8);
  const tiers = ['essential', 'classic', 'luxury'];

  for (let i = 0; i < FUZZ_ITERS; i++) {
    const totalUsd = Number(rng.float(1000, 10_000_000).toFixed(2));
    const guests = rng.int(1, 2000);
    const useCustom = rng.bool();
    const input = useCustom
      ? {
          totalUsd,
          guests,
          percentages: Array.from({ length: WEDDING_BUDGET_CATEGORIES.length }, (_, idx) =>
            idx === 0 ? Number(rng.float(0.1, 100).toFixed(3)) : Number(rng.float(0, 100).toFixed(3))
          )
        }
      : { totalUsd, guests, tier: rng.pick(tiers) };

    const r = calculateWeddingBudget(input);
    assertAllFiniteNumbers(r, `weddingBudget[${i}]`);
    const allocatedKeys = Object.keys(r.allocation);
    assert.deepEqual(allocatedKeys, [...WEDDING_BUDGET_CATEGORIES]);
    const sumAllocated = Object.values(r.allocation).reduce((a, b) => a + b, 0);
    assert.equal(sumAllocated, r.totalUsd, `largest-remainder conservation failed at iter ${i}`);
    for (const v of Object.values(r.allocation)) {
      assert.ok(Number.isInteger(v) && v >= 0);
    }
    assert.equal(r.perGuestUsd, Math.round(r.totalUsd / r.guests));
    assert.equal(r.venuePerGuestUsd, Math.round(r.allocation.venue / r.guests));
  }
});

test('PARITY-09: ESM <-> src/index.d.ts parity passes live & fails closed on synthetic drift + attribution safety', () => {
  const dtsSource = fs.readFileSync(DTS_PATH, 'utf8');
  const live = checkDtsParity({ mod: core, dtsSource });
  assert.equal(live.ok, true, `Live parity issues: ${live.issues.join('; ')}`);
  assert.equal(live.runtimeCount, 13);
  assert.equal(live.dtsCount, 13);
  assert.equal(live.unionCount, 4);

  // Synthetic drift checks: missing export, extra ghost export, kind mismatch, union drift
  const missingReport = checkDtsParity({
    mod: { ...core, calculateUndocumented: () => 0 },
    dtsSource
  });
  assert.equal(missingReport.ok, false);
  assert.ok(missingReport.issues.some(i => i.includes('calculateUndocumented')));

  const extraDtsReport = checkDtsParity({
    mod: core,
    dtsSource: `${dtsSource}\nexport function calculateGhostTool(): number;\n`
  });
  assert.equal(extraDtsReport.ok, false);
  assert.ok(extraDtsReport.issues.some(i => i.includes('calculateGhostTool')));

  const kindMismatchReport = checkDtsParity({
    mod: { ...core, calculateSarmale: 123 },
    dtsSource
  });
  assert.equal(kindMismatchReport.ok, false);
  assert.ok(kindMismatchReport.issues.some(i => i.includes('Kind mismatch for calculateSarmale')));

  assert.ok(dtsSource.includes("| 'buffer'"), 'precondition: synthetic drift anchor missing from index.d.ts');
  const unionDriftReport = checkDtsParity({
    mod: core,
    dtsSource: dtsSource.replace("| 'buffer'", '')
  });
  assert.equal(unionDriftReport.ok, false);
  assert.ok(unionDriftReport.issues.some(i => i.includes('WeddingBudgetCategory')));

  // Attribution link safety invariant across all 9 tools + unknown fallback
  const tools = [
    'sarmale', 'weddingBar', 'juiceYield', 'weaveBundles',
    'ovenRoast', 'cakePan', 'juiceCostRoi', 'sewInCost', 'weddingBudget', 'unknown_tool'
  ];
  for (const tool of tools) {
    const html = buildAttributionSnippet({ tool, includeLink: true });
    assert.match(html, /rel="nofollow noopener noreferrer"/);
    assert.match(html, /href="https:\/\//);
    const plain = buildAttributionSnippet({ tool, includeLink: false });
    assert.doesNotMatch(plain, /<a\b/i);
  }
});

test('PARITY-10: d.ts-only unions (AttributionTool, PanShape) are derived from index.d.ts and behaviourally enforced', () => {
  const dtsSource = fs.readFileSync(DTS_PATH, 'utf8');

  const tools = parseDtsStringUnion(dtsSource, 'AttributionTool');
  assert.ok(Array.isArray(tools), 'AttributionTool union missing from src/index.d.ts');
  assert.equal(tools.length, 9);
  assert.equal(new Set(tools).size, tools.length, 'duplicate AttributionTool member');

  const fallbackHtml = buildAttributionSnippet({ tool: '__unknown__', includeLink: true });
  const seenUrls = new Set();
  const seenHtml = new Set();
  for (const tool of tools) {
    const html = buildAttributionSnippet({ tool, includeLink: true });
    if (tool !== 'weddingBar') {
      assert.notEqual(html, fallbackHtml, `${tool} silently falls back to weddingBar`);
    }
    const match = html.match(
      /^Methodology reference: <a href="(https:\/\/[^"]+)" rel="nofollow noopener noreferrer">[^<]+<\/a>$/
    );
    assert.ok(match, `${tool} attribution HTML failed policy-safe regex: ${html}`);
    const href = match[1];
    assert.equal(seenUrls.has(href), false, `${tool} duplicates another tool's URL (${href})`);
    seenUrls.add(href);
    assert.equal(seenHtml.has(html), false, `${tool} duplicates another tool's attribution HTML`);
    seenHtml.add(html);
    assert.doesNotMatch(buildAttributionSnippet({ tool, includeLink: false }), /<a\b/i);
  }

  const shapes = parseDtsStringUnion(dtsSource, 'PanShape');
  assert.ok(Array.isArray(shapes), 'PanShape union missing from src/index.d.ts');
  assert.equal(new Set(shapes).size, shapes.length, 'duplicate PanShape member');
  assert.deepEqual([...shapes].sort(), ['loaf', 'rectangle', 'round', 'square']);

  const panFor = shape =>
    shape === 'round' ? { shape, diameterCm: 24 }
    : shape === 'square' ? { shape, sideCm: 24 }
    : { shape, lengthCm: 30, widthCm: 20 };
  for (const shape of shapes) {
    const r = calculateCakePanConversion({
      sourcePan: panFor(shape),
      targetPan: panFor(shape),
      heightMode: 'same',
      ingredients: [{ name: 'Flour', qty: 200, unit: 'g' }]
    });
    assert.equal(r.rawFactor, 1, `${shape} identity factor`);
  }
  assert.throws(
    () => calculateCakePanConversion({ sourcePan: { shape: 'triangle' }, targetPan: panFor('round'), ingredients: [] }),
    TypeError
  );
});

test('FUZZ-10: extreme vectors across lenient v1.0 calculators + strict calculateWeddingBudget contract', () => {
  const rng = createRng(BASE_SEED + 10);
  const extremeVectors = [Number.MAX_SAFE_INTEGER, -0, 1e-9, '', null, {}, []];

  // Lenient v1.0 clamping calculators must never throw, stay deterministic, and emit only finite non-negative-zero numbers
  for (let i = 0; i < FUZZ_ITERS; i++) {
    const sarmaleInput = {
      guests: rng.pick(extremeVectors),
      piecesPerGuest: rng.pick(extremeVectors),
      cabbageType: rng.pick([...extremeVectors, 'murata', 'dulce'])
    };
    const s1 = calculateSarmale(sarmaleInput);
    const s2 = calculateSarmale(sarmaleInput);
    assert.deepEqual(s1, s2, `sarmale extreme[${i}] must be deterministic`);
    assertAllFiniteNumbers(s1, `sarmaleExtreme[${i}]`);
    assert.ok(s1.guests >= 1 && s1.guests <= 200 && Number.isInteger(s1.guests));
    assert.ok(s1.piecesPerGuest >= 2 && s1.piecesPerGuest <= 12 && Number.isInteger(s1.piecesPerGuest));
    assert.equal(s1.totalPieces, s1.guests * s1.piecesPerGuest);
    assert.ok(s1.cabbageType === 'murata' || s1.cabbageType === 'dulce');
    assert.ok(s1.recommendedPotLiters >= 4 && Number.isInteger(s1.recommendedPotLiters));

    const barInput = {
      guests: rng.pick(extremeVectors),
      hours: rng.pick(extremeVectors),
      style: rng.pick([...extremeVectors, 'full_bar', 'beer_wine']),
      wineShare: rng.pick(extremeVectors),
      beerShare: rng.pick(extremeVectors),
      liquorShare: rng.pick(extremeVectors)
    };
    const b1 = calculateWeddingBar(barInput);
    const b2 = calculateWeddingBar(barInput);
    assert.deepEqual(b1, b2, `weddingBar extreme[${i}] must be deterministic`);
    assertAllFiniteNumbers(b1, `weddingBarExtreme[${i}]`);
    assert.ok(b1.guests >= 10 && b1.guests <= 1000 && Number.isInteger(b1.guests));
    assert.ok(b1.hours >= 1 && b1.hours <= 10);
    assert.ok(b1.style === 'full_bar' || b1.style === 'beer_wine');
    assert.ok(b1.totalDrinks >= b1.guests * 2);
    assert.ok(b1.wineBottles750ml >= 0 && b1.beerUnits12oz >= 0 && b1.liquorBottles750ml >= 0);
    assert.ok(b1.wineBottles750ml + b1.beerUnits12oz + b1.liquorBottles750ml > 0);
    for (const [k, v] of Object.entries(b1)) {
      if (typeof v === 'number') assert.equal(Object.is(v, -0), false, `weddingBarExtreme[${i}].${k} leaked -0`);
    }

    const juiceInput = {
      produceGrams: rng.pick(extremeVectors),
      juicerType: rng.pick([...extremeVectors, 'cold_press', 'centrifugal']),
      produceCategory: rng.pick([...extremeVectors, 'citrus', 'leafy_greens']),
      costPerKgUsd: rng.pick(extremeVectors)
    };
    const j1 = calculateJuiceYield(juiceInput);
    const j2 = calculateJuiceYield(juiceInput);
    assert.deepEqual(j1, j2, `juiceYield extreme[${i}] must be deterministic`);
    assertAllFiniteNumbers(j1, `juiceYieldExtreme[${i}]`);
    assert.ok(j1.produceGrams >= 50 && j1.produceGrams <= 25000);
    assert.ok(j1.yieldMl > 0 && Number.isInteger(j1.yieldMl));
    assert.ok(j1.produceCostUsd >= 0 && j1.costPer8ozUsd >= 0);

    const weaveInput = {
      lengthInches: rng.pick(extremeVectors),
      texture: rng.pick([...extremeVectors, 'body_wave', 'silky_straight']),
      installType: rng.pick([...extremeVectors, 'closure_sew_in', 'frontal_sew_in']),
      headSize: rng.pick([...extremeVectors, 'petite', 'average', 'large'])
    };
    const w1 = calculateWeaveBundles(weaveInput);
    const w2 = calculateWeaveBundles(weaveInput);
    assert.deepEqual(w1, w2, `weaveBundles extreme[${i}] must be deterministic`);
    assertAllFiniteNumbers(w1, `weaveBundlesExtreme[${i}]`);
    assert.ok(w1.lengthInches >= 8 && w1.lengthInches <= 32 && Number.isInteger(w1.lengthInches));
    assert.ok(w1.recommendedBundles >= 2 && w1.recommendedBundles <= 6 && Number.isInteger(w1.recommendedBundles));
    assert.equal(w1.totalWeightGrams, w1.recommendedBundles * 100);
  }

  // calculateWeddingBudget is a v1.1 strict validator (requireNumber / requireOneOf in src/index.mjs:663-681).
  // Pin its exact per-field TypeError vs RangeError vs valid edge-percentage contract across all 7 extreme vectors.
  const isTypeErrNumeric = v => v === '' || v === null || (typeof v === 'object' && !Array.isArray(v));
  for (const vec of extremeVectors) {
    const expectedNumericErr = isTypeErrNumeric(vec) ? TypeError : RangeError;
    assert.throws(() => calculateWeddingBudget({ totalUsd: vec }), expectedNumericErr);
    assert.throws(() => calculateWeddingBudget({ guests: vec }), expectedNumericErr);
    assert.throws(() => calculateWeddingBudget({ tier: vec }), TypeError);
    assert.throws(() => calculateWeddingBudget({ percentages: vec }), TypeError);

    const pctsWithVec = [vec, 10, 10, 10, 10, 10, 10];
    if (isTypeErrNumeric(vec)) {
      assert.throws(() => calculateWeddingBudget({ percentages: pctsWithVec }), TypeError);
    } else if (vec === Number.MAX_SAFE_INTEGER) {
      assert.throws(() => calculateWeddingBudget({ percentages: pctsWithVec }), RangeError);
    } else {
      // -0, 1e-9, and [] (Number([]) === 0) fall within [0, 100] and conserve exact totalUsd
      const b1 = calculateWeddingBudget({ totalUsd: 35000, guests: 100, percentages: pctsWithVec });
      const b2 = calculateWeddingBudget({ totalUsd: 35000, guests: 100, percentages: pctsWithVec });
      assert.deepEqual(b1, b2, 'weddingBudget extreme percentage must be deterministic');
      assertAllFiniteNumbers(b1, 'weddingBudgetExtremePct');
      assert.equal(b1.tier, 'custom');
      assert.equal(b1.percentagesBalanced, false);
      assert.equal(Object.values(b1.allocation).reduce((a, b) => a + b, 0), b1.totalUsd);
    }
  }

  // Zero-sum extreme percentage arrays throw RangeError; ultra-tiny positive 1e-9 conserves 100% to venue
  assert.throws(() => calculateWeddingBudget({ percentages: [-0, -0, -0, -0, -0, -0, -0] }), RangeError);
  assert.throws(() => calculateWeddingBudget({ percentages: [[], [], [], [], [], [], []] }), RangeError);
  const tinyPct = calculateWeddingBudget({ totalUsd: 10000, guests: 50, percentages: [1e-9, -0, -0, -0, -0, -0, -0] });
  assertAllFiniteNumbers(tinyPct, 'weddingBudgetTinyPct');
  assert.equal(tinyPct.allocation.venue, 10000);
  assert.equal(Object.values(tinyPct.allocation).reduce((a, b) => a + b, 0), 10000);
});
