import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as api from '../src/index.mjs';
import {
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
  WEDDING_BUDGET_CATEGORIES,
} from '../src/index.mjs';

describe('editorial-calculators-core v1.0 calculators', () => {
  it('calculateSarmale scales ingredients deterministically and clamps bounds', () => {
    const r = calculateSarmale({ guests: 10, piecesPerGuest: 5, cabbageType: 'murata' });
    assert.equal(r.totalPieces, 50);
    assert.equal(r.meatKg, 1.6);
    assert.equal(r.riceGrams, 200);
    assert.equal(r.recommendedPotLiters, 5);

    const clamped = calculateSarmale({ guests: -5, piecesPerGuest: 99 });
    assert.equal(clamped.guests, 1);
    assert.equal(clamped.piecesPerGuest, 12);
  });

  it('calculateSarmale falls back safely on NaN / non-numeric input', () => {
    const r = calculateSarmale({ guests: 'abc', piecesPerGuest: NaN, cabbageType: 'bogus' });
    assert.equal(r.guests, 10);
    assert.equal(r.piecesPerGuest, 5);
    assert.equal(r.cabbageType, 'murata');
  });

  it('calculateWeddingBar enforces catering baseline and beer_wine mode', () => {
    const full = calculateWeddingBar({ guests: 100, hours: 5, style: 'full_bar' });
    assert.equal(full.totalDrinks, 600);
    assert.ok(full.wineBottles750ml > 0);
    assert.ok(full.liquorBottles750ml > 0);
    assert.equal(full.champagneToastBottles750ml, 17);
    assert.equal(full.iceLbs, 150);

    const bw = calculateWeddingBar({ guests: 80, hours: 4, style: 'beer_wine' });
    assert.equal(bw.liquorBottles750ml, 0);
    assert.equal(bw.totalDrinks, 400);
  });

  it('calculateJuiceYield proves cold_press outperforms centrifugal on leafy greens', () => {
    const cp = calculateJuiceYield({ produceGrams: 1000, juicerType: 'cold_press', produceCategory: 'leafy_greens' });
    const cent = calculateJuiceYield({ produceGrams: 1000, juicerType: 'centrifugal', produceCategory: 'leafy_greens' });
    assert.ok(cp.yieldMl > cent.yieldMl);
    assert.equal(cp.yieldMl, 480);
    assert.equal(cent.yieldMl, 280);
    assert.ok(cp.costPer8ozUsd < cent.costPer8ozUsd);
  });

  it('calculateWeaveBundles scales bundles with length and texture', () => {
    const short = calculateWeaveBundles({ lengthInches: 12, texture: 'body_wave', installType: 'frontal_sew_in' });
    const longStraight = calculateWeaveBundles({ lengthInches: 28, texture: 'silky_straight', installType: 'traditional_sew_in' });
    assert.equal(short.recommendedBundles, 2);
    assert.ok(longStraight.recommendedBundles >= 5);
    assert.equal(longStraight.totalWeightGrams, longStraight.recommendedBundles * 100);
  });
});

