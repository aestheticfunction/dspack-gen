# fixtures/f2

The shadcn/ui v3 production contract and its A2UI profile as dspack-studio revised them for F2 (button
emphasis, design L1). They are regression fixtures for `src/run/emit-0.10-f2.test.ts`.

| File | sha256 |
|---|---|
| `shadcn-v3.dspack.json` | `00a471319bdc1eaeaa9408249372f2154c3c2c75298f9f215de85d1121f66ed6` |
| `shadcn-v3.profile.json` | `cded4ea5e782428bcb6ea47ddbf126d0b0234c14ba3c701caf854d42ea53aec4` |

- **Source:** aestheticfunction/dspack-studio, commit `92eac91` (`packages/contracts/`), byte copies.
- **Why they are here:** the profile uses route features that `@aestheticfunction/dspack-emit` accepts from
  0.10.0 (a compound's own property routed to a structural slot, with a value map and a default). Emitter 0.9.0 and
  earlier refuse the profile when loading it, so a generator that bundles an older emitter cannot run this pair at all.
- **Not tracked by `check:sync`:** that script follows the dspack spec repository. This pair is a snapshot of one
  consumer's contract at one commit, kept so the regression stays reproducible if that consumer changes it later.
- **Not published:** `fixtures/` is outside the package's `files`.
