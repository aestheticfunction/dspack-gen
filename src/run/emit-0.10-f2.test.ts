/**
 * dspack-emit 0.10 through the complete pipeline (0.7.1).
 *
 * dspack-studio's Build runs this pipeline with the designer's contract and profile, and draws what it returns. Its
 * F2 profile routes a compound's own property (`alert-dialog.actionVariant`) to a structural slot, which the emitter
 * accepts from 0.10.0. A generator that resolves an older emitter refuses that profile when loading it, whatever
 * emitter its consumer installs beside it. These tests hold the pair (fixtures/f2) to the whole path: generation
 * schema, S-gates, emission, version-true A-gates and the audit report.
 *
 * On dspack-emit 0.9.0 every pipeline test below fails with ProfileParseError; that is the regression they guard.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { Profile } from "@aestheticfunction/dspack-emit";
import type { Contract } from "../core/contract.js";
import type { GenerationAdapter } from "../adapters/types.js";
import { ScriptedAdapter } from "../adapters/fake.js";
import { runPipeline, type RunOptions } from "./orchestrator.js";

const contract = JSON.parse(readFileSync("fixtures/f2/shadcn-v3.dspack.json", "utf8")) as Contract;
const profile = JSON.parse(readFileSync("fixtures/f2/shadcn-v3.profile.json", "utf8")) as Profile;

type Node = { component: string; id?: string; props?: Record<string, unknown>; children?: Node[] };
type Example = { id: string; intent: string; prompt?: string; surface: { root: Node } };
const examples = (contract.examples ?? []) as unknown as Example[];
const example = (id: string): Example => structuredClone(examples.find((e) => e.id === id)!);
const find = (n: Node, component: string): Node | undefined =>
  n.component === component ? n : (n.children ?? []).map((c) => find(c, component)).find(Boolean);
const scripted = (...surfaces: unknown[]): GenerationAdapter => new ScriptedAdapter(surfaces.map((output) => ({ output })));
const run = (e: Example, adapter: GenerationAdapter, options: Partial<RunOptions> = {}) =>
  runPipeline({ contract, intent: e.intent, prompt: e.prompt ?? e.id, adapter, emitProfile: profile, now: () => new Date(0), ...options });

type Emitted = Record<string, unknown> & { component: string };
const emitted = (surfaceMessages: unknown): Emitted[] =>
  ((surfaceMessages as { messages: Array<{ updateComponents?: { components: Emitted[] } }> }).messages ?? []).flatMap(
    (m) => m.updateComponents?.components ?? [],
  );
const versions = (surfaceMessages: unknown): string[] => [
  ...new Set((surfaceMessages as { messages: Array<{ version: string }> }).messages.map((m) => m.version)),
];

const DELETES = ["ex.delete-account-confirmation", "ex.delete-project-confirmation"];
const CASUALTIES = ["ex.workspace-members-directory", "ex.docs-article-trail", "ex.usage-help-affordances"];
/** The contract's six source words and the catalog's word for each. */
const SIX: Array<[string, string]> = [
  ["default", "primary"],
  ["destructive", "destructive"],
  ["outline", "outline"],
  ["secondary", "secondary"],
  ["ghost", "ghost"],
  ["link", "link"],
];

/**
 * The manifest of the emitter this file's imports resolve to: the nearest node_modules above it, as Node resolves a
 * bare specifier. (The emitter's exports map does not expose its package.json, so it cannot be imported.)
 */
const emitterManifest = (): { version: string } => {
  for (let dir = dirname(fileURLToPath(import.meta.url)); ; dir = dirname(dir)) {
    const candidate = join(dir, "node_modules/@aestheticfunction/dspack-emit/package.json");
    if (existsSync(candidate)) return JSON.parse(readFileSync(candidate, "utf8")) as { version: string };
    if (dirname(dir) === dir) throw new Error("@aestheticfunction/dspack-emit is not installed above this file");
  }
};

