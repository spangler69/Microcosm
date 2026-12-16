# M0.10e.1 — consolidation evidence

Assessment baseline: [3b0a7d98db63c106d267e2460844699e503765c1](https://github.com/spangler69/Microcosm/commit/3b0a7d98db63c106d267e2460844699e503765c1). The overview and diagnostic patch: [67f3587af2526a17de89e00b9ca9adb3f7386e80](https://github.com/spangler69/Microcosm/commit/67f3587af2526a17de89e00b9ca9adb3f7386e80).

The JSONL logs are direct standard output of `tests/consolidation.cjs`: configuration, cumulative daily snapshots, and a final 600-tick checkpoint replay hash (or a failure record). Runtime metrics are host-dependent and are not expected to replay; the snapshot hash is computed from computational and physical state, not wall time. The only seeded variable between the three weather cases is the Observatory's synthetic weather process. Inhabitants use the same ID-based initialization. All runs begin at 06:00 on day 1; `day: 7` means seven full elapsed days, at 06:00 on day 8.

To reproduce the baseline, in a clean detached checkout of the baseline commit, retrieve the runner from the overview commit:

```sh
git checkout --detach 3b0a7d98db63c106d267e2460844699e503765c1
git show 67f3587af2526a17de89e00b9ca9adb3f7386e80:tests/consolidation.cjs > tests/consolidation.cjs
node tests/consolidation.cjs 32 10 90 1831565813 > seed-default.jsonl
node tests/consolidation.cjs 32 10 90 1 > seed-1.jsonl
node tests/consolidation.cjs 32 10 90 20261215 > seed-20261215.jsonl
node tests/consolidation.cjs 32 10 90 clear > clear.jsonl
node tests/consolidation.cjs 8 10 90 1831565813 > small-90.jsonl
node tests/consolidation.cjs 8 10 30 1831565813 > small.jsonl
node tests/consolidation.cjs 8 10 30 1831565813 fixed > small-fixed.jsonl
node tests/consolidation.cjs 16 10 30 1831565813 > medium.jsonl
node tests/consolidation.cjs 32 10 7 1831565813 fixed > fixed.jsonl
node tests/consolidation.cjs 32 60 7 1831565813 > default-clock.jsonl
```

The runner mirrors the live update order: inhabitants, residence and food transactions, weather, energy, cultivation and landscape wear. It uses the actual embedded WASM guest CPU; no bulk advance, mock guest, or resource injection is performed. The browser's graphical rendering, trace capture and telemetry refresh are omitted. One hour is 500 physical ticks at the accelerated ten-minute day and 3,000 at the sixty-minute day, so 90 ten-minute days are 1,080,000 simulation ticks. At each hour the harness checks food, residence, energy, clock agreement, processor faults and blocked motion. Every normal transaction still uses existing validators.

- Hunger pressure: count guest inhabitants whose hunger RAM byte is at or above 224, summed at each hourly boundary, divided by inhabitants × hourly observations. This is a sampled measure, not unique people or continuous time.
- Food: opening pantry + harvest = stored + collected; denied requests are repeated request attempts, not missed meals.
- Power: unserved units / units requested; deficits and power interruptions are recorded separately for all three consumers.
- Place-time and transition experience: number of nonzero observation counters, not a proof of skill improvement or a direct measure of changed estimate values.
- Guest RAM: configured private RAM, summed across all engines; host RSS is sampled process memory (including V8, WASM, I/O, host state). Timings were measured during concurrent runs and are diagnostic, not a controlled throughput benchmark.
- Forecast MAE: percentage points, scored against subsequent realized synthetic cloud; persistence uses the same previous measured cloud.
- `patch-smoke.jsonl` was run on the overview/diagnostic patch, not the baseline. All one-day physical and guest totals were byte-for-byte equal to the baseline daily metrics, ignoring host timing and RSS; replay passed separately. The runner's baseline field identifies the assessment reference, not a dynamic checkout verifier.

Browser validation for the overview patch: [GitHub Actions run 49715255540](https://github.com/spangler69/Microcosm/actions/runs/49715255540), success; nine computational suites and mobile/offline browser test. Five-second mobile-emulated, low-quality sample, 32 inhabitants: 19.59 ticks/s, 24 FPS. This is not a measurement on a phone or an M1 Mac. The local environment lacked the actual Chromium binary, so the mobile suite was verified in GitHub Actions instead. [Pages deployment](https://github.com/spangler69/Microcosm/actions/runs/49715253998) succeeded; live overview was visually verified in a cloud browser.

The subsequent eight-inhabitant selector addition ([7e4ed4a988d4386c70bb92b94479d613554053e6](https://github.com/spangler69/Microcosm/commit/7e4ed4a988d4386c70bb92b94479d613554053e6)) passed [browser regression 49715829045](https://github.com/spangler69/Microcosm/actions/runs/49715829045), including cycling from 32 to 8 and back; [Pages deployment 49715826720](https://github.com/spangler69/Microcosm/actions/runs/49715826720) succeeded. The repeat mobile emulation sample was 19.58 ticks/s and 25 FPS.
