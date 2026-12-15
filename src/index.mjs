/**
 * @editorial-calculators/core — Pure, zero-dependency, deterministic ESM calculation engines.
 * Licensed under MIT. Safe for browser & Node.js (>=18).
 */

function clamp(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function round(value, digits = 2) {
  const p = 10 ** digits;
  return Math.round((value + Number.EPSILON) * p) / p;
}

/**
 * 1. Traditional Romanian Sarmale Scaler (retetedupaingrediente.ro)
 */
export function calculateSarmale({
  guests = 10,
  piecesPerGuest = 5,
  cabbageType = 'murata',
} = {}) {
  const g = Math.round(clamp(guests, 1, 200, 10));
  const ppg = Math.round(clamp(piecesPerGuest, 2, 12, 5));
  const totalPieces = g * ppg;
  const meatKg = round((totalPieces * 32) / 1000, 2); // ~32g meat per piece
  const riceGrams = Math.round(meatKg * 125); // 125g rice / 1 kg meat
  const onionGrams = Math.round(meatKg * 250); // 250g onion / 1 kg meat
  const smokedMeatGrams = Math.round(meatKg * 220); // afumătură ~220g / 1 kg meat
  const tomatoPasteGrams = Math.round(meatKg * 100);
  const cabbageKg = round(totalPieces * (cabbageType === 'dulce' ? 0.048 : 0.055), 2);
  const potLiters = Math.max(4, Math.ceil(totalPieces / 10));

  return {
    guests: g,
    piecesPerGuest: ppg,
    cabbageType: cabbageType === 'dulce' ? 'dulce' : 'murata',
    totalPieces,
    meatKg,
    riceGrams,
    onionGrams,
    smokedMeatGrams,
    tomatoPasteGrams,
    cabbageKg,
    recommendedPotLiters: potLiters,
  };
}

/**
 * 2. Wedding Reception Alcohol & Bottle Estimator (perfectweddingtips.com)
 * Standard catering rule: 2 drinks/guest in hour 1 + 1 drink/guest each additional hour.
 */
export function calculateWeddingBar({
  guests = 100,
  hours = 5,
  style = 'full_bar',
  wineShare = 0.45,
  beerShare = 0.3,
  liquorShare = 0.25,
} = {}) {
  const g = Math.round(clamp(guests, 10, 1000, 100));
  const h = clamp(hours, 1, 10, 5);
  const drinksPerGuest = 2 + Math.max(0, h - 1) * 1;
  const totalDrinks = Math.ceil(g * drinksPerGuest);

  let w = clamp(wineShare, 0, 1, 0.45);
  let b = clamp(beerShare, 0, 1, 0.3);
  let l = style === 'beer_wine' ? 0 : clamp(liquorShare, 0, 1, 0.25);
  const sum = w + b + l;
  if (sum <= 0) {
    w = 0.55;
    b = 0.45;
    l = 0;
  } else {
    w /= sum;
    b /= sum;
    l /= sum;
  }

  const wineDrinks = Math.ceil(totalDrinks * w);
  const beerDrinks = Math.ceil(totalDrinks * b);
  const liquorDrinks = Math.ceil(totalDrinks * l);

  return {
    guests: g,
    hours: h,
    style: style === 'beer_wine' ? 'beer_wine' : 'full_bar',
    totalDrinks,
    wineBottles750ml: Math.ceil(wineDrinks / 5), // 5 pours per 750ml bottle
    beerUnits12oz: beerDrinks,
    liquorBottles750ml: Math.ceil(liquorDrinks / 16), // 16 x 1.5oz pours per 750ml bottle
    champagneToastBottles750ml: Math.ceil(g / 6), // 6 toast flutes per 750ml bottle
    iceLbs: Math.ceil(g * 1.5),
  };
}

/**
 * 3. Cold-Press vs. Centrifugal Juice Yield & Cost Estimator (evergreen.tips)
 */
const YIELD_RATES = {
  cold_press: {
    citrus: 0.62,
    apples_pears: 0.72,
    leafy_greens: 0.48,
    root_veg: 0.56,
    cucumber_celery: 0.78,
  },
  centrifugal: {
    citrus: 0.5,
    apples_pears: 0.62,
    leafy_greens: 0.28,
    root_veg: 0.46,
    cucumber_celery: 0.68,
  },
};

export function calculateJuiceYield({
  produceGrams = 1000,
  juicerType = 'cold_press',
  produceCategory = 'citrus',
  costPerKgUsd = 4.5,
} = {}) {
  const grams = clamp(produceGrams, 50, 25000, 1000);
  const jt = juicerType === 'centrifugal' ? 'centrifugal' : 'cold_press';
  const cat = Object.prototype.hasOwnProperty.call(YIELD_RATES[jt], produceCategory)
    ? produceCategory
    : 'citrus';
  const rate = YIELD_RATES[jt][cat];
  const yieldMl = Math.round(grams * rate);
  const yieldOz = round(yieldMl / 29.5735, 1);
  const servings8oz = round(yieldOz / 8, 1);
  const produceCostUsd = round((grams / 1000) * clamp(costPerKgUsd, 0, 100, 4.5), 2);
  const costPer8ozUsd = servings8oz > 0 ? round(produceCostUsd / servings8oz, 2) : 0;

  return {
    produceGrams: grams,
    juicerType: jt,
    produceCategory: cat,
    yieldRate: rate,
    yieldMl,
    yieldOz,
    servings8oz,
    produceCostUsd,
    costPer8ozUsd,
  };
}

/**
 * 4. Hair Weave Bundle Count Estimator (topweavehairstyles.com)
 * Industry baseline: 100g per bundle; longer lengths have shorter weft width and require more bundles.
 */
const WEAVE_TEXTURES = new Set(['body_wave', 'silky_straight', 'deep_curly', 'kinky_curly']);
const WEAVE_INSTALL_TYPES = new Set(['closure_sew_in', 'frontal_sew_in', 'traditional_sew_in']);
const WEAVE_HEAD_SIZES = new Set(['petite', 'average', 'large']);

export function calculateWeaveBundles({
  lengthInches = 20,
  texture = 'body_wave',
  installType = 'closure_sew_in',
  headSize = 'average',
} = {}) {
  const len = Math.round(clamp(lengthInches, 8, 32, 20));
  const tex = WEAVE_TEXTURES.has(texture) ? texture : 'body_wave';
  const inst = WEAVE_INSTALL_TYPES.has(installType) ? installType : 'closure_sew_in';
  const head = WEAVE_HEAD_SIZES.has(headSize) ? headSize : 'average';
  let base = 2;
  if (len >= 14 && len < 20) base = 3;
  else if (len >= 20 && len < 26) base = 3.5;
  else if (len >= 26) base = 4;

  const textureAdj =
    tex === 'silky_straight' ? 0.5 : tex === 'deep_curly' || tex === 'kinky_curly' ? -0.25 : 0;
  const installAdj = inst === 'frontal_sew_in' ? -0.5 : inst === 'traditional_sew_in' ? 0.25 : 0;
  const headAdj = head === 'large' ? 0.5 : head === 'petite' ? -0.25 : 0;

  const recommendedBundles = Math.max(2, Math.min(6, Math.ceil(base + textureAdj + installAdj + headAdj)));
  const totalWeightGrams = recommendedBundles * 100;

  return {
    lengthInches: len,
    texture: tex,
    installType: inst,
    headSize: head,
    recommendedBundles,
    totalWeightGrams,
  };
}

/* -------------------------------------------------------------------------- */
/* Strict-validation helpers (used by the v1.1 calculators below).            */
/* Unlike the v1.0 calculators (which clamp), these THROW on invalid input.   */
/* -------------------------------------------------------------------------- */

function requireNumber(name, value, min, max) {
  const n = typeof value === 'string' && value.trim() === '' ? NaN : Number(value);
  if (value === null || value === undefined || typeof value === 'boolean' || !Number.isFinite(n)) {
    throw new TypeError(`${name} must be a finite number.`);
  }
  if (n < min || n > max) {
    throw new RangeError(`${name} must be between ${min} and ${max}.`);
  }
  return n;
}

function deepFreezeRecord(map) {
  const out = {};
  for (const [k, v] of Object.entries(map)) {
    out[k] = v && typeof v === 'object' ? Object.freeze({ ...v }) : v;
  }
  return Object.freeze(out);
}

function requireOneOf(name, value, allowed) {
  if (!allowed.includes(value)) {
    throw new TypeError(`${name} must be one of: ${allowed.join(', ')}.`);
  }
  return value;
}

/**
 * 5. Oven Roast Time & Temperature Planner (retetedupaingrediente.ro)
 * Port of the verified production model (calculator-timp-friptura-cuptor/friptura-calc.js).
 * Cut / method / oven ids intentionally match the production page.
 */
export const ROAST_CUTS = deepFreezeRecord({
  'ceafa-porc': { minPerKg: 52, baseMin: 18, baseTempC: 180, brownTempC: 210, brownMin: 15, safeTempC: 63, idealTempC: 84, restMin: 15, yieldRatio: 0.74, portionCookedG: 180, allowBoneless: true, defaultBone: 'dezosat', allowDoneness: false },
  'pulpa-porc': { minPerKg: 55, baseMin: 20, baseTempC: 175, brownTempC: 210, brownMin: 15, safeTempC: 63, idealTempC: 82, restMin: 15, yieldRatio: 0.72, portionCookedG: 180, allowBoneless: true, defaultBone: 'dezosat', allowDoneness: false },
  'cotlet-porc': { minPerKg: 34, baseMin: 12, baseTempC: 185, brownTempC: 215, brownMin: 8, safeTempC: 63, idealTempC: 65, restMin: 10, yieldRatio: 0.78, portionCookedG: 175, allowBoneless: true, defaultBone: 'dezosat', allowDoneness: false },
  'ciolan-porc': { minPerKg: 68, baseMin: 30, baseTempC: 165, brownTempC: 225, brownMin: 22, safeTempC: 63, idealTempC: 88, restMin: 15, yieldRatio: 0.66, portionCookedG: 230, allowBoneless: false, defaultBone: 'cu-os', allowDoneness: false },
  'pui-intreg': { minPerKg: 44, baseMin: 15, baseTempC: 190, brownTempC: 215, brownMin: 12, safeTempC: 74, idealTempC: 74, restMin: 12, yieldRatio: 0.72, portionCookedG: 220, allowBoneless: false, defaultBone: 'cu-os', allowDoneness: false },
  'pulpe-pui': { minPerKg: 14, baseMin: 34, baseTempC: 195, brownTempC: 215, brownMin: 10, safeTempC: 74, idealTempC: 80, restMin: 8, yieldRatio: 0.76, portionCookedG: 210, allowBoneless: true, defaultBone: 'cu-os', allowDoneness: false },
  'curcan-intreg': { minPerKg: 35, baseMin: 25, baseTempC: 170, brownTempC: 205, brownMin: 18, safeTempC: 74, idealTempC: 74, restMin: 25, yieldRatio: 0.7, portionCookedG: 230, allowBoneless: false, defaultBone: 'cu-os', allowDoneness: false },
  'rata-intreaga': { minPerKg: 48, baseMin: 18, baseTempC: 175, brownTempC: 215, brownMin: 15, safeTempC: 74, idealTempC: 76, restMin: 15, yieldRatio: 0.64, portionCookedG: 230, allowBoneless: false, defaultBone: 'cu-os', allowDoneness: false },
  'vita-cuptor': { minPerKg: 40, baseMin: 15, baseTempC: 180, brownTempC: 215, brownMin: 10, safeTempC: 63, idealTempC: 63, restMin: 15, yieldRatio: 0.76, portionCookedG: 180, allowBoneless: true, defaultBone: 'dezosat', allowDoneness: true },
  'miel-cuptor': { minPerKg: 46, baseMin: 18, baseTempC: 175, brownTempC: 210, brownMin: 15, safeTempC: 63, idealTempC: 76, restMin: 15, yieldRatio: 0.72, portionCookedG: 200, allowBoneless: true, defaultBone: 'cu-os', allowDoneness: false },
});

const ROAST_METHODS = {
  'tava-acoperita': { timeMult: 1.0, tempDelta: 0, coverRatio: 0.75 },
  'punga-copt': { timeMult: 0.88, tempDelta: 0, maxTemp: 190, coverRatio: 0.85 },
  'slow-roast': { timeMult: 1.45, tempDelta: -25, coverRatio: 0.82 },
  'clasic-descoperit': { timeMult: 0.96, tempDelta: 0, coverRatio: 0 },
};

const ROAST_OVENS = {
  'electric-static': { tempDelta: 0, timeMult: 1.0 },
  'electric-ventilat': { tempDelta: -15, timeMult: 0.92 },
  gaz: { tempDelta: 0, timeMult: 1.04 },
};

const ROAST_DONENESS = {
  'medium-rare': { timeMult: 0.8, targetTempC: 57 },
  medium: { timeMult: 0.95, targetTempC: 63 },
  'bine-facuta': { timeMult: 1.25, targetTempC: 76 },
};

function fmtHHMM(totalMinutes) {
  const m = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function parseHHMM(str) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(str).trim());
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) {
    throw new RangeError('serveTime must be a valid 24h "HH:MM" time.');
  }
  return Number(m[1]) * 60 + Number(m[2]);
}

