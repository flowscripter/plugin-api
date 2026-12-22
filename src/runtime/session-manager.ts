import type { Session } from "../processing/session.ts";
import type { ComponentHandle } from "./handle.ts";

export interface SessionManager {
  getAll(): AsyncIterable<ComponentHandle>;
  get(handle: string): Promise<Session | undefined>;
}
