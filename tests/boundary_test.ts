import { describe, expect, test } from "bun:test";
import type {
  ComponentHandle,
  DataEntry,
  DataModel,
  Datastore,
  DatastoreManager,
  Logger,
  MetricEvent,
  Output,
  ProgressEvent,
  Registry,
  RuntimeContext,
  Session,
  SessionManager,
  StructuredValue,
} from "../index.ts";

// Type-level check that the interfaces crossing the plugin/host line can cross a Worker or
// process boundary (see design/adr/0002-boundary-ready-interfaces.md). Each constant below is
// typed with the check's result, so assigning `true` fails typecheck when an interface breaks
// the rules.

/**
 * Values that can cross: structured-cloneable data, handles, and the crossing interfaces
 * themselves (which a boundary implementation proxies by handle).
 */
type Cloneable =
  | StructuredValue
  | ComponentHandle
  | Uint8Array
  | ProgressEvent
  | MetricEvent
  | DataEntry
  | Datastore
  | DataModel
  | Session
  | undefined
  | void;

/** A lazy log message, evaluated on the plugin side before anything crosses. */
type LazyMessage = () => string;

/** Allows an `unknown` argument, reduced on the plugin side to a cloneable form before it crosses. */
type UnknownCause = { readonly __unknownCause: true };

type AllTrue<X> = false extends X ? false : true;

type ResultOk<R> = [R] extends [void]
  ? true
  : R extends Promise<infer V>
    ? [V] extends [Cloneable]
      ? true
      : false
    : R extends AsyncIterable<infer V>
      ? [V] extends [Cloneable]
        ? true
        : false
      : false;

type ArgOk<A, Extra> = unknown extends A
  ? [UnknownCause] extends [Extra]
    ? true
    : false
  : [A] extends [Cloneable | Extra]
    ? true
    : false;

type MethodOk<F, Extra> = F extends (...args: infer P) => infer R
  ? ResultOk<R> extends true
    ? AllTrue<{ [K in keyof P]: ArgOk<P[K], Extra> }[number]>
    : false
  : false;

type MethodKeys<T> = {
  [K in keyof T]-?: NonNullable<T[K]> extends (...args: never[]) => unknown
    ? K
    : never;
}[keyof T];

/**
 * Resolves to `T` when every method of `T` returns a `Promise`, an `AsyncIterable` or `void` and
 * every argument and result is {@link Cloneable} (or in `Extra`), otherwise to `never`.
 */
type CrossesBoundary<T, Extra = never> =
  AllTrue<
    {
      [K in MethodKeys<T>]-?: MethodOk<NonNullable<T[K]>, Extra>;
    }[MethodKeys<T>]
  > extends true
    ? T
    : never;

type IsOk<T, Extra = never> = [CrossesBoundary<T, Extra>] extends [never]
  ? false
  : true;

type PropertiesCloneable<T> = [T[keyof T]] extends [Cloneable] ? true : false;

describe("boundary-ready interfaces", () => {
  test("every crossing interface passes the check", () => {
    const checks: true[] = [
      true satisfies IsOk<Registry>,
      true satisfies IsOk<DatastoreManager>,
      true satisfies IsOk<SessionManager>,
      true satisfies IsOk<Datastore>,
      true satisfies IsOk<DataModel>,
      true satisfies IsOk<Session>,
      true satisfies IsOk<DataEntry>,
      true satisfies PropertiesCloneable<DataEntry>,
      true satisfies IsOk<Logger, LazyMessage | UnknownCause>,
      true satisfies IsOk<Output>,
      true satisfies IsOk<RuntimeContext>,
    ];
    expect(checks.every(Boolean)).toBe(true);
  });

  test("the check rejects interfaces that cannot cross", () => {
    const rejected: false[] = [
      // a synchronous iterable result
      false satisfies IsOk<{ getAll(): Iterable<ComponentHandle> }>,
      // a synchronous non-void result
      false satisfies IsOk<{ count(): number }>,
      // a function-valued result
      false satisfies IsOk<{ get(): Promise<() => void> }>,
      // a function-valued argument
      false satisfies IsOk<{ onChange(listener: () => void): void }>,
      // an unknown argument without the plugin-side reduction rule
      false satisfies IsOk<{ fail(cause: unknown): void }>,
      // Logger without its documented exceptions
      false satisfies IsOk<Logger>,
    ];
    expect(rejected.every((r) => !r)).toBe(true);
  });

  test("a sync method fails typecheck when asserted to cross", () => {
    // @ts-expect-error a synchronous Iterable result cannot cross
    const bad: true = true satisfies IsOk<{
      getAll(): Iterable<ComponentHandle>;
    }>;
    expect(bad).toBe(true);
  });

  test("a function-valued result fails typecheck when asserted to cross", () => {
    // @ts-expect-error a function cannot be structured-cloned
    const bad: true = true satisfies IsOk<{ get(): Promise<() => void> }>;
    expect(bad).toBe(true);
  });
});
