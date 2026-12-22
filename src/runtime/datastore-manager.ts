import type { Datastore } from "../data/datastore.ts";
import type { ComponentHandle } from "./handle.ts";

export interface DatastoreManager {
  getAll(): AsyncIterable<ComponentHandle>;
  get(handle: string): Promise<Datastore | undefined>;
}