export function calculateOvenRoastTime({
  cutId = 'ceafa-porc',
  weightKg = 2,
  bone,
  method = 'tava-acoperita',
  oven = 'electric-static',
  startTemp = 'temperat',
  doneness = 'medium',
  serveTime = '13:30',
} = {}) {
  requireOneOf('cutId', cutId, Object.keys(ROAST_CUTS));
  const cut = ROAST_CUTS[cutId];
  const kg = requireNumber('weightKg', weightKg, 0.4, 10);
  requireOneOf('method', method, Object.keys(ROAST_METHODS));
  requireOneOf('oven', oven, Object.keys(ROAST_OVENS));
  requireOneOf('startTemp', startTemp, ['temperat', 'frigider']);
  requireOneOf('doneness', doneness, Object.keys(ROAST_DONENESS));
  if (bone !== undefined) requireOneOf('bone', bone, ['dezosat', 'cu-os']);
  const serveMin = parseHHMM(serveTime);

  const m = ROAST_METHODS[method];
  const o = ROAST_OVENS[oven];
  const boneKey = cut.allowBoneless ? bone || cut.defaultBone : 'cu-os';
  const donenessKey = cut.allowDoneness ? doneness : 'medium';

  let rawMin = cut.baseMin + kg * cut.minPerKg;
  if (cut.allowBoneless && boneKey === 'cu-os' && cut.defaultBone === 'dezosat') rawMin *= 1.12;
  else if (cut.allowBoneless && boneKey === 'dezosat' && cut.defaultBone === 'cu-os') rawMin *= 0.9;
  if (cut.allowDoneness) rawMin *= ROAST_DONENESS[donenessKey].timeMult;
  rawMin *= m.timeMult * o.timeMult;
  if (startTemp === 'frigider') rawMin += Math.max(10, rawMin * 0.1);
  const totalCookMin = Math.max(15, Math.round(rawMin / 5) * 5);

  let mainTempC = cut.baseTempC + m.tempDelta + o.tempDelta;
  if (m.maxTemp && mainTempC > m.maxTemp) mainTempC = m.maxTemp;
  mainTempC = Math.max(135, Math.min(220, Math.round(mainTempC / 5) * 5));

  let brownTempC = Math.min(230, cut.brownTempC + o.tempDelta);
  if (method === 'punga-copt') brownTempC = Math.min(200, brownTempC);
  brownTempC = Math.round(brownTempC / 5) * 5;

  let brownMin =
    m.coverRatio > 0
      ? Math.min(Math.round(totalCookMin * (1 - m.coverRatio)), Math.max(10, cut.brownMin))
      : 0;
  if (method === 'tava-acoperita' || method === 'slow-roast' || method === 'punga-copt') {
    brownMin = Math.max(10, Math.round(brownMin / 5) * 5);
  }
  const coveredMin = Math.max(0, totalCookMin - brownMin);
  const restMin = cut.restMin + (kg >= 3.5 ? 5 : 0);
  const targetTempC = cut.allowDoneness ? ROAST_DONENESS[donenessKey].targetTempC : cut.idealTempC;
  const cookedKg = Number((kg * cut.yieldRatio).toFixed(2));
  const portions = Math.max(2, Math.round((cookedKg * 1000) / cut.portionCookedG));

  const outOfOven = serveMin - restMin;
  const intoOven = outOfOven - totalCookMin;
  return {
    cutId,
    weightKg: kg,
    bone: boneKey,
    method,
    oven,
    startTemp,
    doneness: donenessKey,
    totalCookMin,
    coveredMin,
    brownMin,
    restMin,
    totalWithRestMin: totalCookMin + restMin,
    mainTempC,
    brownTempC,
    safeTempC: cut.safeTempC,
    targetTempC,
    cookedKg,
    portions,
    schedule: {
      takeOutOfFridge: fmtHHMM(startTemp === 'temperat' ? intoOven - 45 : intoOven - 15),
      preheat: fmtHHMM(intoOven - 15),
      intoOven: fmtHHMM(intoOven),
      uncover: brownMin > 0 ? fmtHHMM(outOfOven - brownMin) : null,
      outOfOven: fmtHHMM(outOfOven),
      serve: fmtHHMM(serveMin),
    },
  };
}

