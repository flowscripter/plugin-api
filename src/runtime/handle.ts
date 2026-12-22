/**
 * The kinds of runtime component a {@link ComponentHandle} can refer to.
 */
export type ComponentKind = "datastore" | "dataModel" | "session";

/**
 * A structured-cloneable reference to a runtime component. Registries and managers return handles
 * instead of live component objects, so the same interfaces work in-process and across a Worker or
 * process boundary. Resolve a handle to the component with the owner's `get...(handle)` method.
 */
export interface ComponentHandle {
  readonly handle: string;
  readonly kind: ComponentKind;
}
