# plugin-api

[![version](https://raw.githubusercontent.com/flowscripter/plugin-api/badges/version.svg)](https://github.com/flowscripter/plugin-api/releases)
[![build](https://github.com/flowscripter/plugin-api/actions/workflows/release-bun-library.yml/badge.svg?branch=main)](https://github.com/flowscripter/plugin-api/actions/workflows/release-bun-library.yml?query=branch%3Amain+is%3Asuccess)
[![coverage](https://raw.githubusercontent.com/flowscripter/plugin-api/badges/coverage.svg)](https://github.com/flowscripter/plugin-api/blob/badges/coverage.md)
[![docs](https://raw.githubusercontent.com/flowscripter/plugin-api/badges/docs.svg)](https://flowscripter.github.io/plugin-api/index.html)
[![license](https://raw.githubusercontent.com/flowscripter/plugin-api/badges/license.svg)](https://github.com/flowscripter/plugin-api/blob/main/LICENSE)

> Flowscripter plugin API: interfaces for command and component plugins

Work in progress.

## Bun Module Usage

Add the module:

`bun add @flowscripter/plugin-api`

Use the module:

```typescript
import {
  ComponentConfigError,
  createComponentPlugin,
  type ComponentFactory,
  type Datastore,
} from "@flowscripter/plugin-api";

const datastoreFactory: ComponentFactory<{ path?: string }, Datastore> = {
  defaultConfig: {},
  create: async (context, config) => {
    if (config.path !== undefined && config.path === "") {
      throw new ComponentConfigError("path must not be empty", {
        field: "path",
      });
    }
    context.logger.info("creating datastore", { path: config.path ?? null });
    return {
      config,
      async *getAllDataEntries() {},
    };
  },
};

const plugin = createComponentPlugin({
  datastoreFactory,
  componentName: "Example Datastore",
  componentVersion: "1.0.0",
});
```

### Plugin Package JSON

A plugin declares its metadata under the `flowscripter-plugin` key (exported as [`PACKAGE_JSON_NAMESPACE`](https://flowscripter.github.io/plugin-api/variables/PACKAGE_JSON_NAMESPACE.html)) in its `package.json`, and lists the same string in `keywords` so hosts can find it on npm. `pluginData.pluginApiVersion` (key exported as [`PLUGIN_API_VERSION_KEY`](https://flowscripter.github.io/plugin-api/variables/PLUGIN_API_VERSION_KEY.html)) is the plugin-api range the plugin supports, and must equal its `@flowscripter/plugin-api` range in `peerDependencies`:

```json
{
  "keywords": ["flowscripter-plugin"],
  "peerDependencies": {
    "@flowscripter/plugin-api": "^2.2.0"
  },
  "flowscripter-plugin": {
    "extensionPoints": ["FLOWSCRIPTER_DATASTORE"],
    "pluginData": {
      "pluginApiVersion": "^2.2.0"
    }
  }
}
```

Hosts check their plugin-api version against `pluginApiVersion` before installing or using a plugin. The [plugin template](template/) has this `package.json` and a test that fails when the two ranges differ.

## Development

Install dependencies:

`bun install`

Build (produces `dist/` for Node.js and TypeScript consumers; Bun uses raw source directly):

`bun run build`

Test:

`bun test`

Format:

`bun fmt`

Format check:

`bun fmt --check`

Lint (warnings fail the check):

`bun lint --max-warnings=0 index.ts src/ tests/`

Formatting and linting use Bun's built-in `bun fmt` and `bun lint` (Bun 1.4.6 or newer) with their default style and rules. Lint warnings fail the check, as they do in CI.

Generate HTML API Documentation:

`bunx typedoc index.ts`

## Documentation

### Overview

A component plugin provides factories for data models and datastores. The runtime calls each factory with a [`RuntimeContext`](https://flowscripter.github.io/plugin-api/interfaces/RuntimeContext.html), which gives components logging, output, progress and metric reporting, and access to the registry, datastore manager, session manager and the active session. A [`Session`](https://flowscripter.github.io/plugin-api/interfaces/Session.html) holds the processing [`Graph`](https://flowscripter.github.io/plugin-api/types/Graph.html) and exposes its data entries.

```mermaid
classDiagram
    class FlowscripterComponent~TConfig~ {
        <<interface>>
        +config TConfig
        +dispose() Promise~void~
    }
    class DataModel {
        <<interface>>
    }
    class DataEntry {
        <<interface>>
        +modelHandle string
    }
    class ComponentHandle {
        <<interface>>
        +handle string
        +kind ComponentKind
    }
    class Datastore {
        <<interface>>
        +getAllDataEntries() AsyncIterable~DataEntry~
    }
    class Graph {
        <<type>>
    }
    class Session {
        <<interface>>
        +graph Graph
        +getAllDataEntries() AsyncIterable~DataEntry~
    }
    class SessionManager {
        <<interface>>
        +getAll() AsyncIterable~ComponentHandle~
        +get(handle string) Promise~Session~
    }
    class DatastoreManager {
        <<interface>>
        +getAll() AsyncIterable~ComponentHandle~
        +get(handle string) Promise~Datastore~
    }
    class Registry {
        <<interface>>
        +getAllDatastores() AsyncIterable~ComponentHandle~
        +getAllDataModels() AsyncIterable~ComponentHandle~
        +getDatastore(handle string) Promise~Datastore~
        +getDataModel(handle string) Promise~DataModel~
    }
    class RuntimeContext {
        <<interface>>
        +logger Logger
        +output Output
        +reportProgress(event ProgressEvent) void
        +reportMetric(event MetricEvent) void
        +registry Registry
        +datastoreManager DatastoreManager
        +sessionManager SessionManager
        +session Session
    }
    class ComponentFactory~TConfig~ {
        <<interface>>
        +defaultConfig TConfig
        +create(context RuntimeContext, config TConfig) Promise~FlowscripterComponent~
    }
    class ComponentPlugin {
        <<interface>>
        +extensionDescriptors
    }
    class ComponentConfigError {
        +handle string
        +field string
    }

    FlowscripterComponent <|-- DataModel
    FlowscripterComponent <|-- Datastore
    DataEntry ..> DataModel : modelHandle
    Datastore ..> DataEntry
    Session --> Graph
    Session ..> DataEntry
    SessionManager ..> ComponentHandle
    SessionManager ..> Session
    DatastoreManager ..> ComponentHandle
    DatastoreManager ..> Datastore
    Registry ..> ComponentHandle
    Registry ..> Datastore
    Registry ..> DataModel
    RuntimeContext --> Registry
    RuntimeContext --> DatastoreManager
    RuntimeContext --> SessionManager
    RuntimeContext --> Session
    ComponentFactory ..> RuntimeContext
    ComponentFactory ..> FlowscripterComponent
    ComponentPlugin ..> ComponentFactory
    ComponentFactory ..> ComponentConfigError : throws
```

### Interface Rules

Every interface that crosses the plugin/host line is kept usable across a Worker or process boundary, so plugins written today keep working if a host later runs them in a sandbox (see [ADR 0002](design/adr/0002-boundary-ready-interfaces.md)). Interface authors follow these rules:

- Each method returns a `Promise`, an `AsyncIterable` or `void`.
- Every argument and result is structured-cloneable or a [`ComponentHandle`](https://flowscripter.github.io/plugin-api/interfaces/ComponentHandle.html).
- Live components are listed as handles and resolved through their owner, for example `registry.getDatastore(handle)` on [`Registry`](https://flowscripter.github.io/plugin-api/interfaces/Registry.html). In-process the resolved object is the component itself.
- No member is a synchronous getter of host state. `config` is a snapshot taken when the component is created.
- [`Logger`](https://flowscripter.github.io/plugin-api/interfaces/Logger.html) keeps its lazy `debug` callback and `error` cause; a boundary implementation evaluates and reduces them on the plugin side.

`tests/boundary_test.ts` checks these rules at type level, so `tsc --noEmit` fails when a crossing interface breaks them.

### API

Link to auto-generated API docs:

[API Documentation](https://flowscripter.github.io/plugin-api/index.html)

## Design Records

- [Architecture decision records](design/adr/) for decisions specific to this repo
- [Change specs and plans](design/changes/) from the agentic development workflow

## License

MIT © Flowscripter
