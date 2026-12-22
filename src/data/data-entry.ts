export interface DataEntry {
  /**
   * Handle of the entry's data model; resolve it with `Registry.getDataModel`.
   */
  readonly modelHandle: string;
}