/**
 * 6. Cake / Baking Pan Conversion (retetedupaingrediente.ro)
 * Port of calculator-tava-tort-prajituri/tava-tort-calc.js (geometry, egg rounding, bake-time shift).
 */
const PAN_SHAPES = ['round', 'square', 'rectangle', 'loaf'];
const PAN_HEIGHT_MODES = { same: 1.0, taller: 1.15, thinner: 0.85 };

function panArea(name, pan) {
  if (!pan || typeof pan !== 'object') throw new TypeError(`${name} must be an object.`);
  requireOneOf(`${name}.shape`, pan.shape, PAN_SHAPES);
  if (pan.shape === 'round') {
    const d = requireNumber(`${name}.diameterCm`, pan.diameterCm, 10, 45);
    return { areaCm2: Math.PI * (d / 2) ** 2 };
  }
  if (pan.shape === 'square') {
    const s = requireNumber(`${name}.sideCm`, pan.sideCm, 10, 45);
    return { areaCm2: s * s };
  }
  const l = requireNumber(`${name}.lengthCm`, pan.lengthCm, 10, 55);
  const w = requireNumber(`${name}.widthCm`, pan.widthCm, 6, 50);
  return { areaCm2: l * w };
}

function roundIngredientQty(value, unit, isEgg) {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (isEgg) return Math.max(1, Math.round(value));
  if (unit === 'g' || unit === 'ml') {
    if (value >= 100) return Math.round(value / 5) * 5;
    if (value >= 20) return Math.round(value);
    return Number((Math.round(value * 2) / 2).toFixed(1));
  }
  return Number((Math.round(value * 4) / 4).toFixed(2));
}

