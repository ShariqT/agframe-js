import { describe, expect, test } from "bun:test";
import { Action } from "../../src/actions/action.ts";
import type { Context, RequestData, ActionResult } from "../../src/types.ts";

class TestAction extends Action {
  do(context: Context, request: RequestData): ActionResult {
    return { greeting: `hello ${request.name}` };
  }
}

class RollbackAction extends Action {
  public rolledBack = false;

  do(context: Context, request: RequestData): ActionResult {
    return { value: 42 };
  }

  rollback(): void {
    this.rolledBack = true;
  }
}

describe("Action", () => {
  test("stores name from constructor", () => {
    const action = new TestAction("my-action");
    expect(action.name).toBe("my-action");
  });

  test("subclass do() returns correct result", () => {
    const action = new TestAction("test");
    const result = action.do({}, { name: "world" });
    expect(result).toEqual({ greeting: "hello world" });
  });

  test("default rollback is a no-op", () => {
    const action = new TestAction("test");
    expect(() => action.rollback()).not.toThrow();
  });

  test("subclass can override rollback", () => {
    const action = new RollbackAction("rb");
    expect(action.rolledBack).toBe(false);
    action.rollback();
    expect(action.rolledBack).toBe(true);
  });
});
