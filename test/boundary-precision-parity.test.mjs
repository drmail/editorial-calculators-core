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

function assertCleanFiniteNumbers(obj, prefix = 'result') {
  for (const [k, v] of Object.entries(obj)) {
    const label = `${prefix}.${k}`;
    if (typeof v === 'number') {
      assert.ok(Number.isFinite(v), `${label} must be finite, got ${v}`);
      assert.equal(Object.is(v, -0), false, `${label} must not be -0`);
    } else if (Array.isArray(v)) {
      v.forEach((item, idx) => {
        if (item && typeof item === 'object') {
          assertCleanFiniteNumbers(item, `${label}[${idx}]`);
        } else if (typeof item === 'number') {
          assert.ok(Number.isFinite(item), `${label}[${idx}] must be finite`);
          assert.equal(Object.is(item, -0), false, `${label}[${idx}] must not be -0`);
        }
      });
    } else if (v && typeof v === 'object') {
      assertCleanFiniteNumbers(v, label);
    }
  }
}

function assertMaxDecimals(value, digits, label) {
  assert.ok(Number.isFinite(value), `${label} must be finite, got ${value}`);
  assert.equal(Object.is(value, -0), false, `${label} must not be -0`);
  const scaled = value * 10 ** digits;
  assert.ok(
    Math.abs(scaled - Math.round(scaled)) < 1e-9,
    `${label}=${value} exceeds ${digits} decimal places`,
  );
}

function parseInterfaceKeys(dtsText, interfaceName) {
  const re = new RegExp(`export interface ${interfaceName}\\s*\\{([\\s\\S]*?)\\n\\}`, 'm');
  const m = re.exec(dtsText);
  assert.ok(m, `Missing interface ${interfaceName} in src/index.d.ts`);
  const keys = [];
  let depth = 0;
  for (const rawLine of m[1].split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('/**') || line.startsWith('*') || line.startsWith('//')) continue;
    if (depth === 0) {
      const prop = /^(\w+)\??\s*:/.exec(line);
      if (prop) keys.push(prop[1]);
    }
    for (const ch of line) {
      if (ch === '{') depth += 1;
      else if (ch === '}') depth -= 1;
    }
  }
  return keys;
}

function parseNestedObjectKeys(dtsText, interfaceName, propName) {
  const re = new RegExp(`export interface ${interfaceName}\\s*\\{([\\s\\S]*?)\\n\\}`, 'm');
  const m = re.exec(dtsText);
  assert.ok(m, `Missing interface ${interfaceName}`);
  const nestedRe = new RegExp(`${propName}\\s*:\\s*\\{([\\s\\S]*?)\\};`);
  const nm = nestedRe.exec(m[1]);
  assert.ok(nm, `Missing nested block ${interfaceName}.${propName}`);
  return [...nm[1].matchAll(/^\s*(\w+)\??\s*:/gm)].map((x) => x[1]);
}

function parseStringUnion(dtsText, typeName) {
  const re = new RegExp(`export type ${typeName}\\s*=([\\s\\S]*?);`, 'm');
  const m = re.exec(dtsText);
  assert.ok(m, `Missing type alias ${typeName} in src/index.d.ts`);
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
}

