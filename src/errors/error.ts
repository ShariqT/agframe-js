import type { ErrorData } from "../types.ts";

export class AgframeError {
  public readonly failure: string;
  public readonly failure_reason: string;
  public readonly failed_rollback?: string;

  constructor(failure: string, failure_reason: string, failed_rollback?: string) {
    this.failure = failure;
    this.failure_reason = failure_reason;
    this.failed_rollback = failed_rollback;
  }

  toDict(): ErrorData {
    const data: ErrorData = {
      failure: this.failure,
      failure_reason: this.failure_reason,
    };
    if (this.failed_rollback !== undefined) {
      data.failed_rollback = this.failed_rollback;
    }
    return data;
  }
}