export function calculateCakePanConversion({
  sourcePan,
  targetPan,
  heightMode = 'same',
  baseTempC = 175,
  baseBakeMin = 35,
  roundEggs = true,
  ingredients = [],
} = {}) {
  const src = panArea('sourcePan', sourcePan);
  const dst = panArea('targetPan', targetPan);
  requireOneOf('heightMode', heightMode, Object.keys(PAN_HEIGHT_MODES));
  const tempBase = requireNumber('baseTempC', baseTempC, 120, 260);
  const bakeBase = requireNumber('baseBakeMin', baseBakeMin, 10, 240);
  if (!Array.isArray(ingredients)) throw new TypeError('ingredients must be an array.');

  const rawFactor = (dst.areaCm2 / src.areaCm2) * PAN_HEIGHT_MODES[heightMode];
  const eggItem = ingredients.find((i) => i && i.isEgg && Number(i.qty) > 0);
  let effectiveFactor = rawFactor;
  let targetEggs = null;
  if (eggItem) {
    targetEggs = Math.max(1, Math.round(Number(eggItem.qty) * rawFactor));
    if (roundEggs) effectiveFactor = targetEggs / Number(eggItem.qty);
  }

  const scaledIngredients = ingredients.map((ing, idx) => {
    if (!ing || typeof ing.name !== 'string') throw new TypeError(`ingredients[${idx}].name must be a string.`);
    const qty = requireNumber(`ingredients[${idx}].qty`, ing.qty, 0, 1e6);
    const exact = qty * effectiveFactor;
    const scaledQty =
      ing.isEgg && !roundEggs ? Number(exact.toFixed(1)) : roundIngredientQty(exact, ing.unit, Boolean(ing.isEgg));
    return { name: ing.name, unit: ing.unit ?? '', isEgg: Boolean(ing.isEgg), sourceQty: qty, scaledQty };
  });

  let tempDelta = 0;
  let bakeMin = bakeBase;
  if (rawFactor >= 1.35 || heightMode === 'taller') {
    tempDelta = rawFactor >= 1.65 ? -10 : -5;
    bakeMin = Math.round((bakeBase * Math.min(1.32, 1 + (rawFactor - 1) * 0.28)) / 5) * 5;
  } else if (rawFactor <= 0.78 || heightMode === 'thinner') {
    bakeMin = Math.max(18, Math.round((bakeBase * Math.max(0.75, 1 - (1 - rawFactor) * 0.3)) / 5) * 5);
  }
  const recommendedTempC = tempBase + tempDelta;

  return {
    sourceAreaCm2: Math.round(src.areaCm2),
    targetAreaCm2: Math.round(dst.areaCm2),
    rawFactor: Number(rawFactor.toFixed(3)),
    effectiveFactor: Number(effectiveFactor.toFixed(3)),
    deltaPct: Math.round((effectiveFactor - 1) * 100),
    targetEggs,
    recommendedTempC,
    recommendedTempFanC: recommendedTempC - 15,
    estimatedBakeMin: bakeMin,
    ingredients: scaledIngredients,
  };
}

