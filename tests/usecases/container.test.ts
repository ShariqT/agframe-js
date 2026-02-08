import { describe, expect, test } from "bun:test";
import { Container } from "../../src/usecases/container.ts";
import { Action } from "../../src/actions/action.ts";
import { Command } from "../../src/commands/command.ts";
import type { Context, RequestData, ActionResult } from "../../src/types.ts";

class AddAction extends Action {
  do(context: Context, request: RequestData): ActionResult {
    const left = request.left as number;
    const right = request.right as number;
    return { number: left + right };
  }
}

class MultiplyAction extends Action {
  do(context: Context, request: RequestData): ActionResult {
    const left = request.left as number;
    const right = request.right as number;
    return { product: left * right };
  }
}

class DuplicateKeyAction extends Action {
  private value: number;

  constructor(name: string, value: number) {
    super(name);
    this.value = value;
  }

  do(context: Context, request: RequestData): ActionResult {
    return { number: this.value };
  }
}

class FailingAction extends Action {
  do(context: Context, request: RequestData): ActionResult {
    throw new Error("action failed");
  }
}

class TrackingAction extends Action {
  public executed = false;
  public rolledBack = false;

  do(context: Context, request: RequestData): ActionResult {
    this.executed = true;
    return { tracked: true };
  }

  rollback(): void {
    this.rolledBack = true;
  }
}

class FailingRollbackAction extends Action {
  do(context: Context, request: RequestData): ActionResult {
    throw new Error("action failed");
  }

  rollback(): void {
    throw new Error("rollback failed");
  }
}

describe("Container", () => {
  test("single step returns correct result", () => {
    const command = new Command("test");
    command.make_request({ left: 1, right: 2 });

    const container = new Container([new AddAction("add")], "single-step");
    const result = container.input(command);

    expect(result).toEqual({ number: 3 });
  });

  test("multi-step accumulates results", () => {
    const command = new Command("test");
    command.make_request({ left: 3, right: 4 });

    const container = new Container(
      [new AddAction("add"), new MultiplyAction("multiply")],
      "multi-step",
    );
    const result = container.input(command);

    expect(result).toEqual({ number: 7, product: 12 });
  });

  test("duplicate keys merge into arrays", () => {
    const command = new Command("test");
    command.make_request({});

    const container = new Container(
      [new DuplicateKeyAction("first", 10), new DuplicateKeyAction("second", 20)],
      "duplicate-keys",
    );
    const result = container.input(command);

    expect(result).toEqual({ number: [10, 20] });
  });

  test("three duplicate keys accumulate in array", () => {
    const command = new Command("test");
    command.make_request({});

    const container = new Container(
      [
        new DuplicateKeyAction("a", 1),
        new DuplicateKeyAction("b", 2),
        new DuplicateKeyAction("c", 3),
      ],
      "three-dupes",
    );
    const result = container.input(command);

    expect(result).toEqual({ number: [1, 2, 3] });
  });

  test("exception triggers rollback on all executed steps", () => {
    const step1 = new TrackingAction("step1");
    const step2 = new TrackingAction("step2");
    const failing = new FailingAction("failing");

    const command = new Command("test");
    command.make_request({});

    const container = new Container([step1, step2, failing], "rollback-test");
    const result = container.input(command);

    expect(step1.executed).toBe(true);
    expect(step2.executed).toBe(true);
    expect(step1.rolledBack).toBe(true);
    expect(step2.rolledBack).toBe(true);
    expect(result).toEqual({
      failure: "Step 2 failed",
      failure_reason: "action failed",
    });
  });

  test("rollback failure included in error data", () => {
    const command = new Command("test");
    command.make_request({});

    const container = new Container(
      [new FailingRollbackAction("fail-rb")],
      "rollback-fail",
    );
    const result = container.input(command);

    expect(result).toEqual({
      failure: "Step 0 failed",
      failure_reason: "action failed",
      failed_rollback: "rollback failed",
    });
  });

  test("empty steps list returns empty object", () => {
    const command = new Command("test");
    command.make_request({ data: "value" });

    const container = new Container([], "empty");
    const result = container.input(command);

    expect(result).toEqual({});
  });

  test("steps receive accumulated context", () => {
    class ContextReadingAction extends Action {
      do(context: Context, request: RequestData): ActionResult {
        const prev = context.number as number | undefined;
        return { number: (prev ?? 0) + 1 };
      }
    }

    const command = new Command("test");
    command.make_request({});

    const container = new Container(
      [new ContextReadingAction("first"), new ContextReadingAction("second")],
      "context-test",
    );
    const result = container.input(command);

    // First step sets number=1, second sees number=1 and returns number=2
    // Since key "number" already exists, it becomes [1, 2]
    expect(result).toEqual({ number: [1, 2] });
  });
});