describe('Boundary, NaN/Infinity/-0/extreme-value matrix across all v1.0 & v1.1 calculators', () => {
  it('v1.0 calculators never throw on NaN, ±Infinity, -0, MAX/MIN_SAFE_INTEGER, empty strings, or null', () => {
    const nastyNumbers = [
      NaN,
      Infinity,
      -Infinity,
      -0,
      0,
      -1,
      -1e9,
      Number.MIN_SAFE_INTEGER,
      Number.MAX_SAFE_INTEGER,
      Number.EPSILON,
      1e-12,
      '',
      '   ',
      'not-a-number',
      null,
      undefined,
    ];

    for (const bad of nastyNumbers) {
      assertCleanFiniteNumbers(
        calculateSarmale({ guests: bad, piecesPerGuest: bad, cabbageType: bad }),
        `sarmale(${String(bad)})`,
      );
      assertCleanFiniteNumbers(
        calculateWeddingBar({
          guests: bad,
          hours: bad,
          style: bad,
          wineShare: bad,
          beerShare: bad,
          liquorShare: bad,
        }),
        `weddingBar(${String(bad)})`,
      );
      assertCleanFiniteNumbers(
        calculateJuiceYield({
          produceGrams: bad,
          juicerType: bad,
          produceCategory: bad,
          costPerKgUsd: bad,
        }),
        `juiceYield(${String(bad)})`,
      );
      assertCleanFiniteNumbers(
        calculateWeaveBundles({
          lengthInches: bad,
          texture: bad,
          installType: bad,
          headSize: bad,
        }),
        `weaveBundles(${String(bad)})`,
      );
    }
  });

  it('v1.1 strict calculators throw TypeError on NaN/±Infinity/null/empty-string and RangeError on out-of-bounds', () => {
    const nonFinite = [NaN, Infinity, -Infinity, null, '', '   ', 'abc', {}];
    const okPan = { shape: 'round', diameterCm: 20 };

    for (const bad of nonFinite) {
      assert.throws(() => calculateOvenRoastTime({ weightKg: bad }), TypeError, `roast weightKg=${String(bad)}`);
      assert.throws(
        () => calculateCakePanConversion({ sourcePan: { shape: 'round', diameterCm: bad }, targetPan: okPan }),
        TypeError,
        `cakePan diameterCm=${String(bad)}`,
      );
      assert.throws(
        () => calculateCakePanConversion({ sourcePan: okPan, targetPan: okPan, baseTempC: bad }),
        TypeError,
        `cakePan baseTempC=${String(bad)}`,
      );
      assert.throws(
        () => calculateCakePanConversion({ sourcePan: okPan, targetPan: okPan, baseBakeMin: bad }),
        TypeError,
        `cakePan baseBakeMin=${String(bad)}`,
      );
      assert.throws(
        () => calculateCakePanConversion({ sourcePan: okPan, targetPan: okPan, ingredients: [{ name: 'x', qty: bad }] }),
        TypeError,
        `cakePan ing.qty=${String(bad)}`,
      );
      assert.throws(() => calculateJuiceCostRoi({ juicerPriceUsd: bad }), TypeError);
      assert.throws(() => calculateJuiceCostRoi({ produceGramsPerBatch: bad }), TypeError);
      assert.throws(() => calculateJuiceCostRoi({ batchesPerWeek: bad }), TypeError);
      assert.throws(() => calculateJuiceCostRoi({ costPerKgUsd: bad }), TypeError);
      assert.throws(() => calculateJuiceCostRoi({ storeJuicePer8ozUsd: bad }), TypeError);
      assert.throws(() => calculateSewInAnnualCost({ lengthInches: bad }), TypeError);
      assert.throws(() => calculateSewInAnnualCost({ wearWeeks: bad }), TypeError);
      assert.throws(() => calculateSewInAnnualCost({ tipPct: bad }), TypeError);
      assert.throws(() => calculateWeddingBudget({ totalUsd: bad }), TypeError);
      assert.throws(() => calculateWeddingBudget({ guests: bad }), TypeError);
      assert.throws(
        () => calculateWeddingBudget({ percentages: [bad, 10, 10, 10, 10, 10, 10] }),
        TypeError,
      );
    }

    // Calling calculateCakePanConversion with missing required pans throws TypeError
    assert.throws(() => calculateCakePanConversion(), TypeError);
    assert.throws(() => calculateCakePanConversion({}), TypeError);
    assert.throws(() => calculateCakePanConversion({ sourcePan: null, targetPan: okPan }), TypeError);

    // Extreme negative / huge finite numbers throw RangeError
    assert.throws(() => calculateOvenRoastTime({ weightKg: -5 }), RangeError);
    assert.throws(() => calculateOvenRoastTime({ weightKg: Number.MAX_SAFE_INTEGER }), RangeError);
    assert.throws(() => calculateJuiceCostRoi({ juicerPriceUsd: -0.001 }), RangeError);
    assert.throws(() => calculateJuiceCostRoi({ juicerPriceUsd: 1e9 }), RangeError);
    assert.throws(() => calculateSewInAnnualCost({ lengthInches: 0 }), RangeError);
    assert.throws(() => calculateSewInAnnualCost({ wearWeeks: -2 }), RangeError);
    assert.throws(() => calculateWeddingBudget({ totalUsd: -1000 }), RangeError);
    assert.throws(() => calculateWeddingBudget({ totalUsd: Number.MAX_SAFE_INTEGER }), RangeError);
    assert.throws(() => calculateWeddingBudget({ guests: -1 }), RangeError);
  });

  it('buildAttributionSnippet resists prototype keys (__proto__, constructor, toString, valueOf) and invalid inputs', () => {
    for (const badTool of ['__proto__', 'constructor', 'toString', 'valueOf', 'hasOwnProperty', null, undefined, 123, '']) {
      const linked = buildAttributionSnippet({ tool: badTool, includeLink: true });
      const plain = buildAttributionSnippet({ tool: badTool, includeLink: false });
      assert.equal(linked.includes('undefined'), false, `tool=${String(badTool)} leaked undefined in link`);
      assert.equal(plain.includes('undefined'), false, `tool=${String(badTool)} leaked undefined in plain`);
      assert.match(linked, /https:\/\/perfectweddingtips\.com\/wedding-alcohol-calculator\//);
      assert.match(linked, /rel="nofollow noopener noreferrer"/);
      assert.match(plain, /^Methodology reference: Wedding Alcohol Calculator/);
    }
  });
});

describe('Floating-point precision & mathematical invariants', () => {
  it('calculateSarmale maintains exact 2-decimal precision and integer counts across bounds', () => {
    for (const cabbageType of ['murata', 'dulce']) {
      for (let guests = 1; guests <= 200; guests += 19) {
        for (const piecesPerGuest of [2, 5, 7, 12]) {
          const r = calculateSarmale({ guests, piecesPerGuest, cabbageType });
          assertCleanFiniteNumbers(r, `sarmale(${guests},${piecesPerGuest},${cabbageType})`);
          assert.equal(r.totalPieces, guests * piecesPerGuest);
          assertMaxDecimals(r.meatKg, 2, 'meatKg');
          assertMaxDecimals(r.cabbageKg, 2, 'cabbageKg');
          assert.ok(Number.isInteger(r.riceGrams) && r.riceGrams >= 0);
          assert.ok(Number.isInteger(r.onionGrams) && r.onionGrams >= 0);
          assert.ok(Number.isInteger(r.smokedMeatGrams) && r.smokedMeatGrams >= 0);
          assert.ok(Number.isInteger(r.tomatoPasteGrams) && r.tomatoPasteGrams >= 0);
          assert.ok(Number.isInteger(r.recommendedPotLiters) && r.recommendedPotLiters >= 4);
        }
      }
    }
  });

  it('calculateWeddingBar handles 100% single-category shares and fractional hours without float drift', () => {
    const onlyWine = calculateWeddingBar({ guests: 100, hours: 3, wineShare: 1, beerShare: 0, liquorShare: 0 });
    assert.equal(onlyWine.totalDrinks, 400);
    assert.equal(onlyWine.wineBottles750ml, 80);
    assert.equal(onlyWine.beerUnits12oz, 0);
    assert.equal(onlyWine.liquorBottles750ml, 0);

    const onlyBeer = calculateWeddingBar({ guests: 100, hours: 3, wineShare: 0, beerShare: 1, liquorShare: 0 });
    assert.equal(onlyBeer.wineBottles750ml, 0);
    assert.equal(onlyBeer.beerUnits12oz, 400);
    assert.equal(onlyBeer.liquorBottles750ml, 0);

    const onlyLiquor = calculateWeddingBar({ guests: 100, hours: 3, wineShare: 0, beerShare: 0, liquorShare: 1 });
    assert.equal(onlyLiquor.wineBottles750ml, 0);
    assert.equal(onlyLiquor.beerUnits12oz, 0);
    assert.equal(onlyLiquor.liquorBottles750ml, 25);

    for (let h = 1; h <= 10; h += 0.5) {
      const r = calculateWeddingBar({ guests: 75, hours: h });
      assertCleanFiniteNumbers(r, `weddingBar(h=${h})`);
      assert.ok(Number.isInteger(r.totalDrinks) && r.totalDrinks > 0);
      assert.ok(Number.isInteger(r.wineBottles750ml));
      assert.ok(Number.isInteger(r.beerUnits12oz));
      assert.ok(Number.isInteger(r.liquorBottles750ml));
      assert.ok(Number.isInteger(r.champagneToastBottles750ml));
      assert.ok(Number.isInteger(r.iceLbs));
    }
  });

  it('calculateJuiceYield keeps cold_press > centrifugal across all 5 categories and exact decimal limits', () => {
    const cats = ['citrus', 'apples_pears', 'leafy_greens', 'root_veg', 'cucumber_celery'];
    for (const cat of cats) {
      for (const grams of [50, 333, 1000, 25000]) {
        const cp = calculateJuiceYield({ produceGrams: grams, juicerType: 'cold_press', produceCategory: cat, costPerKgUsd: 3.33 });
        const ce = calculateJuiceYield({ produceGrams: grams, juicerType: 'centrifugal', produceCategory: cat, costPerKgUsd: 3.33 });
        assertCleanFiniteNumbers(cp, `cp(${cat},${grams})`);
        assertCleanFiniteNumbers(ce, `ce(${cat},${grams})`);
        assert.ok(cp.yieldMl > ce.yieldMl, `${cat}@${grams}: cold_press must beat centrifugal`);
        assertMaxDecimals(cp.yieldOz, 1, 'cp.yieldOz');
        assertMaxDecimals(cp.servings8oz, 1, 'cp.servings8oz');
        assertMaxDecimals(cp.produceCostUsd, 2, 'cp.produceCostUsd');
        assertMaxDecimals(cp.costPer8ozUsd, 2, 'cp.costPer8ozUsd');
      }
    }
  });

  it('calculateWeaveBundles satisfies [2..6] clamp and length monotonicity across all 900 combinations', () => {
    const textures = ['body_wave', 'silky_straight', 'deep_curly', 'kinky_curly'];
    const installs = ['closure_sew_in', 'frontal_sew_in', 'traditional_sew_in'];
    const heads = ['petite', 'average', 'large'];

    for (const texture of textures) {
      for (const installType of installs) {
        for (const headSize of heads) {
          let prev = 0;
          for (let len = 8; len <= 32; len += 1) {
            const r = calculateWeaveBundles({ lengthInches: len, texture, installType, headSize });
            assertCleanFiniteNumbers(r);
            assert.ok(r.recommendedBundles >= 2 && r.recommendedBundles <= 6);
            assert.ok(r.recommendedBundles >= prev, `non-monotonic at ${len}/${texture}/${installType}/${headSize}`);
            assert.equal(r.totalWeightGrams, r.recommendedBundles * 100);
            prev = r.recommendedBundles;
          }
        }
      }
    }
  });

  it('calculateOvenRoastTime holds all invariants across all 240 cut x method x oven x startTemp combinations', () => {
    const methods = ['tava-acoperita', 'punga-copt', 'slow-roast', 'clasic-descoperit'];
    const ovens = ['electric-static', 'electric-ventilat', 'gaz'];
    const starts = ['temperat', 'frigider'];
    const hhmmRe = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

    for (const cutId of Object.keys(ROAST_CUTS)) {
      for (const method of methods) {
        for (const oven of ovens) {
          for (const startTemp of starts) {
            const r = calculateOvenRoastTime({ cutId, weightKg: 2.35, method, oven, startTemp, serveTime: '00:05' });
            assertCleanFiniteNumbers(r, `${cutId}/${method}/${oven}/${startTemp}`);
            assert.ok(r.totalCookMin >= 15 && r.totalCookMin % 5 === 0);
            assert.equal(r.coveredMin + r.brownMin, r.totalCookMin);
            assert.equal(r.totalWithRestMin, r.totalCookMin + r.restMin);
            assert.ok(r.mainTempC >= 135 && r.mainTempC <= 220 && r.mainTempC % 5 === 0);
            assert.ok(r.brownTempC % 5 === 0);
            if (method === 'punga-copt') {
              assert.ok(r.mainTempC <= 190 && r.brownTempC <= 200);
            }
            assertMaxDecimals(r.cookedKg, 2, 'cookedKg');
            assert.ok(r.portions >= 2);
            for (const key of ['takeOutOfFridge', 'preheat', 'intoOven', 'outOfOven', 'serve']) {
              assert.match(r.schedule[key], hhmmRe, `${key}=${r.schedule[key]}`);
            }
            if (r.brownMin === 0) {
              assert.equal(r.schedule.uncover, null);
            } else {
              assert.match(r.schedule.uncover, hhmmRe);
            }
          }
        }
      }
    }
  });

  it('calculateCakePanConversion enforces ingredient rounding tiers and rawFactor temp/time boundaries', () => {
    const samePan = { shape: 'square', sideCm: 20 };
    const tiers = calculateCakePanConversion({
      sourcePan: samePan,
      targetPan: samePan,
      ingredients: [
        { name: 'Zero', qty: 0, unit: 'g' },
        { name: 'SmallG', qty: 12.3, unit: 'g' },
        { name: 'MidG', qty: 45.6, unit: 'g' },
        { name: 'LargeG', qty: 147, unit: 'g' },
        { name: 'SmallMl', qty: 7.4, unit: 'ml' },
        { name: 'Spice', qty: 1.33, unit: 'tsp' },
      ],
    });
    assertCleanFiniteNumbers(tiers, 'cakePan.tiers');
    assert.deepEqual(
      tiers.ingredients.map((i) => i.scaledQty),
      [0, 12.5, 46, 145, 7.5, 1.25],
    );

    // Check rawFactor threshold steps: 1.35 -> -5C, 1.65 -> -10C, <=0.78 -> reduced time
    const midUp = calculateCakePanConversion({
      sourcePan: { shape: 'square', sideCm: 20 },
      targetPan: { shape: 'rectangle', lengthCm: 24, widthCm: 24 }, // 576/400 = 1.44
      baseTempC: 180,
      baseBakeMin: 40,
    });
    assert.equal(midUp.recommendedTempC, 175);
    assert.ok(midUp.estimatedBakeMin > 40);

    const highUp = calculateCakePanConversion({
      sourcePan: { shape: 'square', sideCm: 20 },
      targetPan: { shape: 'rectangle', lengthCm: 30, widthCm: 24 }, // 720/400 = 1.8
      baseTempC: 180,
      baseBakeMin: 40,
    });
    assert.equal(highUp.recommendedTempC, 170);

    const down = calculateCakePanConversion({
      sourcePan: { shape: 'square', sideCm: 20 },
      targetPan: { shape: 'square', sideCm: 17 }, // 289/400 = 0.7225 <= 0.78
      baseTempC: 180,
      baseBakeMin: 40,
    });
    assert.equal(down.recommendedTempC, 180);
    assert.ok(down.estimatedBakeMin < 40 && down.estimatedBakeMin >= 18);
  });

  it('calculateJuiceCostRoi break-even and 2-decimal precision hold across floating-point edge values', () => {
    const r = calculateJuiceCostRoi({
      juicerPriceUsd: 199.99,
      produceGramsPerBatch: 1234,
      batchesPerWeek: 3.5,
      costPerKgUsd: 2.79,
      storeJuicePer8ozUsd: 4.99,
    });
    assertCleanFiniteNumbers(r, 'juiceCostRoi');
    assertMaxDecimals(r.homeCostPer8ozUsd, 2, 'homeCostPer8ozUsd');
    assertMaxDecimals(r.servingsPerWeek, 1, 'servingsPerWeek');
    assertMaxDecimals(r.homeWeeklyCostUsd, 2, 'homeWeeklyCostUsd');
    assertMaxDecimals(r.storeWeeklyCostUsd, 2, 'storeWeeklyCostUsd');
    assertMaxDecimals(r.weeklySavingsUsd, 2, 'weeklySavingsUsd');
    assertMaxDecimals(r.firstYearNetSavingsUsd, 2, 'firstYearNetSavingsUsd');
    assert.equal(r.breakEvenWeeks, Math.ceil(199.99 / r.weeklySavingsUsd));

    // Exact zero savings -> breakEvenWeeks must be null
    const equalZero = calculateJuiceCostRoi({
      juicerPriceUsd: 0,
      produceGramsPerBatch: 1000,
      batchesPerWeek: 1,
      costPerKgUsd: 100,
      storeJuicePer8ozUsd: 0.1,
    });
    assert.equal(equalZero.breakEvenWeeks, null);
    assert.ok(equalZero.weeklySavingsUsd < 0);
  });

  it('calculateSewInAnnualCost midpoint snapping and annualTotal >= dayOneTotal hold across odd lengths', () => {
    for (const [odd, snapped] of [
      [13, 12],
      [15, 14],
      [17, 16],
      [19, 18],
      [21, 20],
      [23, 22],
      [25, 24],
      [27, 26],
      [29, 28],
    ]) {
      const r = calculateSewInAnnualCost({ lengthInches: odd });
      assertCleanFiniteNumbers(r, `sewIn(${odd})`);
      assert.equal(r.lengthInches, snapped, `length ${odd} should snap to ${snapped}`);
      assert.ok(r.annualTotal >= r.dayOneTotal);
      assertMaxDecimals(r.costPerWeek, 2, 'costPerWeek');
    }
  });

  it('calculateWeddingBudget conserves exact integer totalUsd on irrational-like splits and IEEE-754 sums', () => {
    const trickySplits = [
      [1 / 3, 1 / 3, 1 / 3, 1 / 3, 1 / 3, 1 / 3, 1 / 3],
      [0.01, 0.02, 0.03, 0.04, 0.05, 0.06, 99.79],
      [0, 0, 0, 0, 0, 0, 0.001],
      [100, 100, 100, 100, 100, 100, 100],
      [14.2857142857, 14.2857142857, 14.2857142857, 14.2857142857, 14.2857142857, 14.2857142857, 14.2857142858],
    ];
    for (const percentages of trickySplits) {
      for (const totalUsd of [1000, 1001, 33333, 9999999]) {
        const r = calculateWeddingBudget({ totalUsd, guests: 73, percentages });
        assertCleanFiniteNumbers(r, `budget(${totalUsd})`);
        const vals = Object.values(r.allocation);
        assert.ok(vals.every((v) => Number.isInteger(v) && v >= 0));
        assert.equal(vals.reduce((a, b) => a + b, 0), r.totalUsd);
      }
    }
    const balancedIeee = calculateWeddingBudget({
      totalUsd: 25000,
      percentages: [0.1, 0.2, 0.3, 19.4, 30, 25, 25],
    });
    assert.equal(balancedIeee.percentagesBalanced, true);
  });
});

describe('100% ESM <-> TypeScript .d.ts structural & package.json export parity', () => {
  const dts = fs.readFileSync(path.join(PKG_ROOT, 'src', 'index.d.ts'), 'utf8');
  const pkg = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'package.json'), 'utf8'));

  it('package.json exports, main, types match files on disk and expose 13 exact ESM exports', () => {
    assert.equal(pkg.type, 'module');
    assert.equal(pkg.main, './src/index.mjs');
    assert.equal(pkg.types, './src/index.d.ts');
    assert.equal(pkg.exports['.'].import, './src/index.mjs');
    assert.equal(pkg.exports['.'].types, './src/index.d.ts');
    assert.ok(fs.existsSync(path.join(PKG_ROOT, pkg.exports['.'].import)));
    assert.ok(fs.existsSync(path.join(PKG_ROOT, pkg.exports['.'].types)));

    const dtsFns = [...dts.matchAll(/^export function (\w+)\(([^)]*)\):\s*([^;]+);/gm)].map((m) => ({
      name: m[1],
      params: m[2].trim(),
      ret: m[3].trim(),
    }));
    const dtsConsts = [...dts.matchAll(/^export const (\w+):/gm)].map((m) => m[1]);

    const runtimeFns = Object.keys(api).filter((k) => typeof api[k] === 'function').sort();
    const runtimeConsts = Object.keys(api).filter((k) => typeof api[k] !== 'function').sort();

    assert.deepEqual(dtsFns.map((f) => f.name).sort(), runtimeFns);
    assert.deepEqual(dtsConsts.sort(), runtimeConsts);
    assert.equal(runtimeFns.length, 10);
    assert.equal(runtimeConsts.length, 3);

    // Parameter optionality parity: calculateCakePanConversion requires input, all other 9 accept undefined
    for (const fn of dtsFns) {
      if (fn.name === 'calculateCakePanConversion') {
        assert.match(fn.params, /^input:\s*CakePanInput$/);
      } else {
        assert.match(fn.params, /^input\?:/, `${fn.name} should declare optional input?: in .d.ts`);
      }
    }
  });

  it('.d.ts union types match runtime constants & enums 1:1', () => {
    assert.deepEqual(parseStringUnion(dts, 'RoastCutId'), Object.keys(ROAST_CUTS));
    assert.deepEqual(parseStringUnion(dts, 'SewInMethodId'), Object.keys(SEW_IN_METHODS));
    assert.deepEqual(parseStringUnion(dts, 'WeddingBudgetCategory'), [...WEDDING_BUDGET_CATEGORIES]);

    const dtsTools = parseStringUnion(dts, 'AttributionTool');
    assert.equal(dtsTools.length, 9);
    for (const tool of dtsTools) {
      const snip = buildAttributionSnippet({ tool, includeLink: true });
      assert.match(snip, /^Methodology reference: <a href="https:\/\//, `AttributionTool ${tool} failed`);
    }

    const dtsShapes = parseStringUnion(dts, 'PanShape');
    assert.deepEqual(dtsShapes, ['round', 'square', 'rectangle', 'loaf']);
  });

  it('every *Result interface property set in index.d.ts matches runtime return Object.keys() 1:1', () => {
    const samples = [
      ['SarmaleResult', calculateSarmale()],
      ['WeddingBarResult', calculateWeddingBar()],
      ['JuiceYieldResult', calculateJuiceYield()],
      ['WeaveBundlesResult', calculateWeaveBundles()],
      ['OvenRoastResult', calculateOvenRoastTime()],
      [
        'CakePanResult',
        calculateCakePanConversion({
          sourcePan: { shape: 'round', diameterCm: 20 },
          targetPan: { shape: 'round', diameterCm: 26 },
          ingredients: [{ name: 'Eggs', qty: 4, unit: 'pcs', isEgg: true }],
        }),
      ],
      ['JuiceCostRoiResult', calculateJuiceCostRoi()],
      ['SewInAnnualCostResult', calculateSewInAnnualCost()],
      ['WeddingBudgetResult', calculateWeddingBudget()],
    ];

    for (const [ifaceName, resultObj] of samples) {
      const dtsKeys = parseInterfaceKeys(dts, ifaceName);
      const runtimeKeys = Object.keys(resultObj);
      assert.deepEqual(
        runtimeKeys,
        dtsKeys,
        `${ifaceName} property mismatch between runtime and index.d.ts`,
      );
    }

    // Nested shapes parity
    const roast = calculateOvenRoastTime();
    assert.deepEqual(
      Object.keys(roast.schedule),
      parseNestedObjectKeys(dts, 'OvenRoastResult', 'schedule'),
      'OvenRoastResult.schedule keys drifted',
    );

    const budget = calculateWeddingBudget();
    assert.deepEqual(
      Object.keys(budget.allocation),
      [...WEDDING_BUDGET_CATEGORIES],
      'WeddingBudgetResult.allocation keys drifted',
    );

    const cake = calculateCakePanConversion({
      sourcePan: { shape: 'square', sideCm: 20 },
      targetPan: { shape: 'square', sideCm: 24 },
      ingredients: [{ name: 'Flour', qty: 200, unit: 'g' }],
    });
    assert.deepEqual(
      Object.keys(cake.ingredients[0]),
      ['name', 'unit', 'isEgg', 'sourceQty', 'scaledQty'],
      'CakePanResult.ingredients[0] keys drifted',
    );
  });

  it('Rule 37 portability: zero hardcoded Windows drive paths in boundary-precision-parity.test.mjs and src/', () => {
    for (const rel of ['src/index.mjs', 'src/index.d.ts', 'test/boundary-precision-parity.test.mjs']) {
      const buf = fs.readFileSync(path.join(PKG_ROOT, rel));
      assert.notDeepEqual([...buf.subarray(0, 3)], [0xef, 0xbb, 0xbf], `${rel} has BOM`);
      const text = buf.toString('utf8');
      assert.equal(/(?:^|[\s"'`(])[A-Za-z]:\\(?!\/)/.test(text), false, `${rel} contains hardcoded Windows drive path`);
    }
  });
});