/**
 * 7. Juicer Cost & ROI Calculator (evergreen.tips)
 * Composes calculateJuiceYield with a user-supplied juicer price and store-bought price.
 * The default storeJuicePer8ozUsd is an editable planning assumption, not a measured statistic.
 */
export function calculateJuiceCostRoi({
  juicerPriceUsd = 300,
  produceGramsPerBatch = 1500,
  batchesPerWeek = 4,
  juicerType = 'cold_press',
  produceCategory = 'apples_pears',
  costPerKgUsd = 4.5,
  storeJuicePer8ozUsd = 4,
} = {}) {
  const price = requireNumber('juicerPriceUsd', juicerPriceUsd, 0, 10000);
  const grams = requireNumber('produceGramsPerBatch', produceGramsPerBatch, 50, 25000);
  const batches = requireNumber('batchesPerWeek', batchesPerWeek, 0.25, 21);
  const kgCost = requireNumber('costPerKgUsd', costPerKgUsd, 0, 100);
  const store = requireNumber('storeJuicePer8ozUsd', storeJuicePer8ozUsd, 0.1, 50);
  requireOneOf('juicerType', juicerType, ['cold_press', 'centrifugal']);
  requireOneOf('produceCategory', produceCategory, Object.keys(YIELD_RATES.cold_press));

  const batch = calculateJuiceYield({
    produceGrams: grams,
    juicerType,
    produceCategory,
    costPerKgUsd: kgCost,
  });
  const servingsPerWeek = round(batch.servings8oz * batches, 1);
  const homeWeeklyCostUsd = round(batch.produceCostUsd * batches, 2);
  const storeWeeklyCostUsd = round(servingsPerWeek * store, 2);
  const weeklySavingsUsd = round(storeWeeklyCostUsd - homeWeeklyCostUsd, 2);
  const breakEvenWeeks =
    weeklySavingsUsd > 0 ? (price === 0 ? 0 : Math.ceil(price / weeklySavingsUsd)) : null;
  const firstYearNetSavingsUsd = round(weeklySavingsUsd * 52 - price, 2);

  return {
    juicerType,
    produceCategory,
    yieldMlPerBatch: batch.yieldMl,
    servings8ozPerBatch: batch.servings8oz,
    homeCostPer8ozUsd: batch.costPer8ozUsd,
    storeCostPer8ozUsd: store,
    servingsPerWeek,
    homeWeeklyCostUsd,
    storeWeeklyCostUsd,
    weeklySavingsUsd,
    breakEvenWeeks,
    firstYearNetSavingsUsd,
  };
}

