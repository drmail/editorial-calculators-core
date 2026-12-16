export interface SarmaleInput {
  guests?: number;
  piecesPerGuest?: number;
  cabbageType?: 'murata' | 'dulce';
}

export interface SarmaleResult {
  guests: number;
  piecesPerGuest: number;
  cabbageType: 'murata' | 'dulce';
  totalPieces: number;
  meatKg: number;
  riceGrams: number;
  onionGrams: number;
  smokedMeatGrams: number;
  tomatoPasteGrams: number;
  cabbageKg: number;
  recommendedPotLiters: number;
}

export interface WeddingBarInput {
  guests?: number;
  hours?: number;
  style?: 'full_bar' | 'beer_wine';
  wineShare?: number;
  beerShare?: number;
  liquorShare?: number;
}

export interface WeddingBarResult {
  guests: number;
  hours: number;
  style: 'full_bar' | 'beer_wine';
  totalDrinks: number;
  wineBottles750ml: number;
  beerUnits12oz: number;
  liquorBottles750ml: number;
  champagneToastBottles750ml: number;
  iceLbs: number;
}

export interface JuiceYieldInput {
  produceGrams?: number;
  juicerType?: 'cold_press' | 'centrifugal';
  produceCategory?: 'citrus' | 'apples_pears' | 'leafy_greens' | 'root_veg' | 'cucumber_celery';
  costPerKgUsd?: number;
}

export interface JuiceYieldResult {
  produceGrams: number;
  juicerType: 'cold_press' | 'centrifugal';
  produceCategory: string;
  yieldRate: number;
  yieldMl: number;
  yieldOz: number;
  servings8oz: number;
  produceCostUsd: number;
  costPer8ozUsd: number;
}

export interface WeaveBundlesInput {
  lengthInches?: number;
  texture?: 'body_wave' | 'silky_straight' | 'deep_curly' | 'kinky_curly';
  installType?: 'closure_sew_in' | 'frontal_sew_in' | 'traditional_sew_in';
  headSize?: 'petite' | 'average' | 'large';
}

export interface WeaveBundlesResult {
  lengthInches: number;
  texture: string;
  installType: string;
  headSize: string;
  recommendedBundles: number;
  totalWeightGrams: number;
}

/* ---- v1.1 calculators: STRICT validation (throw TypeError / RangeError on invalid input) ---- */

export type RoastCutId =
  | 'ceafa-porc'
  | 'pulpa-porc'
  | 'cotlet-porc'
  | 'ciolan-porc'
  | 'pui-intreg'
  | 'pulpe-pui'
  | 'curcan-intreg'
  | 'rata-intreaga'
  | 'vita-cuptor'
  | 'miel-cuptor';

export type RoastBone = 'dezosat' | 'cu-os';

export interface OvenRoastInput {
  cutId?: RoastCutId;
  /** 0.4 – 10 kg */
  weightKg?: number;
  bone?: RoastBone;
  method?: 'tava-acoperita' | 'punga-copt' | 'slow-roast' | 'clasic-descoperit';
  oven?: 'electric-static' | 'electric-ventilat' | 'gaz';
  startTemp?: 'temperat' | 'frigider';
  /** Only used for `vita-cuptor`. */
  doneness?: 'medium-rare' | 'medium' | 'bine-facuta';
  /** 24h "HH:MM" */
  serveTime?: string;
}

export interface OvenRoastResult {
  cutId: RoastCutId;
  weightKg: number;
  bone: RoastBone;
  method: string;
  oven: string;
  startTemp: string;
  doneness: string;
  totalCookMin: number;
  coveredMin: number;
  brownMin: number;
  restMin: number;
  totalWithRestMin: number;
  mainTempC: number;
  brownTempC: number;
  safeTempC: number;
  targetTempC: number;
  cookedKg: number;
  portions: number;
  schedule: {
    takeOutOfFridge: string;
    preheat: string;
    intoOven: string;
    /** null when the method has no uncovered browning phase. */
    uncover: string | null;
    outOfOven: string;
    serve: string;
  };
}

export type PanShape = 'round' | 'square' | 'rectangle' | 'loaf';

export interface PanInput {
  shape: PanShape;
  /** shape = 'round', 10 – 45 */
  diameterCm?: number;
  /** shape = 'square', 10 – 45 */
  sideCm?: number;
  /** shape = 'rectangle' | 'loaf', 10 – 55 */
  lengthCm?: number;
  /** shape = 'rectangle' | 'loaf', 6 – 50 */
  widthCm?: number;
}

export interface CakeIngredientInput {
  name: string;
  qty: number;
  unit?: string;
  isEgg?: boolean;
}

export interface CakePanInput {
  sourcePan: PanInput;
  targetPan: PanInput;
  heightMode?: 'same' | 'taller' | 'thinner';
  baseTempC?: number;
  baseBakeMin?: number;
  /** Round eggs to whole eggs and rescale every ingredient (default true). */
  roundEggs?: boolean;
  ingredients?: CakeIngredientInput[];
}

export interface CakePanResult {
  sourceAreaCm2: number;
  targetAreaCm2: number;
  rawFactor: number;
  effectiveFactor: number;
  deltaPct: number;
  targetEggs: number | null;
  recommendedTempC: number;
  recommendedTempFanC: number;
  estimatedBakeMin: number;
  ingredients: Array<{ name: string; unit: string; isEgg: boolean; sourceQty: number; scaledQty: number }>;
}

