# Keep plugin-api Interfaces Usable Across a Worker or Process Boundary

Refs flowscripter/plugin-api#59

## Problem

Component plugins run in the host's process and module graph, with the host's full privileges. Under Bun a Worker isn't a security boundary (Bun has no permission model and workers keep the full Bun API), but in the browser a Worker is, and a sandboxed subprocess could be one for the CLI later. Containing untrusted third-party plugins will need a message boundary between plugin and host.

Some plugin-api interfaces can't cross such a boundary as they stand:

- `Registry`, `DatastoreManager` and `SessionManager` return synchronous `Iterable`s of live component objects.
- `DataEntry.model` is a live `DataModel`, and `FlowscripterComponent.config` is a synchronous property.
- `Logger.debug` takes a callback, and `Logger.error` takes `cause: unknown`.
- `AsyncIterable` results (`Datastore.getAllDataEntries`, `Session.getAllDataEntries`) need a streaming protocol across a boundary.

Changing these after third parties have written plugins against them would be a breaking change. plugin-api is being rewritten now, so this is the cheap moment to decide.

## Acceptance Criteria

1. The decision, adopt or not, is recorded in an ADR in `plugin-api/design/adr/`, with the reasons and the rules below if adopted.
2. If adopted, every plugin-api interface that crosses the plugin/host line passes this check: each method returns a `Promise`, an `AsyncIterable` or `void`; every argument and result is structured-cloneable or a documented handle type; no member is a synchronous getter of host state other than a value copied when the component is created.
3. If adopted, a test in `runtime` runs one component plugin in a Worker under Bun through the same plugin-api interfaces (registry lookup, a datastore's entries, logging and output), and the same plugin also runs in-process unchanged.
4. In-process use needs no proxy layer: a direct in-process implementation of every changed interface is plain objects and functions, as in `runtime` today.
5. (proposed) The check in criterion 2 runs in plugin-api's CI (a type-level test that fails when a crossing interface gains a non-async method or a non-cloneable type), so later changes can't break it unnoticed.
6. (proposed) If adopted, plugin-api's README states the rules for interface authors, and `runtime` and `example-wasm-component-plugin` are updated to the changed interfaces in the same release cascade.
7. (proposed) If not adopted, the ADR lists what a later boundary would have to break, so the cost is known.

## Non-goals

- Implementing a sandbox, a Worker host or a subprocess host for production use. The Worker in criterion 3 is a test only.
- Containing FFI plugins: a Worker can't, and only a sandboxed subprocess could.
- Making `dynamic-plugin-framework`'s `SharedModules` work across a boundary (see open question 5).
- Changes to `dynamic-cli-framework-api` command interfaces: command plugins are a separate question.

## Affected Repos

- **flowscripter/plugin-api** (home): the ADR and, if adopted, the interface changes and the CI check (criteria 1, 2, 5, 6).
- **flowscripter/runtime**: depends on plugin-api. If adopted it implements the changed interfaces in-process (criterion 4) and adds the Worker test (criterion 3). `src/registry.ts`, `src/default-session-manager.ts`, `src/data.ts` and `src/default-session.ts` implement the affected interfaces today.
- **flowscripter/example-wasm-component-plugin**: depends on plugin-api and runtime, so it moves to the changed interfaces in the cascade.
- **flowscripter/dynamic-plugin-framework**: only a README note if `SharedModules` stays in-process only (open question 5); no code change.
- `cli` uses runtime but doesn't yet load component plugins (cli#557), so it picks up the changed interfaces when that work lands.

## Open Questions

1. **Adopt?** Recommended: yes. plugin-api has no third-party plugins yet and runtime is its only implementation, so the change costs a few interface signatures now. Later it would be a breaking change for every plugin. The in-process cost is small: an `async` function or an async generator instead of a sync one.
2. **How do live objects cross?** Recommended: the registry and managers return handles (the component's string handle plus its kind), and a call on a component is a method on the handle's owner, for example `registry.getDatastore(handle)` returning an object whose methods are all async. In-process that object is the component itself, so no proxy is needed; across a boundary it's a proxy built from the handle. `DataEntry.model` becomes the model's handle.
3. **What happens to `FlowscripterComponent.config`?** Recommended: keep it as a readonly value copied when the component is created, and document that it is a snapshot, not live state. It is already resolved before `create`, so nothing reads it as live.
4. **`Logger.debug(() => string)` and `Logger.error(..., cause: unknown)`?** Recommended: keep both signatures. The lazy callback is evaluated on the plugin side before anything is sent, and `cause` is reduced on the plugin side to a cloneable form (`name`, `message`, `stack` and a cloneable `cause` chain). Both are rules for the boundary implementation, documented in the ADR, not interface changes.
5. **Does `SharedModules` stay in-process only?** Recommended: yes. Plugins behind a boundary bundle their own dependencies, and `SharedModules` is documented as an in-process feature in the dynamic-plugin-framework README. Making shared modules cross a boundary would mean serialising module instances, which isn't possible.
6. **Does this wait for the rest of the rewrite?** Recommended: no. Decide and change the interfaces now, before cli#557 starts loading installed component plugins, since that is when third-party plugins would start depending on them.
