import type { Context, RequestData, ActionResult } from "../types.ts";

export abstract class Action {
  public readonly name: string;

  constructor(name: string) {
    this.name = name;
  }

  abstract do(context: Context, request: RequestData): ActionResult;

  rollback(): void {}
}