export interface JuiceCostRoiInput {
  juicerPriceUsd?: number;
  produceGramsPerBatch?: number;
  batchesPerWeek?: number;
  juicerType?: 'cold_press' | 'centrifugal';
  produceCategory?: 'citrus' | 'apples_pears' | 'leafy_greens' | 'root_veg' | 'cucumber_celery';
  costPerKgUsd?: number;
  /** Your local store-bought price per 8 oz; an editable assumption, not a statistic. */
  storeJuicePer8ozUsd?: number;
}

export interface JuiceCostRoiResult {
  juicerType: 'cold_press' | 'centrifugal';
  produceCategory: string;
  yieldMlPerBatch: number;
  servings8ozPerBatch: number;
  homeCostPer8ozUsd: number;
  storeCostPer8ozUsd: number;
  servingsPerWeek: number;
  homeWeeklyCostUsd: number;
  storeWeeklyCostUsd: number;
  weeklySavingsUsd: number;
  /** null when home juicing does not save money. */
  breakEvenWeeks: number | null;
  firstYearNetSavingsUsd: number;
}

export type SewInMethodId = 'leave-out' | 'closure' | 'frontal' | 'quick-weave';

export interface SewInAnnualCostInput {
  methodId?: SewInMethodId;
  hairTierId?: 'virgin' | 'raw' | 'budget' | 'byo';
  /** 12 – 30, snapped to the nearest even length option. */
  lengthInches?: number;
  metroId?: 'national' | 'major' | 'boutique' | 'diy';
  /** 2 – 12; defaults to the method's typical wear window. */
  wearWeeks?: number;
  includeMaintenance?: boolean;
  includeTakedown?: boolean;
  tipPct?: 0 | 15 | 18 | 20;
}

export interface SewInAnnualCostResult {
  methodId: SewInMethodId;
  hairTierId: string;
  metroId: string;
  lengthInches: number;
  wearWeeks: number;
  bundlesNeeded: number;
  hairTotal: number;
  installLabor: number;
  maintenanceCost: number;
  takedownCost: number;
  totalTip: number;
  dayOneTotal: number;
  trueCycleCost: number;
  costPerWeek: number;
  cyclesPerYear: number;
  annualHairSpend: number;
  annualSalonAndCareSpend: number;
  annualTotal: number;
}

export type WeddingBudgetCategory = 'venue' | 'photo' | 'attire' | 'flowers' | 'music' | 'planner' | 'buffer';

export interface WeddingBudgetInput {
  /** 1,000 – 10,000,000 */
  totalUsd?: number;
  guests?: number;
  tier?: 'essential' | 'classic' | 'luxury';
  /** 7 non-negative numbers in WEDDING_BUDGET_CATEGORIES order; overrides `tier`. */
  percentages?: number[];
}

export interface WeddingBudgetResult {
  totalUsd: number;
  guests: number;
  tier: 'essential' | 'classic' | 'luxury' | 'custom';
  percentagesBalanced: boolean;
  /** Whole-dollar amounts that always sum exactly to `totalUsd`. */
  allocation: Record<WeddingBudgetCategory, number>;
  perGuestUsd: number;
  venuePerGuestUsd: number;
}

export type AttributionTool =
  | 'sarmale'
  | 'weddingBar'
  | 'juiceYield'
  | 'weaveBundles'
  | 'ovenRoast'
  | 'cakePan'
  | 'juiceCostRoi'
  | 'sewInCost'
  | 'weddingBudget';

export interface RoastCutSpec {
  readonly minPerKg: number;
  readonly baseMin: number;
  readonly baseTempC: number;
  readonly brownTempC: number;
  readonly brownMin: number;
  readonly safeTempC: number;
  readonly idealTempC: number;
  readonly restMin: number;
  readonly yieldRatio: number;
  readonly portionCookedG: number;
  readonly allowBoneless: boolean;
  readonly defaultBone: RoastBone;
  readonly allowDoneness: boolean;
}

export interface SewInMethodSpec {
  readonly baseLaborUsd: number;
  readonly maintenanceWashUsd: number;
  readonly laceRelayUsd: number;
  readonly takedownUsd: number;
  readonly laceBaseUsd: number;
  readonly bundleOffset: number;
  readonly defaultWearWeeks: number;
  readonly restWeeksBetween: number;
}

export const ROAST_CUTS: Readonly<Record<RoastCutId, Readonly<RoastCutSpec>>>;
export const SEW_IN_METHODS: Readonly<Record<SewInMethodId, Readonly<SewInMethodSpec>>>;
export const WEDDING_BUDGET_CATEGORIES: readonly WeddingBudgetCategory[];

export function calculateSarmale(input?: SarmaleInput): SarmaleResult;
export function calculateWeddingBar(input?: WeddingBarInput): WeddingBarResult;
export function calculateJuiceYield(input?: JuiceYieldInput): JuiceYieldResult;
export function calculateWeaveBundles(input?: WeaveBundlesInput): WeaveBundlesResult;
export function calculateOvenRoastTime(input?: OvenRoastInput): OvenRoastResult;
export function calculateCakePanConversion(input: CakePanInput): CakePanResult;
export function calculateJuiceCostRoi(input?: JuiceCostRoiInput): JuiceCostRoiResult;
export function calculateSewInAnnualCost(input?: SewInAnnualCostInput): SewInAnnualCostResult;
export function calculateWeddingBudget(input?: WeddingBudgetInput): WeddingBudgetResult;
/** Optional attribution. Defaults to rel="nofollow noopener noreferrer" (Google Link Spam Policy-safe). */
export function buildAttributionSnippet(input?: { tool?: AttributionTool; includeLink?: boolean }): string;
