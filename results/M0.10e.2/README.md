# M0.10e.2 reproducibility

These are headless executions of the exact private 65C02 guest firmware with the WebAssembly backend and the physical services used by the Habitat browser. The prior unchanged baseline is in [M0.10e.1](../M0.10e.1/README.md). This is simulation evidence, not a physical-device performance benchmark.

`node tests/consolidation.cjs population dayMinutes elapsedDays seed learn|fixed normal|reduced|off`

The dayMinutes argument now selects presentation pacing. The runner advances 12,000 logical ticks per world day at all settings. Each elapsed day ends at 06:00 of the next civil day. An hour contains 500 ticks. Food, energy, residence and guest execution invariants are checked at hourly samples. Each run ends with an independent 600-tick exact checkpoint replay; the observational counters are not included in replay.

Default calibration: four beds × 16 portions per mature bed, 192 portions maximum inventory, 16 opening portions; 20/60 units per low/bright hourly solar interval before cloud attenuation, 128-unit battery, 32 opening charge. Solar mode is normal unless explicitly reduced/off; clear omits the weather guest.

The JSONL records contain one configuration, every daily milestone, and the replay disposition. Compressed logs can be read with `gzip -dc filename.jsonl.gz`. Config lines produced before the optional solar-mode argument was added omit its field; those runs used normal solar. The release note specifies the exact alternate calibration used for the candidate sweep. No postprocessing changes the logged guest state.

Fairness fields (external observation only): each guest's completed meals, attempts, hourly urgency/saturation, longest consecutive urgent-hour run, accumulated/max request-to-meal-completion ticks, and current open request-to-completion interval (null when no pending observed meal cycle). A wait includes travel/rest/meal service after the first request; it is not just queue time. Hourly urgency is sampled, not continuous. The aggregate count is reconciled to actual meal completions. Open intervals are right-censored; do not infer a completed average for them.

Use the following cases to repeat the evidence:

| Case | Command (after `node tests/consolidation.cjs`) | Raw evidence |
|---|---|---|
| 16-10-30-1831565813 | `16 10 30 1831565813 learn normal` | [16-10-30-1831565813.jsonl.gz](16-10-30-1831565813.jsonl.gz) |
| 32-10-7-off | `32 10 7 1831565813 learn off` | [32-10-7-off.jsonl.gz](32-10-7-off.jsonl.gz) |
| 32-10-7-reduced | `32 10 7 1831565813 learn reduced` | [32-10-7-reduced.jsonl.gz](32-10-7-reduced.jsonl.gz) |
| 32-10-90-1 | `32 10 90 1 learn normal` | [32-10-90-1.jsonl.gz](32-10-90-1.jsonl.gz) |
| 32-10-90-1831565813 | `32 10 90 1831565813 learn normal` | [32-10-90-1831565813.jsonl.gz](32-10-90-1831565813.jsonl.gz) |
| 32-10-90-20261215 | `32 10 90 20261215 learn normal` | [32-10-90-20261215.jsonl.gz](32-10-90-20261215.jsonl.gz) |
| 32-10-90-clear | `32 10 90 clear learn normal` | [32-10-90-clear.jsonl.gz](32-10-90-clear.jsonl.gz) |
| 32-60-7-1831565813 | `32 60 7 1831565813 learn normal` | [32-60-7-1831565813.jsonl.gz](32-60-7-1831565813.jsonl.gz) |
| 8-10-30-1831565813 | `8 10 30 1831565813 learn normal` | [8-10-30-1831565813.jsonl.gz](8-10-30-1831565813.jsonl.gz) |

The five seven-day calibration sweep records are in [sweep/](sweep/), and the [summary](summary.json) includes uncompressed SHA-256 checksums and per-guest final values. The sweep variants were made by changing only the stated calibration constants in the greenhouse and energy sources before constructing guest ROM. [Local regression log](regression.txt).
