#!/usr/bin/env node
/**
 * Zero-dependency ESM runtime <-> src/index.d.ts export, literal-union, and
 * strict type-reference declaration check.
 * Fails closed (exit 1) if any runtime export, kind (function vs const), frozen
 * key-set union, or referenced TypeScript type identifier is undeclared/mismatched.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');
const DEFAULT_ESM_PATH = path.join(PKG_ROOT, 'src', 'index.mjs');
const DEFAULT_DTS_PATH = path.join(PKG_ROOT, 'src', 'index.d.ts');

const TS_BUILTIN_TYPES = new Set([
  'string',
  'number',
  'boolean',
  'bigint',
  'symbol',
  'null',
  'undefined',
  'void',
  'never',
  'unknown',
  'any',
  'object',
  'true',
  'false',
  'readonly',
  'keyof',
  'typeof',
  'infer',
  'is',
  'asserts',
  'Array',
  'ReadonlyArray',
  'Record',
  'Readonly',
  'Partial',
  'Required',
  'Pick',
  'Omit',
  'Exclude',
  'Extract',
  'NonNullable',
  'ReturnType',
  'Parameters',
  'InstanceType',
  'Awaited',
  'Promise',
  'Map',
  'ReadonlyMap',
  'Set',
  'ReadonlySet',
  'Date',
  'RegExp',
  'Error',
  'TypeError',
  'RangeError',
  'Uint8Array',
]);

function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
}

/**
 * Extracts exported runtime value declarations (`export [declare] function|const|let|var <name>`)
 * from a TypeScript `.d.ts` file. Returns Map<name, 'function' | 'value'>.
 */
export function parseDtsValueExports(dtsSource) {
  const clean = stripComments(String(dtsSource || ''));
  const exportsMap = new Map();
  const declRe = /^\s*export\s+(?:declare\s+)?(function|const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\b/gm;
  for (const match of clean.matchAll(declRe)) {
    const kind = match[1] === 'function' ? 'function' : 'value';
    exportsMap.set(match[2], kind);
  }
  return exportsMap;
}

/**
 * Extracts declared type & interface names in a `.d.ts` file and verifies every
 * PascalCase / type-position reference resolves to a declared or built-in TypeScript type.
 */
export function checkDtsTypeReferences(dtsSource) {
  const issues = [];
  const noComments = stripComments(String(dtsSource || ''));
  // Strip string literals so union members like 'dezosat' | 'cu-os' are never mistaken for identifiers.
  const clean = noComments
    .replace(/'(?:\\.|[^'\\])*'/g, "''")
    .replace(/"(?:\\.|[^"\\])*"/g, '""');

  const declaredTypes = new Set();
  const typeDeclRe = /\b(?:export\s+)?(?:declare\s+)?(?:type|interface|enum|class)\s+([A-Za-z_$][A-Za-z0-9_$]*)(?:\s*<([^>]*)>)?/g;
  for (const m of clean.matchAll(typeDeclRe)) {
    declaredTypes.add(m[1]);
    if (m[2]) {
      for (const gp of m[2].split(',')) {
        const paramName = gp.trim().split(/\s+/)[0];
        if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(paramName)) declaredTypes.add(paramName);
      }
    }
  }

  for (const m of clean.matchAll(/\bexport\s+type\s*\{([^}]*)\}/g)) {
    for (const part of m[1].split(',')) {
      const tokens = part.trim().split(/\s+as\s+/);
      const local = (tokens[tokens.length - 1] || '').trim();
      if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(local)) declaredTypes.add(local);
    }
  }

  // Balanced delimiter check
  const pairs = [
    ['{', '}'],
    ['(', ')'],
    ['[', ']'],
  ];
  for (const [open, close] of pairs) {
    const openCount = clean.split(open).length - 1;
    const closeCount = clean.split(close).length - 1;
    if (openCount !== closeCount) {
      issues.push(`Unbalanced '${open}' (${openCount}) vs '${close}' (${closeCount}) in src/index.d.ts`);
    }
  }

  // Extract type expressions after `:` (property/param/return annotations) and `=` in `type X = ...;`
  const typeZones = [];
  for (const m of clean.matchAll(/:\s*([^;=,)\n}]+)/g)) {
    typeZones.push(m[1]);
  }
  for (const m of clean.matchAll(/\btype\s+[A-Za-z_$][A-Za-z0-9_$]*(?:\s*<[^>]*>)?\s*=\s*([^;]+);/g)) {
    typeZones.push(m[1]);
  }

  const undeclared = new Set();
  for (const zone of typeZones) {
    // Strip inline object-type property names (`foo?:` or `readonly foo:`) before scanning type identifiers
    const withoutPropKeys = zone.replace(/\b(?:readonly\s+)?[A-Za-z_$][A-Za-z0-9_$]*\s*\??\s*:/g, ':');
    for (const idMatch of withoutPropKeys.matchAll(/\b([A-Za-z_$][A-Za-z0-9_$]*)\b/g)) {
      const ident = idMatch[1];
      if (TS_BUILTIN_TYPES.has(ident) || declaredTypes.has(ident)) continue;
      undeclared.add(ident);
    }
  }

  for (const missing of [...undeclared].sort()) {
    issues.push(`Undeclared TypeScript type reference '${missing}' in src/index.d.ts`);
  }

  return { declaredTypes, issues };
}

