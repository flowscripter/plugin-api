# Plan: Keep plugin-api Interfaces Usable Across a Worker or Process Boundary

Refs flowscripter/plugin-api#59. Spec: [spec.md](spec.md) (merged in #62).

Nick approved the spec without answering its six open questions, so this plan takes each recommended answer as accepted:

1. Adopt the rules.
2. Live objects cross as handles: the registry and managers return handles (string handle plus kind), and calls on a component go through an object whose methods are all async. In-process that object is the component itself.
3. `FlowscripterComponent.config` stays a readonly value, documented as a snapshot taken when the component is created.
4. `Logger.debug(() => string)` and `Logger.error(..., cause: unknown)` keep their signatures; the boundary rules for them go in the ADR.
5. `SharedModules` stays in-process only, documented in the dynamic-plugin-framework README.
6. This doesn't wait for the rest of the rewrite; it lands before cli#557 loads installed component plugins.

Criterion 7 (the "not adopted" ADR) doesn't apply.

## Work Packages

Release order from the repo graph: `plugin-api`, then `runtime`, then `example-wasm-component-plugin` and `cli` (both depend on plugin-api and runtime), plus a README-only change in `dynamic-plugin-framework`.

### wp1: Boundary-Ready Interfaces, Type Check and ADR

- **Repo:** flowscripter/plugin-api
- **Changes:**
  - New `src/runtime/handle.ts`: `ComponentKind = "datastore" | "dataModel" | "session"` and `ComponentHandle = { readonly handle: string; readonly kind: ComponentKind }`, both structured-cloneable.
  - `src/runtime/registry.ts`: `Registry.getAllDatastores()` and `getAllDataModels()` return `AsyncIterable<ComponentHandle>`; new `getDatastore(handle: string): Promise<Datastore | undefined>` and `getDataModel(handle: string): Promise<DataModel | undefined>`.
  - `src/runtime/datastore-manager.ts` and `src/runtime/session-manager.ts`: `getAll()` returns `AsyncIterable<ComponentHandle>`; add `get(handle: string): Promise<Datastore | undefined>` / `Promise<Session | undefined>`.
  - `src/data/data-entry.ts`: `DataEntry.model` becomes `modelHandle: string`.
  - `src/component/component.ts`: `config` stays `readonly config: TConfig`, with its doc saying it is a structured-cloneable snapshot taken at `create`. `dispose` becomes `dispose?(): Promise<void>` so every method is async or void.
  - `src/runtime/runtime-context.ts`: `Logger` and `Output` keep their signatures (question 4); their doc comments state the boundary rules (the lazy callback runs on the plugin side; `cause` is reduced to `name`, `message`, `stack` and a cloneable `cause` chain before it crosses). `Session.graph` stays a readonly snapshot value.
  - New `tests/boundary_test.ts`: a type-level check (criteria 2 and 5). A helper type `CrossesBoundary<T>` resolves to `never` when any method of `T` returns something other than `Promise<_>`, `AsyncIterable<_>` or `void`, or when any argument or result type isn't assignable to a `Cloneable` union (`StructuredValue`, `ComponentHandle`, `Uint8Array`, and the interfaces in the crossing list). The test asserts it for `Registry`, `DatastoreManager`, `SessionManager`, `Datastore`, `DataModel`, `Session`, `DataEntry`, `Logger`, `Output` and `RuntimeContext`'s methods, with `// @ts-expect-error` fixtures proving a sync method or a function-valued result fails. It runs under `tsc --noEmit`, which `check-bun-source` already runs in CI.
  - New `design/adr/0002-boundary-ready-interfaces.md`: the decision, the rules for interface authors, the handle model, the Logger rules, and that `SharedModules` stays in-process (criterion 1).
  - `README.md`: an "Interface Rules" section for interface authors (criterion 6).
- **Criteria:** 1, 2, 5, 6 (plugin-api half).
- **Commit type:** `feat!` (major release, 3.0.0). These are breaking signature changes.
- **Tests:** `boundary_test.ts` above; `plugin_test.ts` updated to the new types; `tsc --noEmit`, `bun test`, typedoc and the api-doc-links gate.
- **Blocked by:** none.

### wp2: runtime In-Process Implementation and Worker Test

