## 0.7.1 — 2026-12-12

Dependency release: `@aestheticfunction/dspack-emit` `^0.10.0`. No generator code changes: the generation schema, the
compiled context and prompts, the surface gates (S1–S3), the repair loop, the adapters, the theme compiler and every
public export are as in 0.7.0.

- **Why.** A consumer that passes its own profile to `runPipeline` is emitted and gated by the emitter this package
  resolves, not the one the consumer installs beside it. dspack-emit 0.10.0 accepts profile routes that earlier
  emitters refuse when loading the profile (a compound's own property routed to a structural slot, with a value map
  and a default; a trigger's child Button's variant). With `^0.9.0` this package could not run such a profile at all.
- **What changes for existing contracts.** Nothing: for the Astryx contract and the shadcn/ui v3 production contract as
  published before that change, every pipeline output (model requests, gates, repair text, emitted messages, audit
  reports) is byte-identical between dspack-emit 0.9.0 and 0.10.0.
- **Regression coverage** (`src/run/emit-0.10-f2.test.ts`, `fixtures/f2`): the revised profile through the complete
  pipeline, including declared confirm emphasis, the six Button variants, refusal of out-of-vocabulary and bound
  values at the surface gates, the declared casualties, and a Spinner surface gated at A2UI 0.9.1 and at 1.0. The pack
  test now also checks that the installed tarball resolves dspack-emit 0.10.

## 0.7.0 — 2026-11-29

A2UI 1.0 support in the pipeline, on `@aestheticfunction/dspack-emit` 0.9.0. 0.9.1 stays the default and its outputs and
goldens are unchanged. This release covers emission and validation; rendering and AG-UI interoperability are not part
of this package.

- **Version-true emitter gates** (`run/emitter-gates.ts`): every requested A2UI catalog is gated (A1, A2); the emitted
  messages are gated as instances (A3) only against the catalog of the protocol version they declare. A missing,
  unknown or mixed version is refused. Each validation entry states `instancesGated` (additive in report v1 and its
  schema); a gate that did not run is never reported as passed.
- **Opt-in 1.0 messages**: `runPipeline({ a2uiMessageVersion: "1.0" })` emits the surface in A2UI 1.0 through
  dspack-emit's dialect. The default is 0.9.1.
- **Dependency**: `@aestheticfunction/dspack-emit` `^0.9.0` (conformant 1.0 catalogs and messages).
- The shared theme compiler (`./theme`) and every public export are unchanged.

## 0.6.0 — unreleased

- **The deterministic theme compiler graduates here** (`@aestheticfunction/dspack-gen/theme`, docs/theme.md):
  - **What it does.** A closed-enum theme-direction proposal compiles to governed token values for dark and light, held to the ratified WCAG constraint set (C1 to C18b) with bounded, named repair, or to nothing.
  - **Where it came from.** Moved verbatim from its incubation in Aesthetic Function's website, released under Apache-2.0 by its owner.
  - **How it is held.** A 48-proposal parity grid, covering every enum member, holds it to the incubation copy's outputs.
  - **New subpaths.** `./theme`, plus the module and schema files for consumers that need them. The pack test covers them.
  - **Not included.** The website's natural-language front end.
- **The workspace layer** (`compileWorkspace`, `WORKSPACE_VERSION`), for tools people work in all day:
  - status colours and the link, solved and checked at 4.5:1 on every surface;
  - closed choices for density, text scale, label case, display face and a canvas surround.

  It is layered on the compiler and never changes its output.

## 0.5.0 — 2026-08-11

Generation-quality release (P3a): the pipeline teaches the model what the emitter will demand, from knowledge the contract already carries.

- **Composition notes reach the system prompt.** Each component vocabulary line now carries the contract's own `composition.notes` (capped at two sentences / 360 chars). Measured on the Gateway corpus: every field-donation failure and tab/radio key mismatch contradicted prose the contract already states verbatim — generation just never saw it.
- **Join-participating sub-components require `id` in the generation schema** (`run/join-id-view.ts`, profile-derived, generation-only — S-gates and the contract untouched). Keyless and prefix-mismatched join items were the dominant residual join failure.
- Dev/CI stack aligned to dspack-emit 0.7 (lockfile): the p05 eval cell and the pipeline emitter-gate test recalibrated to 0.7 semantics (missing-required-prop surfaces now REFUSE at emission and ride the repair loop; the eval golden regenerated accordingly — refusals terminate as failed-gate, never script-exhaustion errors).

# Changelog

## 0.4.0

- **Representability repair loop** (Phase-2): an a2ui `EmitSurfaceError` — the
  emitter refusing a contract-legal-but-unrepresentable surface (declared
  casualties, transparent-dissolution donation boundaries, Collect join key
  violations) — now rides the bounded repair loop instead of finalizing
  `failed-gate` on first refusal. The refusal text becomes the repair turn,
  with one class-targeted hint; exhausted budget keeps the original terminal
  semantics (`failed-gate`, exit 3, `emitted.refusal`). New additive report
  field `attempts[].representability = { pass: false, refusal }`.
- **Casualty-free generation view**: with `RunOptions.emitProfile` set,
  generation compiles from the contract minus the profile's declared
  `casualtyComponents` (system-prompt vocabulary, generation schema, few-shot
  examples). S-gates and the report's contract digest keep the ratified
  original contract.
