# Changelog

All notable changes to `editorial-calculators-core` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.2] - 2026-12-16

### Fixed
- Exported `export type RoastBone = 'dezosat' | 'cu-os'` in `src/index.d.ts` (referenced by `RoastCutSpec.defaultBone`, `OvenRoastInput.bone`, and `OvenRoastResult.bone`).
- Upgraded `scripts/check-dts-parity.mjs` with strict TypeScript type-reference resolution and `RoastBone` literal-union verification so undeclared types fail CI deterministically.

## [1.1.1] - 2026-12-16

### Added
- `CHANGELOG.md` included in the published npm tarball.
- GitHub Community Health standards (issue templates, PR template, `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `SECURITY.md`, Dependabot).
- Keyless npm OIDC Trusted Publishing with cryptographic provenance attestations (`.github/workflows/publish.yml`).

### Fixed
- Normalized non-executable file permissions on `LICENSE`, `README.md`, and `package.json`.
- Updated `README.md` test command note to reflect both `.d.ts` parity verification and `node --test`.

## [1.1.0] - 2026-12-15

### Added
- Strict calculation engines (`calculateOvenRoastTime`, `calculateCakePanConversion`, `calculateJuiceCostRoi`, `calculateSewInAnnualCost`, `calculateWeddingBudget`) with `TypeError`/`RangeError` validation and `.d.ts` parity checks.

## [1.0.0] - 2026-12-15

### Added
- Initial public MIT release with `calculateSarmale`, `calculateWeddingBar`, `calculateJuiceYield`, `calculateWeaveBundles`, and `buildAttributionSnippet`.
