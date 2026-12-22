import type { DataEntry } from "../data/data-entry.ts";
import type { Graph } from "./graph.ts";

export interface Session {
  /**
   * A readonly snapshot of the processing graph, not live state.
   */
  readonly graph?: Graph;
  getAllDataEntries(): AsyncIterable<DataEntry>;
}