describe('calculateOvenRoastTime (RDI, parity-verified against production friptura-calc.js)', () => {
  it('pork neck 2 kg served at 14:00 matches the verified production plan', () => {
    const r = calculateOvenRoastTime({ cutId: 'ceafa-porc', weightKg: 2, serveTime: '14:00' });
    assert.equal(r.totalCookMin, 120);
    assert.equal(r.coveredMin, 105);
    assert.equal(r.brownMin, 15);
    assert.equal(r.restMin, 15);
    assert.equal(r.mainTempC, 180);
    assert.equal(r.brownTempC, 210);
    assert.equal(r.safeTempC, 63);
    assert.equal(r.targetTempC, 84);
    assert.equal(r.cookedKg, 1.48);
    assert.equal(r.portions, 8);
    assert.deepEqual(r.schedule, {
      takeOutOfFridge: '11:00',
      preheat: '11:30',
      intoOven: '11:45',
      uncover: '13:30',
      outOfOven: '13:45',
      serve: '14:00',
    });
  });

  it('doneness only affects beef; fridge start and slow-roast lengthen the cook', () => {
    const rare = calculateOvenRoastTime({ cutId: 'vita-cuptor', weightKg: 1.8, doneness: 'medium-rare' });
    const well = calculateOvenRoastTime({ cutId: 'vita-cuptor', weightKg: 1.8, doneness: 'bine-facuta' });
    assert.ok(rare.totalCookMin < well.totalCookMin);
    assert.equal(rare.targetTempC, 57);
    const pork1 = calculateOvenRoastTime({ cutId: 'ceafa-porc', doneness: 'medium-rare' });
    const pork2 = calculateOvenRoastTime({ cutId: 'ceafa-porc', doneness: 'bine-facuta' });
    assert.equal(pork1.totalCookMin, pork2.totalCookMin);

    const base = calculateOvenRoastTime({ cutId: 'pui-intreg', weightKg: 1.8 });
    assert.ok(calculateOvenRoastTime({ cutId: 'pui-intreg', weightKg: 1.8, startTemp: 'frigider' }).totalCookMin > base.totalCookMin);
    const slow = calculateOvenRoastTime({ cutId: 'pui-intreg', weightKg: 1.8, method: 'slow-roast' });
    assert.ok(slow.totalCookMin > base.totalCookMin);
    assert.equal(slow.mainTempC, base.mainTempC - 25);
  });

  it('uncovered method has no browning phase; roast bag is capped at 190 C; big birds add 5 min rest', () => {
    const open = calculateOvenRoastTime({ cutId: 'pui-intreg', method: 'clasic-descoperit' });
    assert.equal(open.brownMin, 0);
    assert.equal(open.schedule.uncover, null);
    const bag = calculateOvenRoastTime({ cutId: 'pulpe-pui', method: 'punga-copt' });
    assert.ok(bag.mainTempC <= 190 && bag.brownTempC <= 200);
    const turkey = calculateOvenRoastTime({ cutId: 'curcan-intreg', weightKg: 4.5 });
    assert.equal(turkey.restMin, 30);
  });

  it('accepts weight boundaries 0.4 and 10 and rejects everything outside', () => {
    assert.ok(calculateOvenRoastTime({ weightKg: 0.4 }).totalCookMin >= 15);
    assert.ok(calculateOvenRoastTime({ weightKg: 10 }).totalCookMin > 300);
    assert.throws(() => calculateOvenRoastTime({ weightKg: 0.39 }), RangeError);
    assert.throws(() => calculateOvenRoastTime({ weightKg: 10.01 }), RangeError);
    assert.throws(() => calculateOvenRoastTime({ weightKg: NaN }), TypeError);
    assert.throws(() => calculateOvenRoastTime({ weightKg: '' }), TypeError);
  });

  it('rejects unknown ids and malformed serve times', () => {
    assert.throws(() => calculateOvenRoastTime({ cutId: 'zebra' }), TypeError);
    assert.throws(() => calculateOvenRoastTime({ method: 'grill' }), TypeError);
    assert.throws(() => calculateOvenRoastTime({ oven: 'microwave' }), TypeError);
    assert.throws(() => calculateOvenRoastTime({ serveTime: '25:00' }), RangeError);
    assert.throws(() => calculateOvenRoastTime({ serveTime: '1pm' }), RangeError);
  });
});

