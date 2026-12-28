# Microcosm

A living architectural world and general-purpose distributed computing laboratory, powered by independent emulated WDC 65C02 computers.

## Current baseline: M0.13b — Ground & waterfront

[**Open Microcosm Studio**](https://spangler69.github.io/Microcosm/studio.html) · [Design brief](https://spangler69.github.io/Microcosm/studio-design-brief.html)

M0.13b extends the separate paused architectural draft over the M0.11c Habitat. Compose buildings from a base rectangle and attached or stacked volumes; edit each volume, rotate, move or duplicate the entire composition, and save building designs for reuse. Assign each volume its own function, stack full-width floors, and optionally color the model by function. Choose six architectural styles and style-specific façade, roof and trim materials and shades for the whole building or any individual volume. Function-specific glazing, roof forms, entries and façade features make each volume recognizable by use; independently override any feature. Older drafts retain geometry, use, style and materials, and adopt automatic functional details. Design ten plant forms in an editable planting layer: size, spread, shade, density, hedge orientation and precise position; keep or hide the procedural vegetation. Place buildings or plants beside the river using validated bank locations. Choose land, adjustable raised-piling, or floating foundations independently of form, style and use. Over-water foundations require explicit clear shore access, rendered as gangways. Add rectangular paving, terraces, boardwalks and piers with editable materials and dimensions. Perspective/plan views, undo/redo and versioned JSON import/export remain available. The six legacy architectural structures remain unchanged in the running Habitat. New building functions are design labels until later simulation integration.

See [release notes](release-notes/M0.13b.md) and [Studio design direction](studio/design-direction.md).

- Habitat: autonomous inhabitants, learned preferences, spatial navigation, recreational walking and resumable intentions.
- Observatory: general-purpose processor, memory, instruction and communication telemetry.
- Execution: native-derived WebAssembly with private guest RAM and deterministic checkpoints.
- Presentation: lightweight Canvas 2D, clear water, atmospheric effects and original ambient sound.

The browser release is in `docs/`. For local use, serve that directory with `python3 -m http.server 8080 --directory docs`.

GitHub Pages: configure **Settings → Pages → Deploy from a branch → main → /docs** if the repository plan supports Pages. The expected URL is https://spangler69.github.io/Microcosm/ (not active until deployed). Pages can expose the published app publicly even when this repository is private.

Landscape memory: completed off-path steps produce subtle wear; unused traces regrow in simulation time. A local four-bit trail sensor allows guest-owned route costs and excursion scores to respond to wear. See `release-notes/M0.9.5b.md`.

Trail-aware and trail-blind modes use the same new firmware. See `release-notes/M0.9.5c.md` for the memory interface, controls and regression evidence.

The greenhouse now has an independent 65C02 controller, bounded food inventory and guest-owned cultivation cycles. Inspect its live state below Habitat. Inhabitant collection and consumption remain separate until M0.10b. See `release-notes/M0.10a.md`.

Food economy: inhabitants request reservations, physically collect portions from the independent greenhouse controller, and acknowledge receipt before hunger relief. Inventory, lease expiration and conservation are observable. See `release-notes/M0.10b.md`. Residential service is next.

Residential service adds persistent home associations, finite reusable beds and two guest-owned occupancy controllers. See `release-notes/M0.10c.md`.

## Development

The first repository import publishes the existing verified browser release; full native and JavaScript sources, regression tests and historical verification records are the next import. No open-source license has been selected for Microcosm itself. The bundled vrEmu6502 dependency is MIT licensed; retain its copyright and license notice.

The mobile browser release adds touch gestures, responsive controls, graphics quality and PWA installation. Open https://spangler69.github.io/Microcosm/ in Chrome. Offline access requires a successful online load; persistent settlement saves are not yet supported. See `release-notes/M0.9.5a-mobile.1.md`. No server-side simulation is required.

Energy: independently executing hourly solar/battery controller, finite allocations to greenhouse and residences; see `release-notes/M0.10d.md`.

M0.10e: see [Scientific intelligence](release-notes/M0.10e.md) for the weather, independent guest forecasting and solar coupling experiment.

M0.10e.1 adds a read-only integrated settlement overview and corrects greenhouse cultivation sensor reporting across service exchanges. The consolidation runner (`node tests/consolidation.cjs`) performs observational long-horizon tests; no resource or guest policy is changed.

See the [M0.10e.1 consolidation assessment](release-notes/M0.10e.1.md) and [reproducible 7/30/90-day evidence](results/M0.10e.1/README.md). Architecture passes; 32-inhabitant settlement sustainability requires time-model and capacity calibration.

M0.10e.2 fixes the logical day at 12,000 ticks. The 10/30/60/120-minute selector changes playback rate, not metabolism, service cadence or lease duration. The 10-minute default preserves the former 20 Hz presentation speed; walking pace remains a separate logical movement control. Guest ROM now produces larger finite greenhouse batches and applies bounded private food retry backoff; the energy guest retains finite battery accounting and fixed allocation priority with calibrated solar input. See [M0.10e.2 cleanup assessment](release-notes/M0.10e.2.md) and [validation evidence](results/M0.10e.2/README.md).

M0.11a separates world definitions from the legacy guest ABI, supports two genuine inhabited 16 × 16 layouts, and validates 32 × 32 geometry and a separate guest-owned navigation workload. [World plan viewer](https://spangler69.github.io/Microcosm/world-plans.html) exports definitions for design review. Full 32 × 32 inhabitant integration was completed in M0.11b. See [release notes](release-notes/M0.11a.md), [evidence](results/M0.11a/README.md), and [Studio collaboration guide](studio/README.md).

M0.11b makes the 32 × 32 campus a live inhabited settlement with independent 16-bit spatial guest firmware and the same perspective view. [Open the campus](https://spangler69.github.io/Microcosm/#campus). The original 16 × 16 ROM, observations and checkpoint digest remain identical. See [release notes](release-notes/M0.11b.md) and [validation evidence](results/M0.11b/README.md).

M0.11c decouples 16/32-grid addressing from physical extent (16/24/32 world units). The [expanded river campus](https://spangler69.github.io/Microcosm/#expanded) has four times the original area and retains original building footprints; the M0.11b fine-grid layout remains available. Perspective fits the chosen world while physical walking pace remains constant. See [release notes](release-notes/M0.11c.md) and [validation](results/M0.11c/README.md).
