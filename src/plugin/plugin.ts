import type {
  ExtensionDescriptor,
  Plugin,
} from "@flowscripter/dynamic-plugin-framework";
import type { DataModel } from "../data/data-model.ts";
import type { Datastore } from "../data/datastore.ts";
import type { RuntimeContext } from "../runtime/runtime-context.ts";

export const FLOWSCRIPTER_DATA_MODEL = "FLOWSCRIPTER_DATA_MODEL";
export const FLOWSCRIPTER_DATASTORE = "FLOWSCRIPTER_DATASTORE";

/**
 * `extensionData` keys set by {@link createComponentPlugin} for the runtime `components` listing.
 */
export const COMPONENT_NAME_KEY = "componentName";
export const COMPONENT_VERSION_KEY = "componentVersion";

/**
 * Key in a plugin's `package.json` that holds its plugin metadata (`extensionPoints`,
 * `pluginDependencies` and `pluginData`). It is also the npm keyword hosts search for. Hosts pass
 * it to the plugin repositories as `packageJsonNamespace`.
 */
export const PACKAGE_JSON_NAMESPACE = "flowscripter-plugin";

/**
 * `pluginData` key, under {@link PACKAGE_JSON_NAMESPACE}, for the semver range of
 * `@flowscripter/plugin-api` the plugin supports. It must equal the plugin's
 * `@flowscripter/plugin-api` range in `peerDependencies`. Hosts check their plugin-api version
 * against it before installing or using the plugin.
 */
export const PLUGIN_API_VERSION_KEY = "pluginApiVersion";

/**
 * Returned by the framework extension factory. The runtime resolves the config (starting from
 * `defaultConfig`) and then calls `create` itself, so rich services bypass the string-only
 * framework `hostData`. `create` rejects with a `ComponentConfigError` if the config is invalid.
 */
export interface ComponentFactory<TConfig, TComponent> {
  readonly defaultConfig?: TConfig;
  create(context: RuntimeContext, config: TConfig): Promise<TComponent>;
}

export interface DataModelExtensionDescriptor extends ExtensionDescriptor {
  readonly extensionPoint: typeof FLOWSCRIPTER_DATA_MODEL;
  readonly factory: {
    create(
      hostData?: Map<string, string>,
    ): Promise<ComponentFactory<unknown, DataModel>>;
  };
}

export interface DatastoreExtensionDescriptor extends ExtensionDescriptor {
  readonly extensionPoint: typeof FLOWSCRIPTER_DATASTORE;
  readonly factory: {
    create(
      hostData?: Map<string, string>,
    ): Promise<ComponentFactory<unknown, Datastore>>;
  };
}

/**
 * A {@link Plugin} whose extension descriptors are limited to the Flowscripter component
 * extension points.
 */
export interface ComponentPlugin extends Plugin {
  readonly extensionDescriptors: ReadonlyArray<
    DataModelExtensionDescriptor | DatastoreExtensionDescriptor
  >;
}