describe("the emitter this package resolves", () => {
  it("is 0.10.0 or later, inside the declared range", () => {
    const installed = emitterManifest().version;
    const declared = (JSON.parse(readFileSync("package.json", "utf8")) as { dependencies: Record<string, string> })
      .dependencies["@aestheticfunction/dspack-emit"];
    expect(declared).toBe("^0.10.0");
    const [major, minor] = installed.split(".").map(Number);
    expect([major, minor], installed).toEqual([0, 10]);
  });
});

describe("the F2 profile through the complete pipeline (dspack-emit 0.10)", () => {
  it.each(DELETES)("%s passes with its declared emphasis, gated at the version its messages declare", async (id) => {
    const e = example(id);
    const result = await run(e, scripted(e.surface));
    expect(result.report.outcome).toBe("passed");
    expect(result.exitCode).toBe(0);
    const dialog = emitted(result.surfaceMessages).find((c) => c.component === "AlertDialog")!;
    expect(dialog.confirmVariant).toBe("destructive");
    expect(dialog.triggerVariant).toBe("destructive");
    expect(versions(result.surfaceMessages)).toEqual(["v0.9"]);
    expect(result.report.emitted?.validations).toEqual([
      { a2uiVersion: "0.9.1", instancesGated: true, gates: [expect.objectContaining({ gate: "A1", pass: true }), expect.objectContaining({ gate: "A2", pass: true }), expect.objectContaining({ gate: "A3", pass: true })] },
      { a2uiVersion: "1.0", instancesGated: false, gates: [expect.objectContaining({ gate: "A1", pass: true }), expect.objectContaining({ gate: "A2", pass: true })] },
    ]);
  });

  it("carries each of the six confirm emphases, and a confirm that states none is primary", async () => {
    for (const [source, catalog] of SIX) {
      const e = example(DELETES[0]!);
      find(e.surface.root, "alert-dialog")!.props!.actionVariant = source;
      const result = await run(e, scripted(e.surface));
      expect(result.report.outcome, source).toBe("passed");
      expect(emitted(result.surfaceMessages).find((c) => c.component === "AlertDialog")!.confirmVariant, source).toBe(catalog);
    }
    const omitted = example(DELETES[0]!);
    delete find(omitted.surface.root, "alert-dialog")!.props!.actionVariant;
    const result = await run(omitted, scripted(omitted.surface));
    expect(result.report.outcome).toBe("passed");
    expect(emitted(result.surfaceMessages).find((c) => c.component === "AlertDialog")!.confirmVariant).toBe("primary");
  });

  it("carries each of the six Button variants", async () => {
    for (const [source, catalog] of SIX) {
      const e = example("ex.order-detail-summary");
      find(e.surface.root, "button")!.props!.variant = source;
      const result = await run(e, scripted(e.surface));
      expect(result.report.outcome, source).toBe("passed");
      expect(emitted(result.surfaceMessages).find((c) => c.component === "Button")!.variant, source).toBe(catalog);
    }
  });

  it("refuses an emphasis outside the contract's vocabulary, and a binding, at the surface gates; nothing is emitted", async () => {
    for (const value of ["primary", "fancy", { path: "/emphasis" }]) {
      const e = example(DELETES[0]!);
      find(e.surface.root, "alert-dialog")!.props!.actionVariant = value;
      const result = await run(e, scripted(e.surface), { maxRepairs: 0 });
      expect(result.report.outcome, JSON.stringify(value)).toBe("failed-lint-exhausted");
      expect(result.exitCode, JSON.stringify(value)).toBe(2);
      expect(result.surfaceMessages, JSON.stringify(value)).toBeUndefined();
      expect(result.report.emitted, JSON.stringify(value)).toBeUndefined();
      const s2 = result.report.attempts[0]!.gates!.find((g) => g.gate === "S2")!;
      expect(s2.status, JSON.stringify(value)).toBe("FAIL");
      expect(JSON.stringify(s2), JSON.stringify(value)).toContain("prop 'actionVariant' on 'alert-dialog'");
    }
  });

  it("refuses an emphasis stated on the action sub-component", async () => {
    const e = example(DELETES[0]!);
    find(e.surface.root, "alert-dialog-action")!.props = { variant: "destructive" };
    const result = await run(e, scripted(e.surface), { maxRepairs: 0 });
    expect(result.report.outcome).toBe("failed-lint-exhausted");
    expect(result.exitCode).toBe(2);
    expect(result.surfaceMessages).toBeUndefined();
  });

  it("repairs: a refused answer, then the good one, passes on the second attempt", async () => {
    const e = example(DELETES[0]!);
    const bad = structuredClone(e.surface);
    find(bad.root, "alert-dialog")!.props!.actionVariant = "fancy";
    const result = await run(e, scripted(bad, e.surface));
    expect(result.report.outcome).toBe("passed");
    expect(result.report.attempts).toHaveLength(2);
    expect(emitted(result.surfaceMessages).find((c) => c.component === "AlertDialog")!.confirmVariant).toBe("destructive");
  });

  it.each(CASUALTIES)("%s is still refused as a declared casualty", async (id) => {
    const e = example(id);
    const result = await run(e, scripted(e.surface), { maxRepairs: 0 });
    expect(result.report.outcome).toBe("failed-gate");
    expect(result.exitCode).toBe(3);
    expect(result.surfaceMessages).toBeUndefined();
    expect(JSON.stringify(result.report.attempts)).toContain("declared casualty");
  });

  it("every other packaged example passes", async () => {
    for (const e of examples.filter((x) => !CASUALTIES.includes(x.id))) {
      const result = await run(structuredClone(e), scripted(e.surface));
      expect(result.report.outcome, e.id).toBe("passed");
    }
  });
});

