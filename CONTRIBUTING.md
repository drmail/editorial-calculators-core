# Contributing to `editorial-calculators-core`

Thank you for considering contributing to `editorial-calculators-core`. All
contributions are welcome — bug fixes, boundary test cases, precision
improvements, and documentation clarifications.

## Engineering Guardrails

1. **Zero runtime dependencies:** `package.json` must remain dependency-free (`dependencies` omitted).
2. **Deterministic & pure ESM:** Functions must not perform network I/O, mutate caller inputs, or depend on wall-clock randomness.
3. **100% TypeScript `.d.ts` parity:** Any change to exported functions, constants, or return shapes in `src/index.mjs` must be mirrored in `src/index.d.ts` and pass `npm run check:dts-parity`.
4. **File hygiene:** UTF-8 without BOM, zero legacy cedillas (`U+015F`/`U+0163`) in Romanian strings, and zero hardcoded local filesystem paths.

## Local Workflow

```bash
# Requires Node.js >= 18 (CI runs Node 20 and Node 22)
npm test
```

## Pull Request Checklist

- [ ] `npm test` passes locally (`check:dts-parity` + all unit and fuzz tests).
- [ ] New edge cases include focused unit tests under `test/`.
- [ ] Public API changes are reflected in both `src/index.d.ts` and `README.md`.
- [ ] Changes adhere to our [Code of Conduct](./CODE_OF_CONDUCT.md).