describe('calculateCakePanConversion (RDI, parity-verified against production tava-tort-calc.js)', () => {
  const eggsAndSugar = [
    { name: 'Eggs', qty: 6, unit: 'pcs', isEgg: true },
    { name: 'Sugar', qty: 180, unit: 'g' },
  ];

  it('20 cm -> 26 cm round pan scales area x1.69, rounds eggs and lowers the temperature', () => {
    const r = calculateCakePanConversion({
      sourcePan: { shape: 'round', diameterCm: 20 },
      targetPan: { shape: 'round', diameterCm: 26 },
      ingredients: eggsAndSugar,
    });
    assert.equal(r.sourceAreaCm2, 314);
    assert.equal(r.targetAreaCm2, 531);
    assert.equal(r.rawFactor, 1.69);
    assert.equal(r.targetEggs, 10);
    assert.equal(r.effectiveFactor, 1.667);
    assert.equal(r.recommendedTempC, 165);
    assert.equal(r.recommendedTempFanC, 150);
    assert.equal(r.estimatedBakeMin, 40);
    assert.deepEqual(r.ingredients.map((i) => i.scaledQty), [10, 300]);
  });

  it('identical pans keep factor 1.0 and report no eggs when none are listed', () => {
    const r = calculateCakePanConversion({
      sourcePan: { shape: 'square', sideCm: 24 },
      targetPan: { shape: 'square', sideCm: 24 },
    });
    assert.equal(r.rawFactor, 1);
    assert.equal(r.targetEggs, null);
    assert.equal(r.recommendedTempC, 175);
    assert.equal(r.estimatedBakeMin, 35);
    assert.deepEqual(r.ingredients, []);
  });

  it('mixed shapes (round -> rectangle) and height modes change bake guidance', () => {
    const same = calculateCakePanConversion({
      sourcePan: { shape: 'round', diameterCm: 24 },
      targetPan: { shape: 'rectangle', lengthCm: 40, widthCm: 30 },
    });
    assert.ok(same.rawFactor > 2.6 && same.rawFactor < 2.7);
    assert.equal(same.recommendedTempC, 165);
    const thin = calculateCakePanConversion({
      sourcePan: { shape: 'rectangle', lengthCm: 30, widthCm: 20 },
      targetPan: { shape: 'rectangle', lengthCm: 25, widthCm: 20 },
      heightMode: 'thinner',
    });
    assert.equal(thin.estimatedBakeMin, 30);
    assert.equal(thin.recommendedTempC, 175);
  });

  it('roundEggs=false keeps the pure geometric factor and fractional eggs', () => {
    const r = calculateCakePanConversion({
      sourcePan: { shape: 'round', diameterCm: 20 },
      targetPan: { shape: 'round', diameterCm: 26 },
      roundEggs: false,
      ingredients: eggsAndSugar,
    });
    assert.equal(r.effectiveFactor, r.rawFactor);
    assert.ok(Math.abs(r.ingredients[0].scaledQty - 10.1) < 0.11);
  });

  it('validates pans, ranges and ingredient shape', () => {
    const ok = { shape: 'round', diameterCm: 20 };
    assert.throws(() => calculateCakePanConversion({ sourcePan: ok }), TypeError);
    assert.throws(() => calculateCakePanConversion({ sourcePan: ok, targetPan: { shape: 'hexagon' } }), TypeError);
    assert.throws(() => calculateCakePanConversion({ sourcePan: ok, targetPan: { shape: 'round', diameterCm: 9 } }), RangeError);
    assert.throws(() => calculateCakePanConversion({ sourcePan: ok, targetPan: { shape: 'loaf', lengthCm: 30, widthCm: 5 } }), RangeError);
    assert.throws(() => calculateCakePanConversion({ sourcePan: ok, targetPan: ok, ingredients: 'eggs' }), TypeError);
    assert.throws(() => calculateCakePanConversion({ sourcePan: ok, targetPan: ok, heightMode: 'flat' }), TypeError);
    assert.throws(() => calculateCakePanConversion({ sourcePan: ok, targetPan: ok, ingredients: [{ name: 'x', qty: -1 }] }), RangeError);
  });
});

