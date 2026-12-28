# Microcosm Studio — design collaboration

Studio's purpose: a small, observable architectural community that responds to design. Think of living architectural models, not city-scale population targets.

## Try the town editor

- [Microcosm Studio (M0.13b)](https://spangler69.github.io/Microcosm/studio.html): select a preset, choose a building function, then tap the model to place it. Select a building to edit width, depth, height, orientation and position, or move, rotate, duplicate and remove. Switch between the shared perspective renderer and a precise plan; undo/redo and JSON import/export operate on a separate design document. An empty site retains paths and activity courts. Select a building, then its base or an added rectangle in Building volumes. Add side volumes, setback upper volumes or full upper floors. Set the base/default function in the inspector and the function of each added volume independently (or inherit the base). Use the optional Use map to see functional groups in perspective and plan, then save the complete mixed-use composition in Saved designs for independent reuse. In Architecture & materials, choose a style and independent façade, roof and trim shades for each volume or apply the same treatment to the entire building. Focus volume in model brings the selected volume closer. In Architectural features, customize automatic function-specific roof shape, roof finish, glazing, entrance and façade details per volume. Saved designs preserve features, style, materials, geometry and use. Open Planting & riverbank to place and customize trees, flowers, hedges, shrubs and reeds; toggle natural vegetation, use a precise point on land, or place by river. Buildings also have Place by river. Select Raised on pilings or Floating platform under Foundation to enable Place over water. Edit the foundation and pile height in Building inspector; gangways connect to reachable shore or a connected boardwalk. Build paving, terraces, boardwalks and piers in Ground & waterfront. Foundations are part of reusable designs. The Studio URL is permanent; refresh to get updates.
- [Design direction and feedback](design-direction.md) · [M0.12 visual brief](https://spangler69.github.io/Microcosm/studio-design-brief.html).
- Studio files are architectural drafts, not version-1 guest world manifests. Do not pass them directly to the Habitat. Stateful service bindings and an explicit new simulation launch remain later work.

## Try the foundation

- [Habitat](https://spangler69.github.io/Microcosm/): use **Options → World** to switch between the original and mirrored inhabited 16 × 16 layouts and two live 32 × 32 worlds: [Fine-grid campus](https://spangler69.github.io/Microcosm/#campus) for more detailed placement at the original scale, and [Expanded river campus](https://spangler69.github.io/Microcosm/#expanded) for a four-times-larger site with original-size buildings. Perspective remains the primary design/observation view.
- [World plans](https://spangler69.github.io/Microcosm/world-plans.html): inspect the 16 × 16 layouts and the 32 × 32 campus, and export their JSON world definitions. All four layouts are playable; the plan links to each live perspective view.
- Core 0.10e.2 is preserved at `stable/0.10e.2`. The shared foundation starts both **core** and **studio** branches. `main` remains the integrated browser release.

## What can be designed?

1. The physical arrangement: building footprints, terrain, walkways, bridges, activity courts and starts.
2. Architectural identity: forms, façades, materials, roof profiles, gardens and public spaces. Future style collections should not silently alter collision or service capacity.
3. Functional characteristics: capacities, services and energy demand as explicit building properties. The current manifest already supports residence bed capacity and physical service locations; greenhouse and energy policies remain the calibrated guest-controlled implementations.
4. Evaluation: measure accessibility, walking distances, occupancy, energy, resource pressure and agent preferences with the same simulation seed and population.

The first Studio editor should make design changes on a paused **copy** of a world, validate them, and restart the simulation with an explicit new configuration. Do not mutate a live guest's map or silently migrate a checkpoint from another geometry.

## Collaboration options

- Use a shared ChatGPT project named “Microcosm Studio” for design proposals, sketches, discussion and feedback (invite-only is preferable).
- To work directly on software, use a GitHub account and fork the public repository, or request access to work on a personal feature branch. The `studio` branch is the base for Studio contributions. Use pull requests rather than editing main directly.
- Codex can assist with a fork or branch. Use her own account, with its own plan limits. No paid ChatGPT subscription is required to run the browser application.
- To work locally, clone the repository, switch to `studio`, and run `python3 -m http.server 8080 --directory docs`. Open http://localhost:8080/. No build system or API key is required.
- For layout-only experimentation, export a JSON manifest from the world-plan viewer. The versioned manifest and its validator are in `docs/world.js`. Importing/editing manifests in the browser is a subsequent Studio editor feature; developers can load them through `MicroWorld.compile(manifest)` and `Microhabitat.makeHabitat(..., {world: manifest})` for cell8 layouts or the complete cell16 residential service mode; see the M0.11b release notes.

## Shared Core and Studio contract

Both branches consume the same world schema and guest instruction models. Integrate stable Core changes into Studio via a reviewed merge of `main` or an agreed Core integration commit; do not copy individual firmware functions or maintain permanent duplicate engines. Check both the original reference and a configurable world on every change. Studio contributions to shared files must also pass Core validations. Architectural-only features should be modular and may be merged back without modifying guest policy.

### Addressing milestone: M0.11b

The shared foundation now supports full cell8 and cell16 inhabitants on 16 × 16 and 32 × 32 validated grids. The larger guest carries 16-bit private world coordinates, learned site identities, cost-aware cached navigation, scenic walks and two-byte peer position frames. The same 65C02 needs, preferences, intentions and settlement service protocols continue running. The larger lattice uses 32 KiB private RAM per inhabitant. The live 32 × 32 campus preserves isometric perspective and has 678 walkable cells. See [M0.11b validation](../results/M0.11b/README.md).

### Physical extent milestone: M0.11c

- Grid resolution (16 × 16 or 32 × 32) and physical side length (16, 24 or 32 relative world units) are independent. Choose **Options → World** and **Site extent**. The expanded preset has 800 walkable cells, 165 paved edges, five bridges, and six original-size buildings. Increasing extent of an existing layout scales its geometry; the expanded preset instead places small buildings in a larger site. Population remains independently selectable.
- The [world plan](https://spangler69.github.io/Microcosm/world-plans.html#expanded) shows grid, physical extent, cell length and area ratio and can export the JSON manifest or open the exact live selection. Physical walking speed is constant as the extent changes; longer distances take longer to traverse. The expanded world has a longer initial exploration phase, which is part of the design experiment.
- Shared manifest `extent` is optional, defaults to 16, and binds checkpoint identity. No arbitrary resampling or rectangular grids yet. The old original and fine-grid checkpoints and deterministic outcomes remain identical. [M0.11c validation](../results/M0.11c/README.md).

### Next Studio handoff

The Studio editor should be a separate interaction layer sharing the world manifest, renderer and simulation. Start with paused copy, select/place/move/remove building footprints, edit path and service court geometry, validate and start a new settlement, export/import JSON, undo and redo. Keep the overhead plan as a secondary precise placement view; retain perspective as the main workspace and use it for selection and live observations. Later expose building types, materials, façade styles, floor arrangements and explicitly validated capacities. Keep computational rules shared with Core and separate architectural style from physical/service properties.
