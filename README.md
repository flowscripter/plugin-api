# plugin-api

[![version](https://raw.githubusercontent.com/flowscripter/plugin-api/badges/version.svg)](https://github.com/flowscripter/plugin-api/releases)
[![build](https://github.com/flowscripter/plugin-api/actions/workflows/release-bun-library.yml/badge.svg?branch=main)](https://github.com/flowscripter/plugin-api/actions/workflows/release-bun-library.yml)
[![coverage](https://raw.githubusercontent.com/flowscripter/plugin-api/badges/coverage.svg)](https://github.com/flowscripter/plugin-api/actions/workflows/release-bun-library.yml?query=branch%3Amain)
[![docs](https://raw.githubusercontent.com/flowscripter/plugin-api/badges/docs.svg)](https://flowscripter.github.io/plugin-api/index.html)
[![license](https://raw.githubusercontent.com/flowscripter/plugin-api/badges/license.svg)](https://github.com/flowscripter/plugin-api/blob/main/LICENSE)

> Flowscripter plugin API: interfaces for command and component plugins

> Work in progress.

## Bun Module Usage

Add the module:

`bun add @flowscripter/plugin-api`

Use the module:

```typescript
import {
  createComponentPlugin,
  type ComponentFactory,
  type Datastore,
} from "@flowscripter/plugin-api";

const datastoreFactory: ComponentFactory<unknown, Datastore> = {
  create: async () => ({
    config: {},
    async *getAllDataEntries() {},
  }),
};

const plugin = createComponentPlugin({ datastoreFactory });
```

## Development

Install dependencies:

`bun install`

Build (produces `dist/` for Node.js and TypeScript consumers; Bun uses raw source directly):

`bun run build`

Test:

`bun test`

Format:

`bunx oxfmt`

Lint:

`bunx oxlint index.ts src/ tests/`

Generate HTML API Documentation:

`bunx typedoc index.ts`

## Documentation

### Overview

Sample mermaid diagram to test rendering in markdown:

```mermaid
classDiagram
    Foo <|-- Bar
```

### API

Link to auto-generated API docs:

[API Documentation](https://flowscripter.github.io/plugin-api/index.html)

## License

MIT © Flowscripter
