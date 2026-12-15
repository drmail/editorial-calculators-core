import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as api from '../src/index.mjs';
import {
  ROAST_CUTS,
  SEW_IN_METHODS,
  WEDDING_BUDGET_CATEGORIES,
  calculateSarmale,
  calculateWeddingBar,
  calculateJuiceYield,
  calculateWeaveBundles,
  calculateOvenRoastTime,
  calculateCakePanConversion,
  calculateJuiceCostRoi,
  calculateSewInAnnualCost,
  calculateWeddingBudget,
  buildAttributionSnippet,
} from '../src/index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');

function assertMaxDecimals(value, digits, label) {
  assert.ok(Number.isFinite(value), `${label} must be finite, got ${value}`);
  const scaled = value * 10 ** digits;
  assert.ok(
    Math.abs(scaled - Math.round(scaled)) < 1e-9,
    `${label}=${value} exceeds ${digits} decimal places`,
  );
}

describe('v1.0 clamping calculators: boundary, zero/negative & extreme inputs', () => {
  it('calculateSarmale handles zero, negative, extreme, Infinity and default args', () => {
    const def = calculateSarmale();
    assert.equal(def.guests, 10);
    assert.equal(def.piecesPerGuest, 5);
    assert.equal(def.cabbageType, 'murata');

    const min = calculateSarmale({ guests: 0, piecesPerGuest: 0, cabbageType: 'dulce' });
    assert.equal(min.guests, 1);
    assert.equal(min.piecesPerGuest, 2);
    assert.equal(min.totalPieces, 2);
    assert.equal(min.cabbageType, 'dulce');
    assert.equal(min.recommendedPotLiters, 4);
    assertMaxDecimals(min.meatKg, 2, 'min.meatKg');
    assertMaxDecimals(min.cabbageKg, 2, 'min.cabbageKg');

    const max = calculateSarmale({ guests: 99999, piecesPerGuest: 500 });
    assert.equal(max.guests, 200);
    assert.equal(max.piecesPerGuest, 12);
    assert.equal(max.totalPieces, 2400);
    assert.equal(max.meatKg, 76.8);
    assert.equal(max.recommendedPotLiters, 240);

    const nonFinite = calculateSarmale({ guests: Infinity, piecesPerGuest: -Infinity });
    assert.equal(nonFinite.guests, 10);
    assert.equal(nonFinite.piecesPerGuest, 5);
  });

  it('calculateWeddingBar handles zero shares, negative shares, extreme inputs and fractional hours', () => {
    const zeroShares = calculateWeddingBar({
      guests: 10,
      hours: 1,
      wineShare: 0,
      beerShare: 0,
      liquorShare: 0,
    });
    assert.equal(zeroShares.guests, 10);
    assert.equal(zeroShares.hours, 1);
    assert.equal(zeroShares.totalDrinks, 20);
    assert.equal(zeroShares.liquorBottles750ml, 0);
    assert.ok(zeroShares.wineBottles750ml > 0 && zeroShares.beerUnits12oz > 0);

    const beerWineZero = calculateWeddingBar({
      guests: 50,
      hours: 2.5,
      style: 'beer_wine',
      wineShare: -5,
      beerShare: -2,
      liquorShare: 1,
    });
    assert.equal(beerWineZero.style, 'beer_wine');
    assert.equal(beerWineZero.totalDrinks, 175);
    assert.equal(beerWineZero.liquorBottles750ml, 0);
    assert.ok(beerWineZero.wineBottles750ml > 0 && beerWineZero.beerUnits12oz > 0);

    const extreme = calculateWeddingBar({
      guests: 50000,
      hours: 99,
      style: 'invalid_style',
      wineShare: 999,
      beerShare: NaN,
      liquorShare: Infinity,
    });
    assert.equal(extreme.guests, 1000);
    assert.equal(extreme.hours, 10);
    assert.equal(extreme.style, 'full_bar');
    assert.equal(extreme.totalDrinks, 11000);
  });

  it('calculateJuiceYield handles min/max bounds, $0 produce, negative cost and prototype keys', () => {
    const free = calculateJuiceYield({
      produceGrams: 50,
      costPerKgUsd: 0,
      produceCategory: 'cucumber_celery',
    });
    assert.equal(free.produceGrams, 50);
    assert.equal(free.produceCostUsd, 0);
    assert.equal(free.costPer8ozUsd, 0);
    assertMaxDecimals(free.yieldOz, 1, 'free.yieldOz');
    assertMaxDecimals(free.servings8oz, 1, 'free.servings8oz');

    const neg = calculateJuiceYield({
      produceGrams: -500,
      costPerKgUsd: -25,
      juicerType: 'unknown',
      produceCategory: '__proto__',
    });
    assert.equal(neg.produceGrams, 50);
    assert.equal(neg.juicerType, 'cold_press');
    assert.equal(neg.produceCategory, 'citrus');
    assert.equal(neg.produceCostUsd, 0);

    const protoKeys = ['constructor', 'toString', 'hasOwnProperty'];
    for (const key of protoKeys) {
      const r = calculateJuiceYield({ produceCategory: key });
      assert.equal(r.produceCategory, 'citrus', `prototype key ${key} must fall back to citrus`);
    }

    const huge = calculateJuiceYield({ produceGrams: 1e9, costPerKgUsd: 9999 });
    assert.equal(huge.produceGrams, 25000);
    assert.equal(huge.produceCostUsd, 2500);
    assertMaxDecimals(huge.costPer8ozUsd, 2, 'huge.costPer8ozUsd');
  });

  it('calculateWeaveBundles is monotonic across all lengths 8..32 (including odd 19 and 25) and clamps 2..6', () => {
    let prev = 0;
    for (let len = 8; len <= 32; len += 1) {
      const r = calculateWeaveBundles({ lengthInches: len });
      assert.ok(
        r.recommendedBundles >= prev,
        `bundles dropped at length=${len}: ${r.recommendedBundles} < ${prev}`,
      );
      prev = r.recommendedBundles;
    }

    const minClamp = calculateWeaveBundles({
      lengthInches: -10,
      texture: 'deep_curly',
      installType: 'frontal_sew_in',
      headSize: 'petite',
    });
    assert.equal(minClamp.lengthInches, 8);
    assert.equal(minClamp.recommendedBundles, 2);
    assert.equal(minClamp.totalWeightGrams, 200);

    const maxClamp = calculateWeaveBundles({
      lengthInches: 99,
      texture: 'silky_straight',
      installType: 'traditional_sew_in',
      headSize: 'large',
    });
    assert.equal(maxClamp.lengthInches, 32);
    assert.equal(maxClamp.recommendedBundles, 6);
    assert.equal(maxClamp.totalWeightGrams, 600);
  });
});