describe('calculateJuiceCostRoi (Evergreen, composes the verified yield model)', () => {
  it('default scenario: 1.5 kg apples/pears cold-press x4 per week vs $4 store juice', () => {
    const r = calculateJuiceCostRoi();
    assert.equal(r.yieldMlPerBatch, 1080);
    assert.equal(r.homeCostPer8ozUsd, 1.47);
    assert.equal(r.servingsPerWeek, 18.4);
    assert.equal(r.homeWeeklyCostUsd, 27);
    assert.equal(r.storeWeeklyCostUsd, 73.6);
    assert.equal(r.weeklySavingsUsd, 46.6);
    assert.equal(r.breakEvenWeeks, 7);
    assert.equal(r.firstYearNetSavingsUsd, 2123.2);
  });

  it('breakEvenWeeks is null when store juice is cheaper and 0 for a free juicer', () => {
    const loss = calculateJuiceCostRoi({ storeJuicePer8ozUsd: 0.5, costPerKgUsd: 20 });
    assert.equal(loss.breakEvenWeeks, null);
    assert.ok(loss.firstYearNetSavingsUsd < 0);
    assert.equal(calculateJuiceCostRoi({ juicerPriceUsd: 0 }).breakEvenWeeks, 0);
  });

  it('cold-press beats centrifugal on the same produce and budget', () => {
    const cp = calculateJuiceCostRoi({ juicerType: 'cold_press', produceCategory: 'leafy_greens' });
    const ce = calculateJuiceCostRoi({ juicerType: 'centrifugal', produceCategory: 'leafy_greens' });
    assert.ok(cp.homeCostPer8ozUsd < ce.homeCostPer8ozUsd);
    assert.ok(cp.weeklySavingsUsd > ce.weeklySavingsUsd);
  });

  it('rejects negative prices, absurd batches and unknown enums', () => {
    assert.throws(() => calculateJuiceCostRoi({ juicerPriceUsd: -1 }), RangeError);
    assert.throws(() => calculateJuiceCostRoi({ batchesPerWeek: 0 }), RangeError);
    assert.throws(() => calculateJuiceCostRoi({ produceGramsPerBatch: 10 }), RangeError);
    assert.throws(() => calculateJuiceCostRoi({ storeJuicePer8ozUsd: 'free' }), TypeError);
    assert.throws(() => calculateJuiceCostRoi({ juicerType: 'blender' }), TypeError);
    assert.throws(() => calculateJuiceCostRoi({ produceCategory: 'candy' }), TypeError);
  });
});

describe('calculateSewInAnnualCost (TopWeave, parity-verified against sewInCostCalculator.js)', () => {
  it('default 18" virgin closure sew-in in a mid-market metro', () => {
    const r = calculateSewInAnnualCost();
    assert.equal(r.bundlesNeeded, 3);
    assert.equal(r.hairTotal, 499);
    assert.equal(r.installLabor, 265);
    assert.equal(r.maintenanceCost, 135);
    assert.equal(r.takedownCost, 70);
    assert.equal(r.dayOneTotal, 812);
    assert.equal(r.trueCycleCost, 769);
    assert.equal(r.costPerWeek, 109.86);
    assert.equal(r.cyclesPerYear, 6);
    assert.equal(r.annualTotal, 4827);
    assert.equal(r.annualTotal, r.annualHairSpend + r.annualSalonAndCareSpend);
  });

  it('owned hair costs $0 for hair, DIY removes salon labor tips, major metro costs more', () => {
    const byo = calculateSewInAnnualCost({ hairTierId: 'byo' });
    assert.equal(byo.hairTotal, 0);
    assert.equal(byo.annualHairSpend, 0);
    const diy = calculateSewInAnnualCost({ metroId: 'diy' });
    assert.equal(diy.totalTip, 0);
    assert.equal(diy.installLabor, 32);
    const national = calculateSewInAnnualCost();
    const major = calculateSewInAnnualCost({ metroId: 'major' });
    assert.ok(major.annualTotal > national.annualTotal && diy.annualTotal < national.annualTotal);
  });

  it('quick weave has the lowest day-one labor but more yearly cycles than leave-out', () => {
    const quick = calculateSewInAnnualCost({ methodId: 'quick-weave', hairTierId: 'budget' });
    const leave = calculateSewInAnnualCost({ methodId: 'leave-out', hairTierId: 'budget' });
    assert.ok(quick.installLabor < leave.installLabor);
    assert.ok(quick.cyclesPerYear > leave.cyclesPerYear);
  });

  it('snaps odd lengths to the nearest option and rejects out-of-range input', () => {
    assert.equal(calculateSewInAnnualCost({ lengthInches: 17 }).lengthInches, 16);
    assert.equal(calculateSewInAnnualCost({ lengthInches: 12 }).lengthInches, 12);
    assert.equal(calculateSewInAnnualCost({ lengthInches: 30 }).lengthInches, 30);
    assert.throws(() => calculateSewInAnnualCost({ lengthInches: 11 }), RangeError);
    assert.throws(() => calculateSewInAnnualCost({ lengthInches: 31 }), RangeError);
    assert.throws(() => calculateSewInAnnualCost({ wearWeeks: 13 }), RangeError);
    assert.throws(() => calculateSewInAnnualCost({ tipPct: 10 }), TypeError);
    assert.throws(() => calculateSewInAnnualCost({ tipPct: null }), TypeError);
    assert.throws(() => calculateSewInAnnualCost({ tipPct: '' }), TypeError);
    assert.equal(calculateSewInAnnualCost({ tipPct: '15' }).totalTip, calculateSewInAnnualCost({ tipPct: 15 }).totalTip);
    assert.throws(() => calculateSewInAnnualCost({ methodId: 'wig' }), TypeError);
    assert.throws(() => calculateSewInAnnualCost({ hairTierId: 'gold' }), TypeError);
    assert.throws(() => calculateSewInAnnualCost({ metroId: 'moon' }), TypeError);
  });
});