- **Repo:** flowscripter/runtime
- **Changes:**
  - Bump `@flowscripter/plugin-api` to `^3.0.0`.
  - `src/registry.ts`: `getAllDatastores`, `getAllDataModels` and `datastoreManager.getAll` become async generators of `{ handle, kind }`; add `getDatastore`, `getDataModel` and `datastoreManager.get`, returning the component object itself (no proxy, criterion 4).
  - `src/default-session-manager.ts`: `getAll` as an async generator of handles, plus `get`.
  - `src/data.ts`, `src/default-session.ts`: `DataEntry` carries `modelHandle`; `config` is a copied value.
  - `src/runtime.ts` and `src/component-plugin-manager.ts`: callers of the old sync iterables move to `for await`; `dispose()` is awaited.
  - New `tests/worker_test.ts` with `tests/fixtures/worker/` (criterion 3): a small component plugin built against plugin-api; a test-only Worker host (`host-worker.ts`) that loads the plugin inside a Bun `Worker` and forwards `RuntimeContext` calls over `postMessage` with handles; a proxy on the main side implementing `Registry`, `Datastore`, `Logger` and `Output` from messages. The test runs the same plugin through registry lookup, a datastore's entries, logging (including a lazy `debug` and an `error` with an `Error` cause carrying a circular reference) and output, once in-process and once in the Worker, and asserts the same results. The proxy stays under `tests/` (non-goal: no production Worker host).
  - `README.md`, `.claude/CLAUDE.md`: the handle API and the Worker test.
- **Criteria:** 3, 4, 6 (runtime half).
- **Commit type:** `feat!` (major release, 2.0.0), since runtime re-exposes the plugin-api types to hosts.
- **Tests:** existing `runtime_test.ts`, `components_test.ts` and the plugin manager tests updated to the async signatures; `worker_test.ts`.
- **Blocked by:** wp1, released.

### wp3: example-wasm-component-plugin on the New Interfaces

- **Repo:** flowscripter/example-wasm-component-plugin
- **Changes:** bump `@flowscripter/plugin-api` to `^3.0.0` and the `@flowscripter/runtime` devDependency to `^2.0.0`; `src/lib.ts` entries carry `modelHandle` instead of `model`, and `dispose()` is async. Its tests drive the plugin through runtime's new handle API.
- **Criteria:** 6 (cascade).
- **Commit type:** `feat!` if its exported entry type changes shape for consumers, otherwise `fix`; the implementer decides from the diff and says so in the PR.
- **Tests:** existing `bun test` and `cargo test`, updated.
- **Blocked by:** wp1 and wp2, released. The repo's first release is also blocked on its npm placeholder publish (example-wasm-component-plugin#3); that doesn't block the code change.

### wp4: SharedModules Note

- **Repo:** flowscripter/dynamic-plugin-framework
- **Changes:** `README.md` (and `README/implementation-details.md` if it documents `SharedModules`): a sentence that `SharedModules` is an in-process feature and that a plugin behind a Worker or process boundary bundles its own dependencies (question 5).
- **Criteria:** none directly; records question 5's answer where users read it.
- **Commit type:** `docs` (patch release).
- **Tests:** the api-doc-links gate.
- **Blocked by:** none (it can land any time).

`cli` isn't a work package: it doesn't load component plugins yet, so its dependency bump to runtime 2 and plugin-api 3 comes through the cascade, and cli#557 uses the new interfaces when it lands.

## Cross-Repo Testing

plugin-api, runtime and example-wasm-component-plugin don't publish to a `next` channel, so wp2 and wp3 develop against a local override in the agent worktree (`bun link` of the wp1 branch build, or a `file:` dependency that is reverted before commit). Each PR is merged only after its upstream package is released, and its CI then runs against the released version.

## Cascade

- wp1 release (plugin-api 3.0.0): `check-bun-dependencies` won't open a bump across a major range; wp2 and wp3 do the bump themselves. `cli` gets a manual bump PR (`chore: update dependencies`) after wp2 releases, or with cli#557, whichever comes first.
- wp2 release (runtime 2.0.0): bump in `example-wasm-component-plugin` (wp3) and `cli`.
- wp4: no dependent changes.

## Distillation

- wp1: `design/adr/0002-boundary-ready-interfaces.md`, `README.md` (Interface Rules), `.claude/CLAUDE.md` (the type-level check and how to extend its list).
- wp2: runtime `README.md` and `.claude/CLAUDE.md` (handles, async iteration, the Worker test fixture).
- wp4: dynamic-plugin-framework `README.md`.

## Risks

- The type-level check can only approximate structured-cloneability (TypeScript can't see class instances inside `unknown`); `cause: unknown` and `config: TConfig` are exempted by name and documented, so the check doesn't give false confidence for them.
- `cli` pinned to runtime 1.x and plugin-api 2.x until its bump; if cli#557 starts before wp2 releases, it should wait for the bump to avoid building on the old interfaces.
