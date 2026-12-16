# Microcosm Studio — design collaboration

Studio's purpose: a small, observable architectural community that responds to design. Think of living architectural models, not city-scale population targets.

## Try the foundation

- [Habitat](https://spangler69.github.io/Microcosm/): use **Options → World** to switch between the original and mirrored inhabited 16 × 16 layouts.
- [World plans](https://spangler69.github.io/Microcosm/world-plans.html): inspect the 16 × 16 layouts and the 32 × 32 campus, and export their JSON world definitions. The campus is a design preview with a separately tested navigation workload, not yet an inhabited world.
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
- For layout-only experimentation, export a JSON manifest from the world-plan viewer. The versioned manifest and its validator are in `docs/world.js`. Importing/editing manifests in the browser is a subsequent Studio editor feature; developers can load them through `MicroWorld.compile(manifest)` and `Microhabitat.makeHabitat(..., {world: manifest})` for cell8 layouts.

## Shared Core and Studio contract

Both branches consume the same world schema and guest instruction models. Integrate stable Core changes into Studio via a reviewed merge of `main` or an agreed Core integration commit; do not copy individual firmware functions or maintain permanent duplicate engines. Check both the original reference and a configurable world on every change. Studio contributions to shared files must also pass Core validations. Architectural-only features should be modular and may be merged back without modifying guest policy.

### Addressing milestone

The current complete inhabitant uses a one-byte cell ABI (16 × 16). The 32 × 32 design uses independent cell indices up to 1023. The separate `docs/wide-nav.js` research guest runs real 65C02 code with a 16-bit cell, private map, and frontier/BFS search on local sensor inputs. It receives an explicit navigation goal; it is not a replacement for the full inhabitant (which includes learned sites, weighted paths, scenic preference, peer messages, intention suspension/resumption, food and rest). Do not expose the campus as a playable settlement yet. The next shared foundation pass must integrate and test these wider-address semantics.