describe('calculateWeddingBudget (PWT, largest-remainder allocation)', () => {
  it('classic tier on $35,000 / 100 guests', () => {
    const r = calculateWeddingBudget();
    assert.deepEqual(r.allocation, {
      venue: 15750,
      photo: 4200,
      attire: 3150,
      flowers: 3500,
      music: 2800,
      planner: 2100,
      buffer: 3500,
    });
    assert.equal(r.perGuestUsd, 350);
    assert.equal(r.venuePerGuestUsd, 158);
    assert.equal(r.percentagesBalanced, true);
  });

  it('allocations always add up to the exact total for awkward totals and every tier', () => {
    for (const tier of ['essential', 'classic', 'luxury']) {
      for (const totalUsd of [1000, 10001, 12345, 33333, 99999, 150001]) {
        const r = calculateWeddingBudget({ totalUsd, tier, guests: 37 });
        const sum = Object.values(r.allocation).reduce((a, b) => a + b, 0);
        assert.equal(sum, totalUsd, `${tier} ${totalUsd}`);
        assert.deepEqual(Object.keys(r.allocation), [...WEDDING_BUDGET_CATEGORIES]);
      }
    }
    assert.equal(calculateWeddingBudget({ totalUsd: 10001, guests: 33, tier: 'essential' }).allocation.venue, 4701);
  });

  it('custom percentages are normalised and flagged when they do not sum to 100', () => {
    const r = calculateWeddingBudget({ totalUsd: 10000, percentages: [50, 10, 10, 10, 10, 5, 10] });
    assert.equal(r.tier, 'custom');
    assert.equal(r.percentagesBalanced, false);
    assert.equal(Object.values(r.allocation).reduce((a, b) => a + b, 0), 10000);
  });

  it('rejects invalid totals, guests, tiers and percentage arrays', () => {
    assert.throws(() => calculateWeddingBudget({ totalUsd: 999 }), RangeError);
    assert.throws(() => calculateWeddingBudget({ totalUsd: Infinity }), TypeError);
    assert.throws(() => calculateWeddingBudget({ guests: 0 }), RangeError);
    assert.throws(() => calculateWeddingBudget({ tier: 'platinum' }), TypeError);
    assert.throws(() => calculateWeddingBudget({ percentages: [1, 2, 3] }), TypeError);
    assert.throws(() => calculateWeddingBudget({ percentages: [0, 0, 0, 0, 0, 0, 0] }), RangeError);
    assert.throws(() => calculateWeddingBudget({ percentages: [-1, 10, 10, 10, 10, 10, 10] }), RangeError);
  });
});

