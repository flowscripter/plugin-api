# 0001: Plugin package.json Namespace and Template

- **Status:** Accepted
- **Date:** 2026-12-13

## Context

flowscripter/dynamic-plugin-framework#133 decided that cli and runtime share one neutral `packageJsonNamespace`, defined in plugin-api, and that each plugin declares the plugin-api range it supports as `pluginData.pluginApiVersion`, checked against its `peerDependencies` by a test in the plugin template. It did not name the namespace value or say where the plugin template lives, and no plugin template repo exists.

## Decision

- `PACKAGE_JSON_NAMESPACE` is `"flowscripter-plugin"`. The framework's `NpmjsPluginRepository` uses the same string as the `package.json` key and as the npm search keyword, so the value has to read well as both.
- `PLUGIN_API_VERSION_KEY` is `"pluginApiVersion"`.
- The plugin template is the `template/` folder in this repo: a `package.json` with the namespace field and a test that `pluginData.pluginApiVersion` equals the `@flowscripter/plugin-api` range in `peerDependencies`. It is not published. This repo's tests check that the template uses the exported constant values and that its test fails when the two ranges differ.

## Consequences

- Plugin authors copy `template/` and keep the test. A plugin whose two ranges drift fails its own tests.
- Existing plugins that use the `dynamic-cli-framework` key and keyword must move to `flowscripter-plugin` when the cli switches to the shared namespace (flowscripter/cli#539).
- Moving the template to its own repo later means moving `template/` and the test in `tests/template_test.ts`.