/**
 * 8. Sew-In / Weave Annual Cost (topweavehairstyles.com)
 * Port of the pure engine in src/lib/sewInCostCalculator.js (US planning bands, not survey data).
 */
export const SEW_IN_METHODS = deepFreezeRecord({
  'leave-out': { baseLaborUsd: 215, maintenanceWashUsd: 75, laceRelayUsd: 0, takedownUsd: 65, laceBaseUsd: 0, bundleOffset: 0, defaultWearWeeks: 7, restWeeksBetween: 1.5 },
  closure: { baseLaborUsd: 265, maintenanceWashUsd: 80, laceRelayUsd: 55, takedownUsd: 70, laceBaseUsd: 115, bundleOffset: -0.4, defaultWearWeeks: 7, restWeeksBetween: 1.5 },
  frontal: { baseLaborUsd: 335, maintenanceWashUsd: 90, laceRelayUsd: 75, takedownUsd: 75, laceBaseUsd: 175, bundleOffset: -0.75, defaultWearWeeks: 5, restWeeksBetween: 1.5 },
  'quick-weave': { baseLaborUsd: 135, maintenanceWashUsd: 0, laceRelayUsd: 0, takedownUsd: 45, laceBaseUsd: 0, bundleOffset: 0.1, defaultWearWeeks: 3, restWeeksBetween: 1 },
});

const SEW_IN_HAIR = {
  virgin: { bundleBase14Usd: 92, per2InchUsd: 14, laceMultiplier: 1.0, reuseCycles: 2.5, quickWeaveReuseCycles: 1.25 },
  raw: { bundleBase14Usd: 145, per2InchUsd: 22, laceMultiplier: 1.45, reuseCycles: 4.0, quickWeaveReuseCycles: 1.5 },
  budget: { bundleBase14Usd: 55, per2InchUsd: 8, laceMultiplier: 0.72, reuseCycles: 1.0, quickWeaveReuseCycles: 1.0 },
  byo: { bundleBase14Usd: 0, per2InchUsd: 0, laceMultiplier: 0, reuseCycles: 1.0, quickWeaveReuseCycles: 1.0 },
};

const SEW_IN_METROS = {
  national: { laborMultiplier: 1.0, diySuppliesUsd: 0 },
  major: { laborMultiplier: 1.32, diySuppliesUsd: 0 },
  boutique: { laborMultiplier: 1.55, diySuppliesUsd: 0 },
  diy: { laborMultiplier: 0, diySuppliesUsd: 32 },
};

const SEW_IN_LENGTHS = [12, 14, 16, 18, 20, 22, 24, 26, 28, 30];
const SEW_IN_TIPS = [0, 15, 18, 20];

function sewInBundles(length, offset) {
  let base;
  if (length <= 12) base = 2.1;
  else if (length <= 14) base = 2.5;
  else if (length <= 16) base = 2.85;
  else if (length <= 18) base = 3.05;
  else if (length <= 20) base = 3.45;
  else if (length <= 22) base = 3.75;
  else if (length <= 24) base = 4.05;
  else if (length <= 26) base = 4.45;
  else if (length <= 28) base = 4.8;
  else base = 5.1;
  return Math.min(5, Math.max(2, Math.round(base + offset)));
}

