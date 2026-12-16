# M0.11a validation

Run from the repository root.

```sh
node tests/world.cjs
node tests/consolidation.cjs 32 10 7 1831565813 learn normal original
node tests/consolidation.cjs 32 10 7 1831565813 learn normal mirrored
```

[Original daily observations](original.jsonl), [mirrored daily observations](mirrored.jsonl), [regressions](regression.txt), [wide navigation test](../../tests/world.cjs).

Both integrated runs used the same default synthetic weather seed, fixed calibrated service model, 32 inhabitants, the same guest ROM, and 84,000 logical ticks. Exact replay after the horizon: 600 ticks. Original daily observations match the first seven days of M0.10e.2's default-seed 90-day log, excluding wall-performance observations. Checkpoint schema adds the world binding; new replay hashes are expected to differ from the predecessor.

The 32 × 32 geometry is independently validated with a guest-only spatial navigation workload, not a completed inhabited settlement. The local tests verify both emulator backends, zero blocked moves, and exact checkpoint replay. No host route calculation participates in the navigation witness.
