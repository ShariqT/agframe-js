export type RequestData = Record<string, unknown>;

export type Context = Record<string, unknown | unknown[]>;

export type ActionResult = Record<string, unknown>;

export interface ErrorData {
  failure: string;
  failure_reason: string;
  failed_rollback?: string;
}