export function calculateSewInAnnualCost({
  methodId = 'closure',
  hairTierId = 'virgin',
  lengthInches = 18,
  metroId = 'national',
  wearWeeks,
  includeMaintenance = true,
  includeTakedown = true,
  tipPct = 18,
} = {}) {
  requireOneOf('methodId', methodId, Object.keys(SEW_IN_METHODS));
  requireOneOf('hairTierId', hairTierId, Object.keys(SEW_IN_HAIR));
  requireOneOf('metroId', metroId, Object.keys(SEW_IN_METROS));
  const tip = requireNumber('tipPct', tipPct, 0, 20);
  requireOneOf('tipPct', tip, SEW_IN_TIPS);
  const len = requireNumber('lengthInches', lengthInches, 12, 30);
  const method = SEW_IN_METHODS[methodId];
  const hair = SEW_IN_HAIR[hairTierId];
  const metro = SEW_IN_METROS[metroId];
  const weeks =
    wearWeeks === undefined ? method.defaultWearWeeks : requireNumber('wearWeeks', wearWeeks, 2, 12);
  const targetLength = SEW_IN_LENGTHS.reduce((best, opt) =>
    Math.abs(opt - len) < Math.abs(best - len) ? opt : best,
  );
  const isDiy = metroId === 'diy';

  const steps = Math.max(0, (targetLength - 14) / 2);
  const bundlesNeeded = sewInBundles(targetLength, method.bundleOffset);
  let bundlesCost = 0;
  let lacePieceCost = 0;
  if (hairTierId !== 'byo') {
    bundlesCost = bundlesNeeded * Math.round(hair.bundleBase14Usd + steps * hair.per2InchUsd);
    if (method.laceBaseUsd > 0) {
      lacePieceCost = Math.round((method.laceBaseUsd + Math.round(steps * 12)) * hair.laceMultiplier);
    }
  }
  const hairTotal = bundlesCost + lacePieceCost;
  const installLabor = isDiy ? metro.diySuppliesUsd : Math.round(method.baseLaborUsd * metro.laborMultiplier);

  const maintWash =
    includeMaintenance && method.maintenanceWashUsd > 0
      ? isDiy ? 14 : Math.round(method.maintenanceWashUsd * metro.laborMultiplier)
      : 0;
  const laceRelay =
    includeMaintenance && method.laceRelayUsd > 0
      ? isDiy ? 12 : Math.round(method.laceRelayUsd * metro.laborMultiplier)
      : 0;
  const maintenanceCost = maintWash + laceRelay;
  const takedownCost =
    includeTakedown && method.takedownUsd > 0
      ? isDiy ? 10 : Math.round(method.takedownUsd * metro.laborMultiplier)
      : 0;

  const installTip = isDiy ? 0 : Math.round((installLabor * tip) / 100);
  const careTip = isDiy ? 0 : Math.round(((maintenanceCost + takedownCost) * tip) / 100);
  const totalTip = installTip + careTip;
  const dayOneTotal = hairTotal + installLabor + installTip;

  const reuseCycles = methodId === 'quick-weave' ? hair.quickWeaveReuseCycles : hair.reuseCycles;
  const laceReuseCycles = method.laceBaseUsd > 0 ? Math.min(reuseCycles, 2) : 1;
  const amortizedHairPerCycle = Math.round(
    bundlesCost / Math.max(1, reuseCycles) + lacePieceCost / Math.max(1, laceReuseCycles),
  );
  const trueCycleCost = Math.round(amortizedHairPerCycle + installLabor + maintenanceCost + takedownCost + totalTip);
  const costPerWeek = Math.round((trueCycleCost / weeks) * 100) / 100;

  const cyclesPerYear = Math.min(12, Math.max(3, Math.round(52 / (weeks + method.restWeeksBetween))));
  const annualBundleSets = hairTierId === 'byo' ? 0 : Math.max(1, Math.ceil(cyclesPerYear / Math.max(1, reuseCycles)));
  const annualLacePieces =
    hairTierId === 'byo' || method.laceBaseUsd === 0
      ? 0
      : Math.max(1, Math.ceil(cyclesPerYear / Math.max(1, laceReuseCycles)));
  const annualHairSpend = annualBundleSets * bundlesCost + annualLacePieces * lacePieceCost;
  const annualSalonAndCareSpend = cyclesPerYear * (installLabor + maintenanceCost + takedownCost + totalTip);

  return {
    methodId,
    hairTierId,
    metroId,
    lengthInches: targetLength,
    wearWeeks: weeks,
    bundlesNeeded,
    hairTotal,
    installLabor,
    maintenanceCost,
    takedownCost,
    totalTip,
    dayOneTotal,
    trueCycleCost,
    costPerWeek,
    cyclesPerYear,
    annualHairSpend,
    annualSalonAndCareSpend,
    annualTotal: annualHairSpend + annualSalonAndCareSpend,
  };
}

/**
 * 9. Wedding Budget Allocator (perfectweddingtips.com)
 * Port of the largest-remainder allocation and tier presets from public/assets/wedding-calculators.js.
 * Category amounts always sum exactly to the (rounded) total.
 */
