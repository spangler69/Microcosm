# M0.11c validation

Reproduce default configurations from the repository root:

```sh
node tests/world.cjs
node tests/campus.cjs
node tests/consolidation.cjs 32 10 30 1831565813 learn normal expanded
node tests/consolidation.cjs 16 10 7 1831565813 learn normal expanded
node tests/consolidation.cjs 32 10 7 1831565813 learn normal expanded
node tests/consolidation.cjs 32 10 7 1831565813 learn normal original
node tests/consolidation.cjs 32 10 7 1831565813 learn normal campus
```

Each JSONL retains the configuration, compact daily observations, full final observation and exact replay record. The runner prints full daily observations when reproduced. M0.11c keeps the guest CPU/ROM policies unmodified, including physical service capacities and clock/need pulses. Physical scale affects travel duration but not topology.

- [32-resident expanded 30-day observation](expanded-32-30d.jsonl)
- [16-resident expanded 7-day observation](expanded-16-7d.jsonl)
- [32-resident expanded 7-day observation](expanded-32-7d.jsonl)
- [Original comparison](original-32-7d.jsonl)
- [Fine-grid comparison](fine-32-7d.jsonl)
- [Baseline equality checks](baseline-equivalence.txt)
- [Node regressions](regression.txt)

Initial exploration causes significant need pressure on the expanded site; steady state thereafter is much less urgent. Do not interpret these runs as proof of arbitrary edited-world sustainability. The browser regression also exercises actual mobile/desktop perspective rendering, physical extent adjustment, restart, plan export and custom configuration link.