describe("Spinner at A2UI 1.0 (the F2 pair)", () => {
  const SPINNER = "ex.orders-table-loading";

  it("the default run passes: 0.9 messages are instances of the 0.9.1 catalog only", async () => {
    const e = example(SPINNER);
    const result = await run(e, scripted(e.surface));
    expect(result.report.outcome).toBe("passed");
    const spinner = emitted(result.surfaceMessages).find((c) => c.component === "Spinner")!;
    expect(spinner["aria-label"]).toBe("Loading orders");
    const byVersion = Object.fromEntries(result.report.emitted!.validations.map((v) => [v.a2uiVersion, v]));
    expect(byVersion["0.9.1"]!.instancesGated).toBe(true);
    expect(byVersion["1.0"]!.instancesGated).toBe(false);
    expect(byVersion["1.0"]!.gates.map((g) => g.gate)).toEqual(["A1", "A2"]);
  });

  it("messages emitted at 1.0 pass as instances of the 1.0 catalog, in the 1.0 form", async () => {
    const e = example(SPINNER);
    const result = await run(e, scripted(e.surface), { a2uiMessageVersion: "1.0" });
    expect(result.report.outcome).toBe("passed");
    expect(versions(result.surfaceMessages)).toEqual(["1.0"]);
    const spinner = emitted(result.surfaceMessages).find((c) => c.component === "Spinner")!;
    expect(spinner["@accessibility"]).toEqual({ label: "Loading orders" });
    expect(spinner["aria-label"]).toBeUndefined();
    const byVersion = Object.fromEntries(result.report.emitted!.validations.map((v) => [v.a2uiVersion, v]));
    expect(byVersion["1.0"]!.instancesGated).toBe(true);
    expect(byVersion["1.0"]!.gates).toEqual([expect.objectContaining({ gate: "A1", pass: true }), expect.objectContaining({ gate: "A2", pass: true }), expect.objectContaining({ gate: "A3", pass: true })]);
    expect(byVersion["0.9.1"]!.instancesGated).toBe(false);
  });

  it("a delete confirmation emitted at 1.0 carries its emphasis too", async () => {
    const e = example(DELETES[0]!);
    const result = await run(e, scripted(e.surface), { a2uiMessageVersion: "1.0" });
    expect(result.report.outcome).toBe("passed");
    expect(emitted(result.surfaceMessages).find((c) => c.component === "AlertDialog")!.confirmVariant).toBe("destructive");
  });
});
