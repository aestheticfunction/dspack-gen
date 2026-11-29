/**
 * Emitter gates by version: every catalog is gated; the messages are gated as instances only against the catalog of
 * the protocol version they are in. The failing case before this rule: a valid 0.9 batch with a data binding was
 * refused at "1.0", because dspack-emit 0.8.0's conformant 1.0 catalog reads a 0.9 `{path}` as a plain object.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { emitSurface, type DspackDoc } from "@aestheticfunction/dspack-emit";
import { gateEmission, messageProtocol } from "./emitter-gates.js";

const doc = JSON.parse(readFileSync("fixtures/shadcn.v0_4.dspack.json", "utf8")) as DspackDoc;
const example = (doc as unknown as { examples: Array<{ id: string; surface: unknown }> }).examples.find((e) => e.id === "ex.delete-account-confirmation")!.surface;
const { messages } = emitSurface(example as never, doc, {});
const VERSIONS = ["0.9.1", "1.0"] as const;
const summary = (r: ReturnType<typeof gateEmission>) => r.validations.map((v) => `${v.a2uiVersion}:${v.instancesGated ? "instances" : "catalog"}:${v.gates.map((g) => `${g.gate}${g.pass ? "+" : "-"}`).join("")}`);

/** The worked example with one string property bound to the data model, as a 0.9 binding. */
function withBinding(): unknown[] {
  const bound = structuredClone(messages) as Array<Record<string, any>>;
  const comps = bound.find((m) => m.updateComponents)!.updateComponents.components as Array<Record<string, unknown>>;
  const target = comps.find((c) => typeof c.text === "string" || typeof c.title === "string")!;
  target[typeof target.text === "string" ? "text" : "title"] = { path: "/account/name" };
  return bound;
}

describe("gateEmission", () => {
  it("gates 0.9 messages as instances at 0.9.1, and the 1.0 catalog as a catalog", () => {
    const r = gateEmission(doc, messages, VERSIONS);
    expect(r.pass).toBe(true);
    expect(summary(r)).toEqual(["0.9.1:instances:A1+A2+A3+", "1.0:catalog:A1+A2+"]);
  });

  it("passes a valid 0.9 batch with a data binding (it failed at 1.0 when every version gated the instances)", () => {
    const r = gateEmission(doc, withBinding(), VERSIONS);
    expect(r.pass).toBe(true);
    expect(summary(r)).toEqual(["0.9.1:instances:A1+A2+A3+", "1.0:catalog:A1+A2+"]);
  });

  it("still refuses an invalid instance, at its own version", () => {
    const broken = structuredClone(messages) as Array<Record<string, any>>;
    broken.find((m) => m.updateComponents)!.updateComponents.components[0].notAProperty = true;
    const r = gateEmission(doc, broken, VERSIONS);
    expect(r.pass).toBe(false);
    expect(summary(r)).toEqual(["0.9.1:instances:A1+A2+A3-", "1.0:catalog:A1+A2+"]);
  });

  it("gates a 1.0 batch as instances at 1.0 only", () => {
    const v1 = [{ version: "1.0", updateComponents: { surfaceId: "s", components: [{ id: "t", component: "Text", text: { "@path": "/account/name" } }] } }];
    const r = gateEmission(doc, v1, VERSIONS);
    expect(summary(r)).toEqual(["0.9.1:catalog:A1+A2+", "1.0:instances:A1+A2+A3+"]);
    // …and a 0.9 binding inside a 1.0 batch is refused there.
    const mixedForm = [{ ...v1[0], updateComponents: { surfaceId: "s", components: [{ id: "t", component: "Text", text: { path: "/account/name" } }] } }];
    expect(summary(gateEmission(doc, mixedForm, VERSIONS))).toEqual(["0.9.1:catalog:A1+A2+", "1.0:instances:A1+A2+A3-"]);
  });

  it("refuses a batch whose protocol version is missing, unknown or mixed, for every version", () => {
    for (const batch of [
      (messages as Array<Record<string, unknown>>).map((m) => ({ ...m, version: "v0.8" })),
      (messages as Array<Record<string, unknown>>).map(({ version: _v, ...m }) => m),
      (messages as Array<Record<string, unknown>>).map((m, i) => ({ ...m, version: i === 0 ? "v0.9" : "1.0" })),
    ]) {
      const r = gateEmission(doc, batch, VERSIONS);
      expect(r.pass).toBe(false);
      expect(r.validations.every((v) => !v.instancesGated && v.gates.some((g) => g.gate === "A3" && !g.pass))).toBe(true);
    }
    expect(messageProtocol([])).toEqual({ refused: "no messages to gate" });
  });
});