/**
 * Extracts string literal members of an `export type <TypeName> = 'a' | 'b' | ...;` union.
 */
export function parseDtsStringUnion(dtsSource, typeName) {
  const clean = stripComments(String(dtsSource || ''));
  const escaped = typeName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`export\\s+type\\s+${escaped}\\s*=([\\s\\S]*?);`);
  const match = clean.match(re);
  if (!match) return null;
  const literals = [];
  for (const lit of match[1].matchAll(/['"]([^'"]+)['"]/g)) {
    literals.push(lit[1]);
  }
  return literals;
}

/**
 * Compares live ESM module exports against TypeScript `.d.ts` declarations and frozen key-set unions.
 */
export function checkDtsParity({ mod, dtsSource }) {
  const issues = [];
  const runtimeEntries = Object.entries(mod).filter(([name]) => name !== 'default');
  const runtimeMap = new Map(
    runtimeEntries.map(([name, val]) => [name, typeof val === 'function' ? 'function' : 'value'])
  );
  const dtsMap = parseDtsValueExports(dtsSource);

  for (const [name, kind] of runtimeMap) {
    if (!dtsMap.has(name)) {
      issues.push(`Missing in src/index.d.ts: export ${kind === 'function' ? 'function' : 'const'} ${name}`);
    } else if (dtsMap.get(name) !== kind) {
      issues.push(`Kind mismatch for ${name}: ESM is ${kind}, src/index.d.ts declares ${dtsMap.get(name)}`);
    }
  }

  for (const [name, kind] of dtsMap) {
    if (!runtimeMap.has(name)) {
      issues.push(`Extra declaration in src/index.d.ts not exported by src/index.mjs: ${kind} ${name}`);
    }
  }

  const roastBones = mod.ROAST_CUTS
    ? [...new Set(Object.values(mod.ROAST_CUTS).flatMap((c) => (c.allowBoneless ? ['dezosat', 'cu-os'] : [c.defaultBone])))]
    : null;

  const unionChecks = [
    { typeName: 'RoastCutId', keys: mod.ROAST_CUTS ? Object.keys(mod.ROAST_CUTS) : null },
    { typeName: 'RoastBone', keys: roastBones },
    { typeName: 'SewInMethodId', keys: mod.SEW_IN_METHODS ? Object.keys(mod.SEW_IN_METHODS) : null },
    { typeName: 'WeddingBudgetCategory', keys: Array.isArray(mod.WEDDING_BUDGET_CATEGORIES) ? [...mod.WEDDING_BUDGET_CATEGORIES] : null }
  ];

  for (const { typeName, keys } of unionChecks) {
    if (!keys) continue;
    const declared = parseDtsStringUnion(dtsSource, typeName);
    if (!declared) {
      issues.push(`Missing exported string literal union type ${typeName} in src/index.d.ts`);
      continue;
    }
    const runtimeSorted = [...keys].sort();
    const declaredSorted = [...new Set(declared)].sort();
    if (
      runtimeSorted.length !== declaredSorted.length ||
      runtimeSorted.some((k, i) => k !== declaredSorted[i])
    ) {
      issues.push(
        `Union drift on ${typeName}: runtime=[${runtimeSorted.join(', ')}] vs d.ts=[${declaredSorted.join(', ')}]`
      );
    }
  }

  for (const frozenName of ['ROAST_CUTS', 'SEW_IN_METHODS', 'WEDDING_BUDGET_CATEGORIES']) {
    if (frozenName in mod && !Object.isFrozen(mod[frozenName])) {
      issues.push(`Exported constant ${frozenName} must be frozen (Object.freeze)`);
    }
  }

  const typeRefReport = checkDtsTypeReferences(dtsSource);
  issues.push(...typeRefReport.issues);

  return {
    ok: issues.length === 0,
    runtimeCount: runtimeMap.size,
    dtsCount: dtsMap.size,
    unionCount: unionChecks.filter(u => u.keys !== null).length,
    declaredTypeCount: typeRefReport.declaredTypes.size,
    issues
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const mod = await import(pathToFileURL(DEFAULT_ESM_PATH).href);
  const dtsSource = fs.readFileSync(DEFAULT_DTS_PATH, 'utf8');
  const report = checkDtsParity({ mod, dtsSource });
  if (!report.ok) {
    console.error(`[dts-parity] FAIL (${report.issues.length} issue(s)):`);
    for (const issue of report.issues) console.error(`  - ${issue}`);
    process.exit(1);
  }
  console.log(
    `[dts-parity] PASS: ${report.runtimeCount}/${report.dtsCount} ESM exports + ${report.unionCount}/${report.unionCount} literal unions + ${report.declaredTypeCount} declared TS types verified`
  );
}
