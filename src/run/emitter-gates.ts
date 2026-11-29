/**
 * The emitter gates for one emission, version by version.
 *
 * Every requested A2UI version's catalog is gated (A1 schema-compile, A2 catalog-shape). The emitted messages are
 * gated as instances (A3) only against the catalog of the protocol version they are in, from their own `version`
 * field: a 0.9 message is not a 1.0 instance. (Gating it as one passed only while dspack-emit's "1.0" catalog carried
 * 0.9 types; dspack-emit 0.8.0 made that catalog conform to the final 1.0 specification.) A batch whose protocol
 * version is missing, unknown or mixed fails A3 for every version, and is never guessed.
 */
import { transform, type A2uiVersion, type DspackDoc, type Profile } from "@aestheticfunction/dspack-emit";
import type { EmittedValidation, EmitterGate } from "../audit/report.js";

const A_GATE: Record<string, "A1" | "A2" | "A3"> = {
  "schema-compile + no-external-ref": "A1",
  "catalog-shape": "A2",
  instance: "A3",
};

/** The A2UI catalog version each message `version` field belongs to. */
const MESSAGE_PROTOCOL: Readonly<Record<string, A2uiVersion>> = { "v0.9": "0.9.1", "1.0": "1.0" };

/** The catalog version a batch of messages is in, or why there is none. */
export function messageProtocol(messages: readonly unknown[]): { version: A2uiVersion } | { refused: string } {
  const seen = new Set(messages.map((m) => (m && typeof m === "object" ? (m as Record<string, unknown>).version : undefined)));
  if (seen.size === 0) return { refused: "no messages to gate" };
  if (seen.size > 1) return { refused: `the messages mix protocol versions (${[...seen].map((v) => JSON.stringify(v ?? null)).join(", ")})` };
  const [declared] = [...seen];
  const version = typeof declared === "string" ? MESSAGE_PROTOCOL[declared] : undefined;
  return version ? { version } : { refused: `unsupported message protocol version ${JSON.stringify(declared ?? null)}` };
}

export function gateEmission(
  doc: DspackDoc,
  messages: unknown[],
  versions: readonly A2uiVersion[],
  profile?: Profile,
): { validations: EmittedValidation[]; pass: boolean } {
  const protocol = messageProtocol(messages);
  const validations: EmittedValidation[] = [];
  let pass = true;
  for (const version of versions) {
    const own = "version" in protocol && protocol.version === version;
    const { validation } = transform(doc, version, own ? { messages } : undefined, profile);
    const gates: EmitterGate[] = validation.gates.map((gate) => ({
      gate: A_GATE[gate.name] ?? "A1",
      name: gate.name,
      pass: gate.pass,
      errors: gate.errors,
    }));
    if ("refused" in protocol) gates.push({ gate: "A3", name: "instance", pass: false, errors: [protocol.refused] });
    const ok = gates.every((g) => g.pass);
    if (!ok) pass = false;
    validations.push({ a2uiVersion: version, gates, instancesGated: own });
  }
  return { validations, pass };
}
