# M0.12a local verification

All 12 Node regression suites passed in the development environment: landscape, environment, buildings, food, food-dashboard, residence, energy, science, settlement-dashboard, world, campus and studio. The original CPU/service and exact replay evidence remains intact, including the integrated extended campus guest-resident run.

The Studio-specific test covers all 12 preset/extent combinations, empty-site terrain, round-trip validation, building operations and stable IDs, undo/redo and invalid edit refusal, preservation of the original preset signatures, the actual shared renderer via finite Canvas coordinates, tall massing, and inverse projection/camera state across its four rotations.

Browser-mobile.py adds real mobile Studio interaction tests (placement via an actual plan tap, field edits, copy/undo/redo/remove, camera, file export/import, local reload, and offline shell). Local browser binaries were not available in this development container; browser CI is the full automated mobile verification path. Source syntax was checked locally.
