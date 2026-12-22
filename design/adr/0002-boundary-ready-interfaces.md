# 0002: Boundary-Ready Interfaces

- **Status:** Accepted
- **Date:** 2026-12-22

## Context

Component plugins run in the host's process with the host's full privileges. Containing untrusted third-party plugins later needs a message boundary between plugin and host: a Worker in the browser, or a sandboxed subprocess for the CLI. Several plugin-api interfaces could not cross such a boundary: registries and managers returned synchronous iterables of live component objects, `DataEntry.model` was a live `DataModel`, and `dispose` could be synchronous. Changing them after third parties write plugins would break every plugin, and plugin-api has no third-party plugins yet (flowscripter/plugin-api#59).

## Decision

Adopt boundary-ready interfaces in plugin-api 3.0.0. Every interface that crosses the plugin/host line follows these rules:

- Each method returns a `Promise`, an `AsyncIterable` or `void`.
- Every argument and result is structured-cloneable (`StructuredValue`, `Uint8Array`, plain event objects) or a handle.
- No member is a synchronous getter of host state. `FlowscripterComponent.config` is a structured-cloneable snapshot taken when the component is created, and `Session.graph` is a readonly snapshot value.

### Handles

`Registry`, `DatastoreManager` and `SessionManager` list components as `ComponentHandle` values (`{ handle, kind }`) and resolve one with `getDatastore(handle)`, `getDataModel(handle)` or `get(handle)`. In-process the resolved object is the component itself, so no proxy layer is needed. Across a boundary it is a proxy built from the handle, whose methods are all async. `DataEntry` carries `modelHandle` instead of a live `DataModel`.

### Logger

`Logger` keeps its signatures:

- The lazy `debug(() => string)` callback is evaluated on the plugin side before anything is sent.
- An `error` cause is reduced on the plugin side to `name`, `message`, `stack` and a cloneable `cause` chain before it crosses.

These are rules for a boundary implementation, not interface changes.

### SharedModules

`SharedModules` from dynamic-plugin-framework stays in-process only. A plugin behind a boundary bundles its own dependencies, because module instances can't be serialised.

### Enforcement

`tests/boundary_test.ts` is a type-level check run by `tsc --noEmit` in CI. It fails when a crossing interface gains a method with a synchronous non-void result, or an argument or result that isn't cloneable. Its fixtures prove the check rejects such methods.

## Consequences

- plugin-api 3.0.0 is a breaking release. runtime implements the new signatures in-process (2.0.0) and adds a Worker test, and example-wasm-component-plugin moves to them in the same cascade.
- In-process implementations cost an `async` function or an async generator where a sync one was used before.
- No sandbox or Worker host exists yet; this only keeps one possible without another breaking change.