export const WEDDING_BUDGET_CATEGORIES = Object.freeze([
  'venue',
  'photo',
  'attire',
  'flowers',
  'music',
  'planner',
  'buffer',
]);

const WEDDING_BUDGET_TIERS = {
  essential: [47, 10, 8, 9, 8, 3, 15],
  classic: [45, 12, 9, 10, 8, 6, 10],
  luxury: [42, 13, 10, 12, 8, 9, 6],
};

export function calculateWeddingBudget({
  totalUsd = 35000,
  guests = 100,
  tier = 'classic',
  percentages,
} = {}) {
  const total = Math.round(requireNumber('totalUsd', totalUsd, 1000, 1e7));
  const g = Math.floor(requireNumber('guests', guests, 1, 2000));
  let pcts;
  if (percentages !== undefined) {
    if (!Array.isArray(percentages) || percentages.length !== WEDDING_BUDGET_CATEGORIES.length) {
      throw new TypeError(`percentages must be an array of ${WEDDING_BUDGET_CATEGORIES.length} numbers.`);
    }
    pcts = percentages.map((p, i) => requireNumber(`percentages[${i}]`, p, 0, 100));
    if (pcts.reduce((a, b) => a + b, 0) <= 0) throw new RangeError('percentages must sum to more than 0.');
  } else {
    requireOneOf('tier', tier, Object.keys(WEDDING_BUDGET_TIERS));
    pcts = WEDDING_BUDGET_TIERS[tier];
  }
  const sum = pcts.reduce((a, b) => a + b, 0);
  const raw = pcts.map((p) => (total * p) / sum);
  const amounts = raw.map(Math.floor);
  const left = total - amounts.reduce((a, b) => a + b, 0);
  raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i)
    .slice(0, left)
    .forEach((o) => {
      amounts[o.i] += 1;
    });

  const allocation = {};
  WEDDING_BUDGET_CATEGORIES.forEach((c, i) => {
    allocation[c] = amounts[i];
  });
  return {
    totalUsd: total,
    guests: g,
    tier: percentages === undefined ? tier : 'custom',
    percentagesBalanced: Math.abs(sum - 100) < 1e-9,
    allocation,
    perGuestUsd: Math.round(total / g),
    venuePerGuestUsd: Math.round(allocation.venue / g),
  };
}

const ATTRIBUTION_MAP = {
  ovenRoast: {
    label: 'Calculator timp friptură la cuptor — Rețete după Ingrediente',
    url: 'https://retetedupaingrediente.ro/unelte/calculator-timp-friptura-cuptor/',
  },
  cakePan: {
    label: 'Calculator convertor tăvi tort — Rețete după Ingrediente',
    url: 'https://retetedupaingrediente.ro/unelte/calculator-tava-tort-prajituri/',
  },
  juiceCostRoi: {
    label: 'Juice Yield & Cost Calculator — Evergreen Tips',
    url: 'https://evergreen.tips/tools/juice-yield-cost-calculator/',
  },
  sewInCost: {
    label: 'Sew-In Cost & Maintenance Calculator — TopWeave Hairstyles',
    url: 'https://topweavehairstyles.com/tools/sew-in-cost-and-maintenance-calculator/',
  },
  weddingBudget: {
    label: 'Wedding Budget Calculator — Perfect Wedding Tips',
    url: 'https://perfectweddingtips.com/wedding-budget-calculator/',
  },
  sarmale: {
    label: 'Calculator Sarmale — Rețete după Ingrediente',
    url: 'https://retetedupaingrediente.ro/unelte/calculator-sarmale/',
  },
  weddingBar: {
    label: 'Wedding Alcohol Calculator — Perfect Wedding Tips',
    url: 'https://perfectweddingtips.com/wedding-alcohol-calculator/',
  },
  juiceYield: {
    label: 'Juice Yield Calculator — Evergreen Tips',
    url: 'https://evergreen.tips/juice-yield-calculator/',
  },
  weaveBundles: {
    label: 'Weave Bundle & Length Calculator — TopWeave Hairstyles',
    url: 'https://topweavehairstyles.com/tools/weave-bundle-length-calculator/',
  },
};

/**
 * Optional, Google Link Spam Policy-compliant attribution snippet.
 * Defaults to rel="nofollow noopener noreferrer" when includeLink=true.
 */
export function buildAttributionSnippet({ tool = 'weddingBar', includeLink = true } = {}) {
  const entry = Object.prototype.hasOwnProperty.call(ATTRIBUTION_MAP, tool)
    ? ATTRIBUTION_MAP[tool]
    : ATTRIBUTION_MAP.weddingBar;
  if (!includeLink) {
    return `Methodology reference: ${entry.label}`;
  }
  return `Methodology reference: <a href="${entry.url}" rel="nofollow noopener noreferrer">${entry.label}</a>`;
}
