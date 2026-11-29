/**
 * PR-6 acceptance gates: the orchestrator with a scripted fake adapter —
 * fully deterministic, offline.
 *
 * - Repair path: attempt 1 = golden violating fixture F1 → violation detected
 *   → repair message equals the checked-in golden (ADR-7 template) → attempt 2
 *   = the contract's worked example → S1–S3 PASS (incl. the
 *   required-composition rule verified, not assumed) → emitted surface passes
 *   A1–A3 for both A2UI versions → outcome "passed", exit 0.
 * - The audit report validates against schemas/audit-report.v1.schema.json
 *   and records the full trail with all gates independently reported.
 * - Exhaustion: always-violating script → "failed-lint-exhausted", exit 2,
 *   maxRepairs+1 attempts.
 * - Emitter-gate failure: lint-clean surface whose emission violates the
 *   catalog (TextField without label) → "failed-gate", exit 3, A3 FAIL.
 * - Adapter failure: typed error → "failed-adapter", exit 1.
 * - The system prompt is immutable across attempts; the only delta is the
 *   model's own output + the repair feedback.
 */
import { readFileSync, writeFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import { describe, expect, it } from "vitest";
import type { Contract, Surface } from "../core/contract.js";
import { ScriptedAdapter } from "../adapters/fake.js";
import { runPipeline } from "./orchestrator.js";
import { renderMarkdown } from "../audit/report.js";

const contract = JSON.parse(readFileSync("fixtures/shadcn.v0_4.dspack.json", "utf8")) as Contract;
const violatingF1 = JSON.parse(readFileSync("fixtures/golden/violating/F1-dialog-for-delete.dsurface.json", "utf8"));
const workedExample = contract.examples!.find((e) => e.id === "ex.delete-account-confirmation")!.surface;

const validateReport = new Ajv2020({ strict: false }).compile(
  JSON.parse(readFileSync("schemas/audit-report.v1.schema.json", "utf8")),
);

const fixedClock = (() => {
  let tick = 0;
  return () => new Date(1750000000000 + 1000 * tick++);
})();

const baseOptions = {
  contract,
  intent: "destructive-action",
  prompt: "a screen to delete my account",
  now: fixedClock,
};

describe("repair path (the flagship trail)", async () => {
  const adapter = new ScriptedAdapter([{ output: violatingF1 }, { output: workedExample }]);
  const result = await runPipeline({ ...baseOptions, adapter });

  it("detects the violation, repairs once, passes everything", () => {
    expect(result.report.outcome).toBe("passed");
    expect(result.exitCode).toBe(0);
    expect(result.report.attempts.length).toBe(2);

    const first = result.report.attempts[0];
    expect(first.gates!.map((g) => `${g.gate}:${g.status}`)).toEqual(["S1:PASS", "S2:PASS", "S3:FAIL"]);
    expect(first.findings!.map((f) => f.ruleId)).toEqual([
      "rule.destructive-requires-alertdialog",
      "rule.destructive-requires-alertdialog",
    ]);

    const second = result.report.attempts[1];
    expect(second.gates!.map((g) => `${g.gate}:${g.status}`)).toEqual(["S1:PASS", "S2:PASS", "S3:PASS"]);
    expect(second.findings).toEqual([]);
  });

  it("repair message equals the checked-in golden (one findings object, two serializations)", () => {
    expect(result.report.repairMessages.length).toBe(1);
    const goldenPath = "fixtures/golden/repair/F1.repair.txt";
    if (process.env.UPDATE_GOLDEN) writeFileSync(goldenPath, result.report.repairMessages[0]);
    expect(result.report.repairMessages[0]).toBe(readFileSync(goldenPath, "utf8"));
    expect(result.report.repairMessages[0]).toContain("rule.destructive-requires-alertdialog");
    expect(result.report.repairMessages[0]).toContain("A correct example (ex.delete-account-confirmation)");
  });

  it("system prompt is immutable; the conversation delta is output + repair only", () => {
    expect(adapter.requests.length).toBe(2);
    expect(adapter.requests[0].system).toBe(adapter.requests[1].system);
    expect(adapter.requests[1].messages.length).toBe(adapter.requests[0].messages.length + 2);
    expect(adapter.requests[1].messages.at(-2)).toEqual({ role: "assistant", content: JSON.stringify(violatingF1) });
    expect(adapter.requests[1].messages.at(-1)!.content).toBe(result.report.repairMessages[0]);
  });

  it("emits and passes the gates for both A2UI versions: A1–A3 at the messages' own version, A1–A2 for the other catalog", () => {
    const validations = result.report.emitted!.validations;
    expect(validations.map((v) => v.a2uiVersion)).toEqual(["0.9.1", "1.0"]);
    // The emitted messages are 0.9 (dspack-emit 0.8): gated as instances at 0.9.1; the 1.0 catalog is gated as a
    // catalog (emitter-gates.ts).
    expect(validations.map((v) => v.instancesGated)).toEqual([true, false]);
    expect(validations[0]!.gates.map((g) => `${g.gate}:${g.pass}`)).toEqual(["A1:true", "A2:true", "A3:true"]);
    expect(validations[1]!.gates.map((g) => `${g.gate}:${g.pass}`)).toEqual(["A1:true", "A2:true"]);
    expect(result.surfaceMessages).toBeDefined();
  });

  it("the audit report validates against its schema and renders to markdown", () => {
    const ok = validateReport(JSON.parse(JSON.stringify(result.report)));
    expect(validateReport.errors ?? []).toEqual([]);
    expect(ok).toBe(true);

    const md = renderMarkdown(result.report);
    expect(md).toContain("**Outcome:** passed");
    expect(md).toContain("gate S3 governance: **FAIL**");
    expect(md).toContain("Repair feedback sent");
    expect(md).toContain("[0.9.1] gate A3 instance: **PASS**");
  });
});

describe("failure paths are first-class artifacts", () => {
  it("exhaustion: always-violating → failed-lint-exhausted, exit 2, maxRepairs+1 attempts", async () => {
    const adapter = new ScriptedAdapter([
      { output: violatingF1 },
      { output: violatingF1 },
      { output: violatingF1 },
    ]);
    const result = await runPipeline({ ...baseOptions, adapter, maxRepairs: 2 });
    expect(result.report.outcome).toBe("failed-lint-exhausted");
    expect(result.exitCode).toBe(2);
    expect(result.report.attempts.length).toBe(3);
    expect(result.report.repairMessages.length).toBe(2);
    expect(validateReport(JSON.parse(JSON.stringify(result.report)))).toBe(true);
  });

  it("emitter-gate failure: lint-clean surface the catalog would reject → refusal rides the loop, terminal failed-gate exit 3", async () => {
    // Governed (alert-dialog present & complete) but the input node has no
    // text, so the emitted TextField would lack its required label. Under
    // dspack-emit ≥0.7 that is REFUSED at emission (the emitter never ships
    // an instance its own catalog rejects — the class that used to explode
    // at A3 downstream), and since Phase 2 the refusal is a REPAIRABLE
    // signal. With zero repair budget it stays exactly the old terminal
    // shape: failed-gate, exit 3, refusal recorded, no validations array.
    const gateBreaker: Surface = {
      dspackSurface: "0.1",
      system: "shadcn/ui",
      intent: "destructive-action",
      root: {
        component: "card",
        children: [
          (workedExample.root.children![0] as Surface["root"]),
          { component: "input", props: { type: "email" } },
        ],
      },
    };
    const adapter = new ScriptedAdapter([{ output: gateBreaker }]);
    const result = await runPipeline({ ...baseOptions, adapter, maxRepairs: 0 });
    expect(result.report.outcome).toBe("failed-gate");
    expect(result.exitCode).toBe(3);
    expect(result.report.emitted!.refusal).toMatch(/would not validate against the emitted catalog/);
    expect(result.report.attempts[0]!.representability).toEqual({ pass: false, refusal: result.report.emitted!.refusal });
    expect(result.report.emitted!.validations).toEqual([]);
    expect(validateReport(JSON.parse(JSON.stringify(result.report)))).toBe(true);
  });

  it("emitter REFUSAL with no repair budget → failed-gate, exit 3, refusal recorded", async () => {
    // The live-eval discovery (2026-07-03, qwen): a sub-component outside its
    // compound parent was in-vocabulary (S2), ungoverned (S3), but the a2ui
    // profile cannot emit it standalone — EmitSurfaceError. That is the
    // target-equivalent emitter-gate failure, never a crash.
    //
    // Fixture note (2026-08-06): the stray sub became table-footer, not
    // card-header, after emit 0.3.2's subFlatten dissolved card's family.
    //
    // Fixture note (2026-08-07, spec v0.4 §5.1): the stray-sub shape is no
    // longer lint-clean — S2 containment now catches it in-loop, which is
    // the amendment's whole point (see containment.test.ts). The
    // lint-clean-but-refused class this test pins is exercised through its
    // other member: a declared CASUALTY component ('dropdown-menu' in the
    // shipped profile; 'dialog' is intent-forbidden by S3 here) —
    // in-vocabulary, ungoverned in this surface, and refused by the emitter
    // with the casualty reason.
    //
    // Phase-2 note: refusals are REPAIRABLE now (representability.test.ts
    // covers the loop); maxRepairs 0 pins the preserved TERMINAL semantics —
    // refusal with the budget exhausted stays failed-gate/exit 3 with the
    // refusal recorded.
    const refusalBreaker: Surface = {
      dspackSurface: "0.1",
      system: "shadcn/ui",
      intent: "destructive-action",
      root: {
        component: "card",
        children: [
          (workedExample.root.children![0] as Surface["root"]),
          { component: "dropdown-menu", text: "stray casualty" },
        ],
      },
    };
    const adapter = new ScriptedAdapter([{ output: refusalBreaker }]);
    const result = await runPipeline({ ...baseOptions, adapter, maxRepairs: 0 });
    expect(result.report.outcome).toBe("failed-gate");
    expect(result.exitCode).toBe(3);
    expect(result.report.emitted!.refusal).toContain("dropdown-menu");
    expect(result.report.attempts[0].representability).toEqual({
      pass: false,
      refusal: expect.stringContaining("dropdown-menu"),
    });
    expect(result.report.emitted!.validations).toEqual([]);
    expect(result.surfaceMessages).toBeUndefined();
    expect(validateReport(JSON.parse(JSON.stringify(result.report)))).toBe(true);
  });

  it("a throwing onEvent hook never aborts the pipeline or changes the outcome", async () => {
    const adapter = new ScriptedAdapter([{ output: violatingF1 }, { output: workedExample }]);
    const result = await runPipeline({
      ...baseOptions,
      adapter,
      onEvent: () => {
        throw new Error("client disconnected mid-stream");
      },
    });
    expect(result.report.outcome).toBe("passed");
    expect(result.exitCode).toBe(0);
  });

  it("adapter failure → failed-adapter, exit 1, recorded in the report", async () => {
    const adapter = new ScriptedAdapter([{ error: "model output is not valid JSON" }]);
    const result = await runPipeline({ ...baseOptions, adapter });
    expect(result.report.outcome).toBe("failed-adapter");
    expect(result.exitCode).toBe(1);
    expect(result.report.attempts[0].adapterError).toMatch(/not valid JSON/);
    expect(validateReport(JSON.parse(JSON.stringify(result.report)))).toBe(true);
  });
});

describe("pipeline: 1.0 messages (a2uiMessageVersion, dspack-emit >= 0.9)", () => {
  it("emits 1.0, gates the instances at 1.0, and gates the 0.9.1 catalog as a catalog", async () => {
    const adapter = new ScriptedAdapter([{ output: violatingF1 }, { output: workedExample }]);
    const r = await runPipeline({ ...baseOptions, adapter, a2uiMessageVersion: "1.0" });
    expect(r.report.outcome).toBe("passed");
    const messages = (r.surfaceMessages as { messages: Array<{ version: string; createSurface?: Record<string, unknown> }> }).messages;
    expect(new Set(messages.map((m) => m.version))).toEqual(new Set(["1.0"]));
    expect(messages[0]!.createSurface!.theme).toBeUndefined();
    const v = r.report.emitted!.validations;
    expect(v.map((x) => [x.a2uiVersion, x.instancesGated, x.gates.map((g) => `${g.gate}:${g.pass}`).join(",")])).toEqual([
      ["0.9.1", false, "A1:true,A2:true"],
      ["1.0", true, "A1:true,A2:true,A3:true"],
    ]);
  });

  it("the default stays 0.9.1", async () => {
    const adapter = new ScriptedAdapter([{ output: violatingF1 }, { output: workedExample }]);
    const r = await runPipeline({ ...baseOptions, adapter });
    expect(new Set((r.surfaceMessages as { messages: Array<{ version: string }> }).messages.map((m) => m.version))).toEqual(new Set(["v0.9"]));
  });
});
