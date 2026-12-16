# M0.11b validation evidence

From the repository root:

```sh
node tests/campus.cjs
node tests/world.cjs
node tests/consolidation.cjs 32 10 30 1831565813 learn normal campus
node tests/consolidation.cjs 16 10 7 1831565813 learn normal campus
node tests/consolidation.cjs 32 10 7 1831565813 learn normal campus
node tests/consolidation.cjs 32 10 7 1831565813 learn normal original
```

Each JSONL retains the config, compact daily observations, full final observation and exact 600-tick replay record. The runner produces full daily observations on reproduction, excluding only variable wall-performance equivalence checks. It checks all service ledgers, faults and blocked walks at each hour, and wide guest cycle-budget exhaustion on every step.

- [32-inhabitant 30-day campus](campus-32-30d.jsonl)
- [32-inhabitant 7-day campus](campus-32-7d.jsonl)
- [16-inhabitant 7-day campus](campus-16-7d.jsonl)
- [Original 7-day comparison](original-32-7d.jsonl)
- [Exact original equivalence](original-equivalence.txt)
- [Node regressions](regression.txt)

Initial cold-start exploration caused most urgent need observations. These are measurements for the included manifest and deterministic seed, not a general sustainability claim for edited worlds. The 30-day run had 0.88% urgent hunger observations overall, with the cumulative number unchanged after day 5.
