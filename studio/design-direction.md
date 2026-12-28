# Microcosm Studio — design direction after M0.11c

## Design collaborator's feedback (December 2026)

The six-question visual brief produced the following design preferences, captured here without personal identifiers:

1. Make a small town or city by customizing the number, types and heights of buildings.
2. Include houses, apartments, stores, restaurants/cafés, and public-service buildings (hospitals, schools, police and fire departments, etc.).
3. Support all six proposed architectural styles. Begin with a base rectangle, then add other rectangular volumes/add-ons in each style. Materials should follow the style; offer different shades of each material.
4. Provide substantial control over buildings.
5. Allow inhabitants to respond to architectural decisions.
6. Enable adding self-designed buildings, trees and flowers, and activities for people.

## Roadmap

| Milestone | Deliverable |
|---|---|
| 0.12a | Town editor: building functions, place/move/rotate/duplicate/remove, dimensions and height, separate validated draft, save/import/export, perspective and plan. |
| 0.12b | Modular rectangular building construction; attach and stack editable volumes, save reusable designs. Implemented in schema v2; v1 drafts migrate automatically. |
| 0.12b.1 | Mixed use: independent volume functions, inherited base/default function, same-footprint upper floors, optional program map and reusable functional compositions. Requested by design collaborator after playing with 0.12b. |
| 0.12c | Scandinavian, Modernist, Japanese minimalist, Historic European, Brutalist, and Organic/ecological style systems with material and shade palettes; keep style distinct from geometry and function. Implemented in draft schema v4 with migration from v1–v3. |
| 0.12d | Function-responsive architectural features. Glazed greenhouses, roof forms, storefronts, balconies, entries, service-building signs; editable per volume. |
| 0.13a | Planting & riverbank: tree, shrub, flower, hedge, grass and reed design, custom plant placement and waterfront auto-placement. |
| 0.13b | Ground and waterfront design: land, adjustable pilings and floating foundations, explicit automatically derived shore access, rectangular paving, terraces, boardwalks and piers; separate water from walkable draft surfaces. River geometry editing remains future work. |
| 0.13c | Public spaces: seating, fountains, sculptures, lighting, playgrounds and activity space. |
| 0.14 | Living town: expand actual inhabitants' activities and connect custom building functions to validated simulation services. |

Architecture, physical collision, visual style and service behavior remain independent. Preserve the small, controllable world scale. Do not pretend that a new architectural label constitutes a working school or hospital controller. Start from a separate paused draft; a native Habitat launch from a custom design must validate guest site and service bindings and construct new execution state. Existing guest firmware, checkpoints and presets remain authoritative for the original live worlds.

## Initial implementation decisions

- Grid-snapped footprint positions and sizes; physical heights in quarter-unit increments. Quarter-turn rotation swaps width and depth around the footprint's anchor.
- The editor starts with a preset copy, and Clear all gives an empty building site with the existing paths/river/courts retained. All draft changes are undoable within the session.
- Protected terrain constraints deliberately preserve the existing path network and starting places. Editing these belongs to 0.13; converting draft architecture to live service locations belongs to later integration.
- The original live Habitat renderer and neutral Studio massing are shared; no alternate guest execution engine is introduced.

- M0.12b: each building is a base plus up to seven editable rectangles, with local cell offsets and quarter-unit elevation. Side/roof contact, no volume intersection, exact projected site protection and simple roof support are required. Save reusable geometry separately from placement and copy it independently. This is conceptual massing rather than structural analysis; material and style data are reserved for M0.12c.

- M0.12b.1: form and building program are separate. Each added volume stores an optional use override; inherited volumes follow the base function, and newly attached volumes copy the selected volume’s override (if any). Save and duplicate program together with form. The optional use map is analytical, not a material palette. Separate services, occupancy and vertical circulation remain future simulation work.

- M0.12c: six style collections render distinct window patterns, façade articulations and roof treatments in the modular massing envelope. The base stores architecture; attached volumes inherit or override it independently of use. Each style constrains façade, roof and trim material choices, with three named shades per material. Existing drafts migrate to original massing without restyling; saved templates retain all treatments. Flat modular roof envelopes remain; geometric roof forms, interiors and engineering are future work.

- M0.12d: the design collaborator observed that a greenhouse looked like a generic building. Each volume now resolves automatic architectural feature defaults from its effective function and style, with explicit per-feature overrides. The v5 migration retains massing, program, style, palette and templates; earlier browser drafts remain backed up. Gable/shed shapes sit within the validated height; roofs supporting another volume are flat/solid until exposed. Visual features do not claim structural feasibility or additional occupiable space. Stable Studio URL and versioned assets support refresh-based upgrades.

- M0.13a: separate planting layer in schema v6. Custom land anchors use quarter-cell increments with independently adjustable height, spread, shade, density and hedge direction. Natural vegetation can be kept or hidden. Validated automatic shoreline placement for buildings and plants enables waterfront compositions without changing terrain or guest connectivity. Plant roots remain on land; visual canopies can extend over water. Over-water buildings require explicit raised deck or pier foundations, shore access, and distinct validation; do not relax the land-only building rule as a shortcut.

- M0.13b: schema v7 adds whole-building foundation (ground, pilings at adjustable elevation, floating) and a separate rectangular surface layer. The full projected envelope is validated against the terrain and protected cells. Floating footprints must fit entirely within river grid cells. Raised and floating buildings require a clear, short straight gangway to reachable land or connected boardwalk; this is recomputed after edits, not independently editable. Paving is land-only; boardwalks must connect to reachable land. Surfaces and gangways cannot replace buildings, plant roots or protected courts/starts. The river stays a separate, unchanged water body and guest services/firmware are not modified. Water-body editing and detailed shore/surface geometry remain future work.