- **Ollama `think: false`**: structured-output generation cannot budget
  reasoning tokens — thinking models burned the whole `num_predict` on
  reasoning and returned "empty model output"; harmless on non-thinking
  models.

## 0.3.2

- `./browser` export: a supported browser-safe boundary — `runPipeline`,
  `RunOptions`, `RunResult`, `PipelineEvent`, `ScriptedAdapter`. Hosts bring
  their own adapter for the model turn and alias `node:crypto` to a
  synchronous SHA-256 shim.

## 0.3.1

- dspack-emit peer range admits `^0.6.0`.

## 0.3.0

- **S2 sub-component containment** (spec v0.4 §5.1): a sub-declared id may
  appear only within its declaring compound. Containment errors ride the
  repair message, so they are repairable in-loop.

## 0.2.2

- **S3 evaluates `requiredCategories`** (spec v0.4 §4.3 amendment).

## 0.2.1

- dspack-emit peer range admits `^0.5.0`.

## 0.2.0

- **`RunOptions.conversation`** — prior turns seeded between the contract's
  few-shot examples and the new user prompt: the conversational-refinement
  contract for the Studio composer's chat-driven builder. Pass the
  immediately prior generated surface as an assistant message (plus its
  originating user prompt) and ask for the change in `prompt`. The system
  prompt stays immutable (ADR-7); generation still produces a COMPLETE
  surface judged by the full S1–S3 + emit gate ladder; bounded repair
  appends after the seed exactly as it appends after a first attempt.
  Deliberately not a chat-history abstraction: callers own what carries
  over between runs.
- The audit report records the seed verbatim (`report.conversation`,
  additive in v1; absent when unused — existing reports byte-identical);
  `schemas/audit-report.v1.schema.json` gains the optional property.
- Fail-first tests pin: the prior surface is actually supplied to the
  adapter in position; refinement is non-vacuous (a conditioning adapter
  produces a different governed result only when the seed is present);
  system-prompt immutability; repair-after-seed convergence; report
  recording and absence.

## 0.1.3 — export seams for stream consumers and adapter hosts

Exports only; no pipeline, lint, or schema behavior changes. Contracts
without changes produce byte-identical artifacts.

- `PipelineEvent` is re-exported from the package root, so stream
  consumers (dspack-studio's agui-bridge) can drop their hand-maintained
  structural mirror of the union.
- New `./adapter-types` subpath exposing the adapter contract
  (`GenerationAdapter`, `GenerateRequest`, `GenerateResult`,
  `AdapterOutputError`, `parseJsonOutput`) from a module that imports
  nothing — hosts implementing their own adapter (a Workers runtime, a
  browser shell) get the types without pulling Node transport code. A
  boundary test locks the imports-nothing property.
- The `@aestheticfunction/dspack-emit` range widens to
  `^0.3.1 || ^0.4.0` so consumers depending on emit 0.4.x (profiles as
  data) resolve a single emit version across their tree. dspack-emit
  0.4.0 is additive; every API this package uses is unchanged.

## 0.1.2 — contract-declared required props reach the grammar

- A contract prop descriptor may now declare `required: true`; the
  generation schema lists it in the props object's `required` and makes
  `props` itself required on that component's node branch (an inner
  requirement never binds if the grammar can drop `props` wholesale).
  Grammar-constrained decoders skip optional heavy branches: across ~20
  live record-collection generations (gpt-oss:latest, qwen3-coder:30b),
  a table's nested `data` rows were never emitted while optional scalar
  props were, and repair rounds could not help — the grammar never
  demanded the prop. Verified directly against Ollama structured
  outputs: with `data` required, the same model fills rows first try.
  Contracts without required flags produce byte-identical schemas.

## 0.1.1 — generation-schema grammar alignment

Two fixes to the generation schema for grammar-constrained decoders
(Ollama structured outputs / llama.cpp grammars), which enforce the
schema's declared shapes and property order verbatim:

- Array-typed contract props now reach the schema as `{ type: "array" }`
  (previously the string fallback), with an optional contract-declared
  `items` schema passed through verbatim. The string fallback made the
  grammar forbid the arrays models plan (e.g. table `columns`), measured
  as malformed scalar props, abandoned subtrees, and emit-gate failures.
- Node properties are declared `component, id, props, text, children`
  (previously `text` before `props`). Models and the worked examples
  serialize `props` first; under order-enforcing grammars the old
  declaration made node text unreachable once `props` was emitted —
  measured as text-less nodes in every live generation.

Golden regenerated; no API changes.

## 0.1.0 — first public release

The generation and governance pipeline for dspack contracts, previously
consumed only in-repo and via the bundled core in ds-mcp, published as a
package.

- Root entry (`@aestheticfunction/dspack-gen`): model adapters
  (Ollama/Anthropic/scripted), `runPipeline` (generate → S1/S2/S3 lint →
  bounded repair → protocol emission → audit report), repair-message
  rendering, audit report rendering, and the eval-matrix runner.
- `/core` subpath: the zero-network, emitter-free compiler + linter
  (`compileContext`, `lintSurface`, generation-schema builder) that ds-mcp
  consumes; the boundary is test-enforced (`src/core/core-boundary.test.ts`).
- `dspack-gen` CLI bin: `context`, `lint`, `run`, `serve` (localhost NDJSON
  streaming of the pipeline). Exit codes: 0 clean, 1 usage/internal,
  2 governance failure, 3 emitter gate, 4 unknown rule type.
- Requires Node >= 20. ESM only.
