import type { DataModel } from "../data/data-model.ts";
import type { Datastore } from "../data/datastore.ts";
import type { ComponentHandle } from "./handle.ts";

/**
 * Read-only view of the components loaded in a runtime. Listing returns handles; resolving a handle
 * returns the component, which in-process is the component object itself.
 */
export interface Registry {
  getAllDatastores(): AsyncIterable<ComponentHandle>;
  getAllDataModels(): AsyncIterable<ComponentHandle>;
  getDatastore(handle: string): Promise<Datastore | undefined>;
  getDataModel(handle: string): Promise<DataModel | undefined>;
}