describe('package-wide guarantees', () => {
  const TOOLS = ['sarmale', 'weddingBar', 'juiceYield', 'weaveBundles', 'ovenRoast', 'cakePan', 'juiceCostRoi', 'sewInCost', 'weddingBudget'];
  const HOSTS = ['retetedupaingrediente.ro', 'evergreen.tips', 'topweavehairstyles.com', 'perfectweddingtips.com'];

  it('buildAttributionSnippet defaults to Google Link Spam Policy-safe rel="nofollow"', () => {
    const linked = buildAttributionSnippet({ tool: 'sarmale', includeLink: true });
    assert.match(linked, /rel="nofollow noopener noreferrer"/);
    assert.match(linked, /https:\/\/retetedupaingrediente\.ro\/unelte\/calculator-sarmale\//);
    const plain = buildAttributionSnippet({ tool: 'sarmale', includeLink: false });
    assert.equal(plain.includes('<a '), false);
  });

  it('all 9 attribution tools link to an exact portfolio host over https with nofollow and no tracking tags', () => {
    for (const tool of TOOLS) {
      const s = buildAttributionSnippet({ tool });
      const href = /href="([^"]+)"/.exec(s)?.[1];
      assert.ok(href, tool);
      const u = new URL(href);
      assert.equal(u.protocol, 'https:', tool);
      assert.ok(HOSTS.includes(u.hostname), `${tool} -> ${u.hostname}`);
      assert.equal(u.search, '', `${tool} must not carry tracking params`);
      assert.match(s, /rel="nofollow noopener noreferrer"/, tool);
      assert.equal(/YOURTAG|tag=/i.test(s), false, tool);
    }
    assert.match(buildAttributionSnippet({ tool: 'nope' }), /perfectweddingtips\.com/);
  });

  it('Romanian attribution labels keep strict ro-RO diacritics and the Evergreen ROI link targets the cost tool', () => {
    for (const tool of ['sarmale', 'ovenRoast', 'cakePan']) {
      const label = buildAttributionSnippet({ tool, includeLink: false });
      assert.match(label, /Rețete după Ingrediente/, tool);
      assert.equal(/[\u015E\u015F\u0162\u0163]/.test(label), false, `${tool} has a cedilla`);
      assert.equal(/Retete|dupa/.test(label), false, `${tool} is missing diacritics`);
    }
    assert.match(buildAttributionSnippet({ tool: 'juiceCostRoi' }), /evergreen\.tips\/tools\/juice-yield-cost-calculator\//);
  });

  it('is deterministic and never mutates caller-supplied inputs', () => {
    const ingredients = [{ name: 'Eggs', qty: 4, unit: 'pcs', isEgg: true }];
    const input = {
      sourcePan: { shape: 'round', diameterCm: 18 },
      targetPan: { shape: 'round', diameterCm: 24 },
      ingredients,
    };
    const frozen = JSON.stringify(input);
    const a = calculateCakePanConversion(input);
    const b = calculateCakePanConversion(input);
    assert.deepEqual(a, b);
    assert.equal(JSON.stringify(input), frozen);
    assert.deepEqual(calculateSewInAnnualCost({ methodId: 'frontal' }), calculateSewInAnnualCost({ methodId: 'frontal' }));
  });

  it('index.d.ts declares every runtime export and zero undeclared TS types (including RoastBone)', async () => {
    const dts = fs.readFileSync(new URL('../src/index.d.ts', import.meta.url), 'utf8');
    const declared = new Set([...dts.matchAll(/^export (?:function|const) (\w+)/gm)].map((m) => m[1]));
    const runtime = Object.keys(api);
    for (const name of runtime) assert.ok(declared.has(name), `missing .d.ts declaration for ${name}`);
    for (const name of declared) assert.ok(runtime.includes(name), `.d.ts declares non-existent export ${name}`);
    assert.match(dts, /export type RoastBone = 'dezosat' \| 'cu-os';/);

    const { checkDtsParity, checkDtsTypeReferences } = await import('../scripts/check-dts-parity.mjs');
    const parity = checkDtsParity({ mod: api, dtsSource: dts });
    assert.equal(parity.ok, true, parity.issues.join('; '));

    const brokenDts = dts.replace(/export type RoastBone = 'dezosat' \| 'cu-os';/, '');
    const brokenRef = checkDtsTypeReferences(brokenDts);
    assert.ok(
      brokenRef.issues.some((msg) => msg.includes("Undeclared TypeScript type reference 'RoastBone'")),
      'checkDtsTypeReferences must catch undeclared RoastBone'
    );
  });

  it('source and README stay UTF-8 without BOM and zero-dependency', () => {
    for (const rel of ['../src/index.mjs', '../src/index.d.ts', '../README.md', '../package.json']) {
      const buf = fs.readFileSync(new URL(rel, import.meta.url));
      assert.notDeepEqual([...buf.subarray(0, 3)], [0xef, 0xbb, 0xbf], `${rel} has a BOM`);
    }
    const src = fs.readFileSync(new URL('../src/index.mjs', import.meta.url), 'utf8');
    assert.equal(/^\s*import\s/m.test(src), false, 'index.mjs must not import anything');
    assert.equal(/require\(/.test(src), false);
    const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    assert.equal(pkg.dependencies, undefined);
    assert.equal(pkg.license, 'MIT');
  });
});