describe('v1.1 strict calculators: boundaries, precision & wrap-around invariants', () => {
  it('calculateOvenRoastTime handles midnight wrap-around, bone overrides, 3.5 kg threshold and all 10 cuts', () => {
    const midnight = calculateOvenRoastTime({
      cutId: 'ceafa-porc',
      weightKg: 2,
      serveTime: '00:15',
    });
    assert.equal(midnight.schedule.serve, '00:15');
    assert.equal(midnight.schedule.outOfOven, '00:00');
    assert.equal(midnight.schedule.intoOven, '22:00');
    assert.equal(midnight.schedule.preheat, '21:45');
    assert.equal(midnight.schedule.takeOutOfFridge, '21:15');

    const boneInPork = calculateOvenRoastTime({ cutId: 'ceafa-porc', weightKg: 2, bone: 'cu-os' });
    const bonelessPork = calculateOvenRoastTime({ cutId: 'ceafa-porc', weightKg: 2, bone: 'dezosat' });
    assert.ok(boneInPork.totalCookMin > bonelessPork.totalCookMin);

    const bonelessLamb = calculateOvenRoastTime({ cutId: 'miel-cuptor', weightKg: 2, bone: 'dezosat' });
    const boneInLamb = calculateOvenRoastTime({ cutId: 'miel-cuptor', weightKg: 2, bone: 'cu-os' });
    assert.ok(bonelessLamb.totalCookMin < boneInLamb.totalCookMin);

    const chickenForcedBone = calculateOvenRoastTime({ cutId: 'pui-intreg', bone: 'dezosat' });
    assert.equal(chickenForcedBone.bone, 'cu-os');

    const underThreshold = calculateOvenRoastTime({ cutId: 'ceafa-porc', weightKg: 3.49 });
    const atThreshold = calculateOvenRoastTime({ cutId: 'ceafa-porc', weightKg: 3.5 });
    assert.equal(atThreshold.restMin - underThreshold.restMin, 5);

    for (const cutId of Object.keys(ROAST_CUTS)) {
      for (const weightKg of [0.4, 10]) {
        const r = calculateOvenRoastTime({ cutId, weightKg, serveTime: '0:00' });
        assert.ok(r.totalCookMin >= 15 && r.totalCookMin % 5 === 0, `${cutId}@${weightKg}`);
        assert.equal(r.coveredMin + r.brownMin, r.totalCookMin);
        assert.equal(r.totalWithRestMin, r.totalCookMin + r.restMin);
        assert.ok(r.portions >= 2);
        assertMaxDecimals(r.cookedKg, 2, `${cutId}@${weightKg}.cookedKg`);
      }
    }

    assert.throws(() => calculateOvenRoastTime({ serveTime: '24:00' }), RangeError);
    assert.throws(() => calculateOvenRoastTime({ serveTime: '12:60' }), RangeError);
    assert.throws(() => calculateOvenRoastTime({ serveTime: '-1:00' }), RangeError);
    assert.throws(() => calculateOvenRoastTime({ bone: 'half' }), TypeError);
    assert.throws(() => calculateOvenRoastTime({ startTemp: 'frozen' }), TypeError);
  });

  it('calculateCakePanConversion handles extreme scale factors, zero-qty ingredients and rounding tiers', () => {
    const scaleUp = calculateCakePanConversion({
      sourcePan: { shape: 'round', diameterCm: 10 },
      targetPan: { shape: 'round', diameterCm: 45 },
      baseTempC: 120,
      baseBakeMin: 240,
      ingredients: [
        { name: 'Eggs', qty: 0, unit: 'pcs', isEgg: true },
        { name: 'Salt', qty: 1, unit: 'g' },
        { name: 'Vanilla', qty: 0.5, unit: 'tsp' },
        { name: 'Flour', qty: 1000000, unit: 'g' },
      ],
    });
    assert.equal(scaleUp.rawFactor, 20.25);
    assert.equal(scaleUp.targetEggs, null);
    assert.equal(scaleUp.ingredients[0].scaledQty, 0);
    assert.equal(scaleUp.recommendedTempC, 110);
    assert.equal(scaleUp.recommendedTempFanC, 95);

    const scaleDown = calculateCakePanConversion({
      sourcePan: { shape: 'rectangle', lengthCm: 55, widthCm: 50 },
      targetPan: { shape: 'loaf', lengthCm: 10, widthCm: 6 },
      heightMode: 'thinner',
      baseTempC: 260,
      baseBakeMin: 10,
      ingredients: [
        { name: 'Eggs', qty: 4, unit: 'pcs', isEgg: true },
        { name: 'Butter', qty: 50, unit: 'g' },
        { name: 'Milk', qty: 100, unit: 'ml' },
      ],
    });
    assert.equal(scaleDown.targetEggs, 1);
    assert.ok(scaleDown.estimatedBakeMin >= 18);
    assert.ok(scaleDown.ingredients.every((i) => Number.isFinite(i.scaledQty) && i.scaledQty >= 0));

    const ok = { shape: 'square', sideCm: 20 };
    assert.throws(() => calculateCakePanConversion({ sourcePan: ok, targetPan: ok, baseTempC: 119 }), RangeError);
    assert.throws(() => calculateCakePanConversion({ sourcePan: ok, targetPan: ok, baseTempC: 261 }), RangeError);
    assert.throws(() => calculateCakePanConversion({ sourcePan: ok, targetPan: ok, baseBakeMin: 9 }), RangeError);
    assert.throws(() => calculateCakePanConversion({ sourcePan: ok, targetPan: ok, baseBakeMin: 241 }), RangeError);
    assert.throws(
      () => calculateCakePanConversion({ sourcePan: ok, targetPan: ok, ingredients: [{ name: 123, qty: 5 }] }),
      TypeError,
    );
    assert.throws(
      () => calculateCakePanConversion({ sourcePan: ok, targetPan: ok, ingredients: [{ name: 'Flour', qty: 1e6 + 1 }] }),
      RangeError,
    );
  });

  it('calculateJuiceCostRoi validates exact min/max boundaries and 2-decimal precision', () => {
    const min = calculateJuiceCostRoi({
      juicerPriceUsd: 0,
      produceGramsPerBatch: 50,
      batchesPerWeek: 0.25,
      costPerKgUsd: 0,
      storeJuicePer8ozUsd: 0.1,
    });
    assert.equal(min.homeWeeklyCostUsd, 0);
    assert.equal(min.breakEvenWeeks, 0);
    assertMaxDecimals(min.storeWeeklyCostUsd, 2, 'min.storeWeeklyCostUsd');
    assertMaxDecimals(min.firstYearNetSavingsUsd, 2, 'min.firstYearNetSavingsUsd');

    const max = calculateJuiceCostRoi({
      juicerPriceUsd: 10000,
      produceGramsPerBatch: 25000,
      batchesPerWeek: 21,
      costPerKgUsd: 100,
      storeJuicePer8ozUsd: 50,
    });
    assertMaxDecimals(max.homeWeeklyCostUsd, 2, 'max.homeWeeklyCostUsd');
    assertMaxDecimals(max.storeWeeklyCostUsd, 2, 'max.storeWeeklyCostUsd');
    assertMaxDecimals(max.weeklySavingsUsd, 2, 'max.weeklySavingsUsd');
    assertMaxDecimals(max.firstYearNetSavingsUsd, 2, 'max.firstYearNetSavingsUsd');

    assert.throws(() => calculateJuiceCostRoi({ juicerPriceUsd: 10000.01 }), RangeError);
    assert.throws(() => calculateJuiceCostRoi({ batchesPerWeek: 0.24 }), RangeError);
    assert.throws(() => calculateJuiceCostRoi({ batchesPerWeek: 21.01 }), RangeError);
    assert.throws(() => calculateJuiceCostRoi({ costPerKgUsd: -0.01 }), RangeError);
    assert.throws(() => calculateJuiceCostRoi({ costPerKgUsd: 100.01 }), RangeError);
    assert.throws(() => calculateJuiceCostRoi({ storeJuicePer8ozUsd: 0.09 }), RangeError);
    assert.throws(() => calculateJuiceCostRoi({ storeJuicePer8ozUsd: 50.01 }), RangeError);
  });

  it('calculateSewInAnnualCost preserves invariants across all method/hair/metro/tip combinations and toggles', () => {
    const noCare = calculateSewInAnnualCost({
      includeMaintenance: false,
      includeTakedown: false,
      wearWeeks: 2,
      tipPct: 0,
    });
    assert.equal(noCare.maintenanceCost, 0);
    assert.equal(noCare.takedownCost, 0);
    assert.equal(noCare.totalTip, 0);
    assert.equal(noCare.wearWeeks, 2);

    const maxWear = calculateSewInAnnualCost({ wearWeeks: 12 });
    assert.equal(maxWear.wearWeeks, 12);
    assert.ok(maxWear.cyclesPerYear >= 3 && maxWear.cyclesPerYear <= 12);

    for (const methodId of Object.keys(SEW_IN_METHODS)) {
      for (const hairTierId of ['virgin', 'raw', 'budget', 'byo']) {
        for (const metroId of ['national', 'major', 'boutique', 'diy']) {
          const r = calculateSewInAnnualCost({ methodId, hairTierId, metroId, tipPct: 20 });
          assert.equal(r.annualTotal, r.annualHairSpend + r.annualSalonAndCareSpend);
          assert.ok(r.cyclesPerYear >= 3 && r.cyclesPerYear <= 12);
          assertMaxDecimals(r.costPerWeek, 2, `${methodId}/${hairTierId}/${metroId}.costPerWeek`);
          if (metroId === 'diy') assert.equal(r.totalTip, 0);
          if (hairTierId === 'byo') assert.equal(r.hairTotal, 0);
        }
      }
    }

    assert.throws(() => calculateSewInAnnualCost({ wearWeeks: 1.9 }), RangeError);
    assert.throws(() => calculateSewInAnnualCost({ wearWeeks: 12.1 }), RangeError);
  });

  it('calculateWeddingBudget handles IEEE-754 sums, extreme bounds, fractional inputs and tie-breaking', () => {
    const floatSum = calculateWeddingBudget({
      totalUsd: 12345.67,
      guests: 100.9,
      percentages: [40.1, 10.2, 9.7, 10, 10, 10, 10],
    });
    assert.equal(floatSum.totalUsd, 12346);
    assert.equal(floatSum.guests, 100);
    assert.equal(floatSum.percentagesBalanced, true);
    assert.equal(Object.values(floatSum.allocation).reduce((a, b) => a + b, 0), 12346);

    const tied = calculateWeddingBudget({
      totalUsd: 1000,
      guests: 1,
      percentages: [1, 1, 1, 1, 1, 1, 1],
    });
    assert.deepEqual(Object.values(tied.allocation), [143, 143, 143, 143, 143, 143, 142]);
    assert.equal(tied.perGuestUsd, 1000);

    const max = calculateWeddingBudget({ totalUsd: 1e7, guests: 2000, tier: 'luxury' });
    assert.equal(Object.values(max.allocation).reduce((a, b) => a + b, 0), 1e7);
    assert.equal(max.perGuestUsd, 5000);

    assert.throws(() => calculateWeddingBudget({ totalUsd: 999.99 }), RangeError);
    assert.throws(() => calculateWeddingBudget({ totalUsd: 1e7 + 1 }), RangeError);
    assert.throws(() => calculateWeddingBudget({ guests: 2001 }), RangeError);
    assert.throws(() => calculateWeddingBudget({ percentages: [101, 0, 0, 0, 0, 0, 0] }), RangeError);
  });
});

