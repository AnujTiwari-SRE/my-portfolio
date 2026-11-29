# os-core (Rust)

Rust mirror of the Ciago OS core logic. The shipped site **does not depend
on this** — `js/app.js` implements the same scheduler and shell logic, so
the portfolio works with no build step and no WASM.

## What is here

- `src/scheduler.rs` — fill-local-first, split splittable job, burst overflow
  to cloud, Spot if flexible / On-Demand if urgent, cost calculation.
  Verified example is returned verbatim: 16 local cores, 44 job cores →
  $4.40 hybrid vs $7.20 all-cloud, 38.9% saving.
- `src/shell.rs` — command parser + known-command list, mirroring the JS terminal.

## Optional WASM build (not required, not verified in this environment)

Cargo was **not available** in the build environment used for this portfolio,
so no WASM artifact was built and none is shipped. If you have Rust installed:

```bash
cargo test
cargo install wasm-pack
wasm-pack build --target web
```

Then wire the generated `pkg/` into `js/app.js` — keep the JS fallback, do not
make loading depend on WASM.