describe('ESM export parity, frozen constants & workspace hygiene', () => {
  it('exposes the exact expected ESM named exports with zero default export leak', () => {
    const expectedFunctions = [
      'buildAttributionSnippet',
      'calculateCakePanConversion',
      'calculateJuiceCostRoi',
      'calculateJuiceYield',
      'calculateOvenRoastTime',
      'calculateSarmale',
      'calculateSewInAnnualCost',
      'calculateWeaveBundles',
      'calculateWeddingBar',
      'calculateWeddingBudget',
    ];
    const expectedConstants = ['ROAST_CUTS', 'SEW_IN_METHODS', 'WEDDING_BUDGET_CATEGORIES'];
    const actualKeys = Object.keys(api).sort();
    assert.deepEqual(actualKeys, [...expectedFunctions, ...expectedConstants].sort());
    assert.equal('default' in api, false);

    for (const fn of expectedFunctions) {
      assert.equal(typeof api[fn], 'function', `${fn} must be a function`);
    }
    for (const c of expectedConstants) {
      assert.equal(typeof api[c], 'object', `${c} must be an object`);
      assert.equal(Object.isFrozen(api[c]), true, `${c} must be frozen`);
    }
    for (const [cutId, spec] of Object.entries(ROAST_CUTS)) {
      assert.equal(Object.isFrozen(spec), true, `ROAST_CUTS.${cutId} must be deeply frozen`);
    }
    for (const [methodId, spec] of Object.entries(SEW_IN_METHODS)) {
      assert.equal(Object.isFrozen(spec), true, `SEW_IN_METHODS.${methodId} must be deeply frozen`);
    }
  });

  it('v1.1 strict calculators reject boolean coercion in requireNumber with TypeError', () => {
    assert.throws(() => calculateOvenRoastTime({ weightKg: true }), TypeError);
    assert.throws(() => calculateOvenRoastTime({ weightKg: false }), TypeError);
    assert.throws(() => calculateJuiceCostRoi({ juicerPriceUsd: true }), TypeError);
    assert.throws(() => calculateSewInAnnualCost({ tipPct: false }), TypeError);
    assert.throws(() => calculateWeddingBudget({ totalUsd: true }), TypeError);
    assert.throws(() => calculateWeddingBudget({ guests: false }), TypeError);
    assert.throws(
      () => calculateCakePanConversion({ from: { shape: 'round', diameterCm: true }, to: { shape: 'round', diameterCm: 24 } }),
      TypeError,
    );
  });

  it('package.json ESM exports and types resolve cleanly to existing files', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'package.json'), 'utf8'));
    assert.equal(pkg.type, 'module');
    assert.equal(pkg.main, './src/index.mjs');
    assert.equal(pkg.types, './src/index.d.ts');
    assert.equal(pkg.exports['.'].import, './src/index.mjs');
    assert.equal(pkg.exports['.'].types, './src/index.d.ts');
    assert.ok(fs.existsSync(path.join(PKG_ROOT, pkg.exports['.'].import)));
    assert.ok(fs.existsSync(path.join(PKG_ROOT, pkg.exports['.'].types)));
    const dtsText = fs.readFileSync(path.join(PKG_ROOT, 'src', 'index.d.ts'), 'utf8');
    assert.match(dtsText, /export interface RoastCutSpec\b/);
    assert.match(dtsText, /export interface SewInMethodSpec\b/);
  });

  it('all package files have 0 BOM, 0 Turkish cedillas and 0 hardcoded Windows drive paths', () => {
    const files = [
      'package.json',
      'README.md',
      'src/index.mjs',
      'src/index.d.ts',
      'test/calculators.test.mjs',
      'test/edge-cases.test.mjs',
      'test/boundary-precision-parity.test.mjs',
      'test/fuzz-determinism-and-parity.test.mjs',
      'scripts/check-dts-parity.mjs',
    ];
    for (const rel of files) {
      const full = path.join(PKG_ROOT, rel);
      const buf = fs.readFileSync(full);
      assert.notDeepEqual([...buf.subarray(0, 3)], [0xef, 0xbb, 0xbf], `${rel} has UTF-8 BOM`);
      const text = buf.toString('utf8');
      assert.equal(/[\u015E\u015F\u0162\u0163]/.test(text), false, `${rel} contains Turkish cedillas`);
      assert.equal(
        /(?:^|[\s"'`(])[A-Za-z]:\\(?!\/)/.test(text),
        false,
        `${rel} contains hardcoded Windows drive path`,
      );
    }
  });
});
